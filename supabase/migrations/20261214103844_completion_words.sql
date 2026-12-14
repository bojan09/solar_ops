-- A completed work order needs a note of at least 10 words describing what was done (was: 10 characters).
create or replace function private.wo_transition(p_wo uuid, p_to text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare w public.work_orders; v_owner boolean; v_mine boolean; ok boolean;
begin
  select * into w from public.work_orders where id = p_wo for update;
  if w.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  v_owner := private.is_member(w.org_id, array['owner']);
  v_mine := w.assignee_id = (select auth.uid()) and private.is_member(w.org_id, array['owner', 'technician']);
  if not (v_owner or v_mine) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  ok := (w.status, p_to) in (('assigned', 'accepted'), ('assigned', 'in_progress'), ('accepted', 'in_progress'), ('in_progress', 'paused'), ('paused', 'in_progress'), ('in_progress', 'completed'))
     or (v_owner and ((w.status, p_to) in (('completed', 'closed'), ('completed', 'in_progress')) or (p_to = 'cancelled' and w.status not in ('closed', 'cancelled'))));
  if not ok then raise exception 'transition' using errcode = 'check_violation'; end if;
  if p_to = 'completed' and coalesce(array_length(regexp_split_to_array(btrim(coalesce(p_note, '')), '\s+'), 1), 0) < 10
     or p_to = 'completed' and btrim(coalesce(p_note, '')) = '' then
    raise exception 'completion_note' using errcode = 'check_violation';
  end if;
  update public.work_orders set status = p_to, updated_at = now(),
    started_at = case when p_to = 'in_progress' then coalesce(started_at, now()) else started_at end,
    completed_at = case when p_to = 'completed' then now() when p_to = 'in_progress' then null else completed_at end,
    completion_note = case when p_to = 'completed' then btrim(p_note) else completion_note end,
    closed_at = case when p_to in ('closed', 'cancelled') then now() else closed_at end
    where id = p_wo;
  perform private.wo_event(w, 'status', w.status, p_to, p_note);
  if p_to = 'closed' then update public.faults set status = 'resolved', closed_at = now() where work_order_id = p_wo and status = 'wo_created'; end if;
  if p_to = 'cancelled' then update public.faults set status = 'triaged', work_order_id = null where work_order_id = p_wo and status = 'wo_created'; end if;
end;
$$;
