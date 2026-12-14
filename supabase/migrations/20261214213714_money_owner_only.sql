-- Money figures are for Owners only (decision after the pre-launch review). Enforced in the database, not only in
-- the screens: signed-in users can no longer read the energy price, the price thresholds or a work order's loss
-- in денари directly; Owners get them through org_money / wo_money; loss_preview gives денари to Owners only.
-- Energy (kWh) stays visible to every member.

revoke select on public.org_settings from authenticated;
grant select (org_id, fault_counter, wo_counter, updated_at, updated_by, alarm_auto_fault, yield_kwh_kwp_day, activity_at) on public.org_settings to authenticated;

revoke select on public.work_orders from authenticated;
grant select (id, org_id, number, plant_id, position_id, equipment_id, type, title, description, priority, status, assignee_id, due_date,
  est_kwp, est_loss_kwh, started_at, completed_at, closed_at, completion_note, created_at, created_by, updated_at) on public.work_orders to authenticated;

-- Owner only: energy price (ден./MWh) and priority thresholds (ден.); null for everyone else.
create or replace function private.org_money(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_org, array['owner']) then return null; end if;
  return coalesce((select jsonb_build_object('tariff', s.tariff_mkd_mwh, 'thresholds', s.priority_thresholds) from public.org_settings s where s.org_id = p_org),
                  jsonb_build_object('tariff', null, 'thresholds', null));
end;
$$;

-- Owner only: estimated loss in денари per work order (one, or all of the company); nothing for everyone else.
create or replace function private.wo_money(p_org uuid, p_wo uuid default null)
returns table (id uuid, est_loss_mkd integer) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_org, array['owner']) then return; end if;
  return query select w.id, w.est_loss_mkd from public.work_orders w where w.org_id = p_org and (p_wo is null or w.id = p_wo);
end;
$$;

-- Same as before, but the денари figure only for Owners (priority suggestion stays for everyone who may use it).
create or replace function private.loss_preview(p_plant uuid, p_position uuid)
returns table (kwp numeric, kwh integer, mkd integer, priority text) language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_kwp numeric;
begin
  select org_id into v_org from public.plants where id = p_plant;
  perform private.require_member(v_org, null);
  v_kwp := private.position_kwp(p_plant, p_position);
  return query select round(v_kwp, 2), l.kwh, case when private.is_member(v_org, array['owner']) then l.mkd end, l.priority from private.loss_estimate(v_org, v_kwp) l;
end;
$$;

create or replace function public.org_money(p_org uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$ select private.org_money(p_org); $$;
create or replace function public.wo_money(p_org uuid, p_wo uuid default null)
returns table (id uuid, est_loss_mkd integer) language sql stable security invoker set search_path = '' as $$ select * from private.wo_money(p_org, p_wo); $$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.org_money(uuid), private.wo_money(uuid, uuid) to authenticated;
revoke execute on function public.org_money(uuid), public.wo_money(uuid, uuid) from public, anon;
grant execute on function public.org_money(uuid), public.wo_money(uuid, uuid) to authenticated;
