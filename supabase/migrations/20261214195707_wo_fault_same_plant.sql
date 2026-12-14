-- Pre-launch review: a work order belongs to one plant, so the faults linked to it must be on that plant
-- (before: any open fault of the same company could be linked).
create or replace function private.create_work_order(p_plant uuid, p_position uuid, p_title text, p_description text, p_type text, p_priority text, p_assignee uuid, p_due date, p_faults uuid[])
returns uuid language plpgsql security definer set search_path = '' as $fn$
declare
  v_plant public.plants; v_eq uuid; v_kwp numeric; l record; v_pri text; v_floor text := 'low'; v_id uuid; v_wo public.work_orders;
  order_ text[] := array['low', 'medium', 'high', 'critical'];
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(v_plant.org_id, array['owner']);
  if p_position is not null then
    if not exists (select 1 from public.positions where id = p_position and plant_id = p_plant) then raise exception 'not_found' using errcode = 'no_data_found'; end if;
    select equipment_id into v_eq from public.installations where position_id = p_position and removed_at is null;
  end if;
  if p_assignee is not null and not exists (select 1 from public.memberships where org_id = v_plant.org_id and user_id = p_assignee and status = 'active' and role in ('owner', 'technician')) then
    raise exception 'assignee' using errcode = 'check_violation';
  end if;
  -- Linked faults must be open and on this plant (a work order belongs to one plant).
  if exists (select 1 from unnest(coalesce(p_faults, '{}')) fid where not exists (select 1 from public.faults where id = fid and plant_id = p_plant and status in ('new', 'triaged'))) then
    raise exception 'fault_state' using errcode = 'check_violation';
  end if;
  select case max(case severity when 'critical' then 3 when 'major' then 2 else 1 end) when 3 then 'high' when 2 then 'medium' else 'low' end
    into v_floor from public.faults where id = any (coalesce(p_faults, '{}'));
  v_kwp := private.position_kwp(p_plant, p_position);
  select * into l from private.loss_estimate(v_plant.org_id, v_kwp);
  v_pri := coalesce(p_priority, case when coalesce(p_type, 'corrective') = 'preventive' then 'low' else l.priority end);
  if p_priority is null and array_position(order_, coalesce(v_floor, 'low')) > array_position(order_, v_pri) then v_pri := v_floor; end if;
  insert into public.work_orders (org_id, number, plant_id, position_id, equipment_id, type, title, description, priority, status, assignee_id, due_date,
      est_kwp, est_loss_kwh, est_loss_mkd, created_by)
    values (v_plant.org_id, private.next_number(v_plant.org_id, 'wo'), p_plant, p_position, v_eq, coalesce(p_type, 'corrective'), btrim(p_title), nullif(btrim(p_description), ''),
      v_pri, case when p_assignee is null then 'open' else 'assigned' end, p_assignee,
      coalesce(p_due, current_date + case v_pri when 'critical' then 1 when 'high' then 3 when 'medium' then 7 else 14 end),
      round(v_kwp, 2), l.kwh, l.mkd, (select auth.uid()))
    returning * into v_wo;
  perform private.wo_event(v_wo, 'created', null, v_wo.status, null);
  update public.faults set status = 'wo_created', work_order_id = v_wo.id where id = any (coalesce(p_faults, '{}'));
  return v_wo.id;
end;
$fn$;
