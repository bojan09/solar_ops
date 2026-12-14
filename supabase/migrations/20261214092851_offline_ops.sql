-- Phase 5: offline field work. The phone queues actions while offline and sends each one later through apply_op with
-- its own operation id (generated on the phone):
--  * idempotent: an id already applied returns the stored result (a retry after a dropped connection does nothing twice);
--  * expected state: a work-order change made offline carries the status the technician saw; if the order has moved
--    on (or was reassigned) meanwhile, nothing is applied and the result says "conflict" with the current state;
--  * device time: when the action happened on the phone is kept on the timeline (wo_events.client_at); a fault
--    reported offline keeps the time it was reported (up to 7 days back), so stop time and lost energy are right.
-- Deterministic outcomes (applied, conflict, refused) are stored; transient database errors are raised so the phone retries.

alter table public.wo_events add column client_at timestamptz;

create table private.client_ops (
  op_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index client_ops_user_idx on private.client_ops (user_id);
create index client_ops_created_idx on private.client_ops (created_at);
revoke all on private.client_ops from public, anon, authenticated;

create or replace function private.apply_op(p_op uuid, p_kind text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_res jsonb; w public.work_orders; v_at timestamptz; v_plant public.plants; v_pos uuid; v_id uuid;
  v_state text; v_msg text;
begin
  if v_uid is null then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  if p_op is null or p_kind not in ('wo_transition', 'wo_comment', 'report_fault') or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'op' using errcode = 'check_violation';
  end if;
  select result into v_res from private.client_ops where op_id = p_op and user_id = v_uid;
  if v_res is not null then return v_res || jsonb_build_object('replay', true); end if;
  if exists (select 1 from private.client_ops where op_id = p_op) then raise exception 'op' using errcode = 'check_violation'; end if;
  begin v_at := nullif(p_payload ->> 'at', '')::timestamptz; exception when others then v_at := null; end;
  if v_at > now() then v_at := now(); end if;

  begin
    if p_kind in ('wo_transition', 'wo_comment') then
      select * into w from public.work_orders where id = (p_payload ->> 'wo')::uuid;
      if w.id is null or not private.is_member(w.org_id, null) then
        v_res := jsonb_build_object('ok', false, 'error', 'not_found');
      elsif w.assignee_id is distinct from v_uid and not private.is_member(w.org_id, array['owner']) then
        v_res := jsonb_build_object('ok', false, 'conflict', true, 'reason', 'reassigned', 'status', w.status);
      elsif p_kind = 'wo_transition' and p_payload ? 'expect' and w.status <> p_payload ->> 'expect' then
        v_res := jsonb_build_object('ok', false, 'conflict', true, 'reason', 'status', 'status', w.status);
      else
        if p_kind = 'wo_transition' then perform private.wo_transition(w.id, p_payload ->> 'to', p_payload ->> 'note');
        else perform private.wo_comment(w.id, p_payload ->> 'note'); end if;
        update public.wo_events set client_at = v_at
          where id = (select id from public.wo_events where work_order_id = w.id and actor_id = v_uid order by at desc limit 1);
        v_res := jsonb_build_object('ok', true, 'status', (select status from public.work_orders where id = w.id));
      end if;
    else
      select * into v_plant from public.plants where id = (p_payload ->> 'plant')::uuid;
      if v_plant.id is null or not private.is_member(v_plant.org_id, null) then
        v_res := jsonb_build_object('ok', false, 'error', 'not_found');
      else
        if nullif(btrim(p_payload ->> 'position'), '') is not null then
          select id into v_pos from public.positions where plant_id = v_plant.id and code = upper(btrim(p_payload ->> 'position'));
          if v_pos is null then raise exception 'position' using errcode = 'check_violation'; end if;
        end if;
        v_id := private.report_fault(v_plant.id, v_pos, p_payload ->> 'title', p_payload ->> 'description', coalesce(p_payload ->> 'severity', 'major'));
        if v_at is not null and v_at >= now() - interval '7 days' then update public.faults set reported_at = v_at where id = v_id; end if;
        v_res := jsonb_build_object('ok', true, 'id', v_id, 'number', (select number from public.faults where id = v_id));
      end if;
    end if;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    -- Transient (serialization, deadlock, resources, shutdown): let the phone retry later.
    if v_state like '40%' or v_state like '53%' or v_state like '57%' or v_state like '08%' then raise; end if;
    v_res := jsonb_build_object('ok', false, 'error', case when v_state = '42501' then 'forbidden' else left(v_msg, 80) end);
  end;

  insert into private.client_ops (op_id, user_id, kind, result) values (p_op, v_uid, p_kind, v_res);
  return v_res;
end;
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.apply_op(uuid, text, jsonb) to authenticated;

create or replace function public.apply_op(p_op uuid, p_kind text, p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$ select private.apply_op(p_op, p_kind, p_payload); $$;
revoke execute on function public.apply_op(uuid, text, jsonb) from public, anon;
grant execute on function public.apply_op(uuid, text, jsonb) to authenticated;

-- Applied-operation ids are kept 30 days (a phone offline longer than that re-applies with the same checks).
select cron.schedule('client-ops-purge', '41 3 * * *', $job$ delete from private.client_ops where created_at < now() - interval '30 days' $job$);
