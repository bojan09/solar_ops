-- Phase 4a: production and money.
--  1. Company yield table (expected kWh per kWp per day, by month; default = North Macedonia figures used so far).
--  2. Daily production per plant (imported from portal reports or typed in); idempotent upsert, Owner only.
--  3. Plant performance: actual vs expected on the days with readings, performance ratio.
--  4. Downtime source for lost-energy estimates: critical faults with the kWp behind them and their ancestors.
--  5. Deadlines the Owner records (insurance, grid contract, permits…), plus warranties gathered from equipment.

-- 1. Yield table ----------------------------------------------------------------------------------------------------
alter table public.org_settings add column yield_kwh_kwp_day numeric(4, 2)[] not null
  default array[1.6, 2.4, 3.6, 4.4, 5.2, 5.8, 6.1, 5.6, 4.4, 3.2, 1.9, 1.4]
  check (cardinality(yield_kwh_kwp_day) = 12 and 0 <= all (yield_kwh_kwp_day) and 12 >= all (yield_kwh_kwp_day));

create or replace function private.yield_table(p_org uuid)
returns numeric[] language sql stable security definer set search_path = '' as $$
  select coalesce((select yield_kwh_kwp_day from public.org_settings where org_id = p_org), array[1.6, 2.4, 3.6, 4.4, 5.2, 5.8, 6.1, 5.6, 4.4, 3.2, 1.9, 1.4]::numeric[]);
$$;

-- The work-order loss estimate now uses the company's table.
create or replace function private.loss_estimate(p_org uuid, p_kwp numeric, p_days integer default 3)
returns table (kwh integer, mkd integer, priority text) language plpgsql stable security definer set search_path = '' as $$
declare s public.org_settings; v_kwh numeric; v_mkd numeric;
begin
  select * into s from public.org_settings where org_id = p_org;
  v_kwh := coalesce(p_kwp, 0) * (private.yield_table(p_org))[extract(month from now())::int] * p_days;
  v_mkd := v_kwh / 1000 * coalesce(s.tariff_mkd_mwh, 5500);
  kwh := round(v_kwh); mkd := round(v_mkd);
  priority := case
    when v_mkd >= coalesce((s.priority_thresholds ->> 'critical')::numeric, 40000) then 'critical'
    when v_mkd >= coalesce((s.priority_thresholds ->> 'high')::numeric, 10000) then 'high'
    when v_mkd >= coalesce((s.priority_thresholds ->> 'medium')::numeric, 2000) then 'medium'
    else 'low' end;
  return next;
end;
$$;

create or replace function private.set_yield_table(p_org uuid, p_values numeric[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_org, array['owner']);
  if cardinality(p_values) <> 12 or not (0 <= all (p_values) and 12 >= all (p_values)) then raise exception 'yield_table' using errcode = 'check_violation'; end if;
  insert into public.org_settings (org_id, yield_kwh_kwp_day, updated_by) values (p_org, p_values, (select auth.uid()))
  on conflict (org_id) do update set yield_kwh_kwp_day = excluded.yield_kwh_kwp_day, updated_at = now(), updated_by = excluded.updated_by;
end;
$$;

-- DC kWp of a plant: the recorded figure, else the structure (strings × design module Wp), else inverter DC kWp.
create or replace function private.plant_kwp(p_plant uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(
    nullif((select dc_kwp from public.plants where id = p_plant), 0),
    nullif((select sum(p.module_count * case when m.specs ->> 'wp' ~ '^[0-9]+(\.[0-9]+)?$' then (m.specs ->> 'wp')::numeric end) / 1000
            from public.positions p left join public.equipment_models m on m.id = p.design_model_id
            where p.plant_id = p_plant and p.kind = 'string' and p.decommissioned_at is null), 0),
    (select sum(dc_kwp) from public.positions where plant_id = p_plant and kind = 'inverter' and decommissioned_at is null),
    0);
$$;

-- 2. Daily production -----------------------------------------------------------------------------------------------
create table public.production_daily (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plant_id uuid not null references public.plants (id) on delete cascade,
  day date not null check (day >= '2000-01-01'),
  kwh numeric(12, 2) not null check (kwh >= 0),
  source text not null default 'manual' check (source in ('manual', 'fusionsolar', 'sma', 'file')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (plant_id, day)
);
create index production_daily_org_day_idx on public.production_daily (org_id, day);
create index production_daily_updated_by_idx on public.production_daily (updated_by);
alter table public.production_daily enable row level security;
create policy production_select on public.production_daily for select to authenticated using ((select private.is_member(org_id)));
grant select on public.production_daily to authenticated;
grant all on public.production_daily to service_role;

-- rows: [{ day: 'YYYY-MM-DD', kwh: number }] (≤ 5 000). A day already recorded is overwritten (latest file wins).
-- A day's production above 24 h × plant kWp × 1.2 is refused as a unit mistake (Wh or MWh instead of kWh).
create or replace function private.import_production(p_plant uuid, p_source text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_plant public.plants; v_kwp numeric; r jsonb; i integer := 0; v_day date; v_kwh numeric; created integer := 0; updated integer := 0; v_new boolean;
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(v_plant.org_id, array['owner']);
  if p_source not in ('manual', 'fusionsolar', 'sma', 'file') then raise exception 'source' using errcode = 'check_violation'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'import_size' using errcode = 'check_violation'; end if;
  v_kwp := private.plant_kwp(p_plant);
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    begin
      v_day := (r ->> 'day')::date;
      v_kwh := (r ->> 'kwh')::numeric;
    exception when others then raise exception 'import_row:%:value', i using errcode = 'check_violation';
    end;
    if v_day is null or v_day > current_date or v_day < '2000-01-01' then raise exception 'import_row:%:day', i using errcode = 'check_violation'; end if;
    if v_kwh is null or v_kwh < 0 then raise exception 'import_row:%:kwh', i using errcode = 'check_violation'; end if;
    if v_kwp > 0 and v_kwh > v_kwp * 24 * 1.2 then raise exception 'import_row:%:too_high', i using errcode = 'check_violation'; end if;
    insert into public.production_daily (org_id, plant_id, day, kwh, source, updated_by)
      values (v_plant.org_id, p_plant, v_day, round(v_kwh, 2), p_source, (select auth.uid()))
    on conflict (plant_id, day) do update set kwh = excluded.kwh, source = excluded.source, updated_at = now(), updated_by = excluded.updated_by
    returning (xmax = 0) into v_new;
    if v_new then created := created + 1; else updated := updated + 1; end if;
  end loop;
  return jsonb_build_object('rows', i, 'created', created, 'updated', updated);
end;
$$;

create or replace function private.delete_production(p_plant uuid, p_day date)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.plants where id = p_plant;
  if v_org is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(v_org, array['owner']);
  delete from public.production_daily where plant_id = p_plant and day = p_day;
end;
$$;

-- 3. Performance ----------------------------------------------------------------------------------------------------
-- Per plant over [p_from, p_to]: actual kWh, expected kWh on the days that have a reading, days with readings,
-- performance ratio (actual / expected), and expected kWh over the whole period (for "no data" gaps).
create or replace function private.plant_performance(p_org uuid, p_from date, p_to date)
returns table (plant_id uuid, kwp numeric, days integer, actual_kwh numeric, expected_kwh numeric, ratio numeric, expected_period_kwh numeric)
language plpgsql stable security definer set search_path = '' as $$
declare y numeric[];
begin
  perform private.require_member(p_org, null);
  if p_to < p_from or p_to - p_from > 400 then raise exception 'range' using errcode = 'check_violation'; end if;
  y := private.yield_table(p_org);
  return query
    with pl as (select p.id, private.plant_kwp(p.id) as kwp from public.plants p where p.org_id = p_org and p.status <> 'decommissioned'),
    rd as (select d.plant_id, count(*)::int as days, sum(d.kwh) as actual, sum(y[extract(month from d.day)::int]) as ysum
           from public.production_daily d where d.org_id = p_org and d.day between p_from and p_to group by d.plant_id),
    per as (select sum(y[extract(month from g)::int]) as ysum from generate_series(p_from, p_to, interval '1 day') g)
    select pl.id, round(pl.kwp, 2), coalesce(rd.days, 0), coalesce(rd.actual, 0),
           round(pl.kwp * coalesce(rd.ysum, 0), 1),
           case when pl.kwp > 0 and coalesce(rd.ysum, 0) > 0 then round(rd.actual / (pl.kwp * rd.ysum), 3) end,
           round(pl.kwp * (select ysum from per), 1)
    from pl left join rd on rd.plant_id = pl.id;
end;
$$;

-- 4. Downtime for lost energy ---------------------------------------------------------------------------------------
-- Critical faults (production stopped) overlapping [p_from, now]: when, where, kWp behind it, and the ancestor positions
-- (so a stop is not counted twice under a stopped parent). Plant-wide faults have no position. Dismissed faults ignored.
create or replace function private.downtime(p_org uuid, p_from timestamptz)
returns table (fault_id uuid, plant_id uuid, position_id uuid, ancestors uuid[], kwp numeric, start_at timestamptz, end_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_member(p_org, null);
  return query
    select f.id, f.plant_id, f.position_id,
      coalesce((with recursive up as (select p.parent_id from public.positions p where p.id = f.position_id
                 union all select p.parent_id from public.positions p join up on p.id = up.parent_id where up.parent_id is not null)
                select array_agg(parent_id) from up where parent_id is not null), '{}'),
      round(case when f.position_id is null then private.plant_kwp(f.plant_id) else private.position_kwp(f.plant_id, f.position_id) end, 2),
      f.reported_at, f.closed_at
    from public.faults f
    where f.org_id = p_org and f.severity = 'critical' and f.status <> 'dismissed'
      and (f.closed_at is null or f.closed_at >= p_from);
end;
$$;

-- 5. Deadlines ------------------------------------------------------------------------------------------------------
create table public.deadlines (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plant_id uuid references public.plants (id) on delete cascade,
  kind text not null check (kind in ('insurance', 'grid_contract', 'permit', 'licence', 'authority_inspection', 'lease', 'service', 'other')),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  due_date date not null,
  notes text check (char_length(notes) <= 2000),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index deadlines_org_due_idx on public.deadlines (org_id, due_date) where done_at is null;
create index deadlines_plant_idx on public.deadlines (plant_id);
create index deadlines_created_by_idx on public.deadlines (created_by);
create index deadlines_updated_by_idx on public.deadlines (updated_by);
create trigger deadlines_stamp before insert or update on public.deadlines for each row execute function private.stamp_row();

create or replace function private.check_deadline_plant()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plant_id is not null and not exists (select 1 from public.plants where id = new.plant_id and org_id = new.org_id) then
    raise exception 'not_found' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;
create trigger deadlines_check before insert or update of plant_id on public.deadlines for each row execute function private.check_deadline_plant();

alter table public.deadlines enable row level security;
create policy deadlines_select on public.deadlines for select to authenticated using ((select private.is_member(org_id)));
create policy deadlines_insert on public.deadlines for insert to authenticated with check ((select private.is_member(org_id, array['owner'])));
create policy deadlines_update on public.deadlines for update to authenticated using ((select private.is_member(org_id, array['owner']))) with check ((select private.is_member(org_id, array['owner'])));
create policy deadlines_delete on public.deadlines for delete to authenticated using ((select private.is_member(org_id, array['owner'])));
grant select, insert, delete on public.deadlines to authenticated;
grant update (plant_id, kind, title, due_date, notes, done_at) on public.deadlines to authenticated;
grant all on public.deadlines to service_role;

-- Warranties from equipment: one row per plant, model and end date (not one per panel). Units not installed count
-- under no plant. Warranties that ended more than p_grace_days ago are left out.
create or replace function private.warranty_deadlines(p_org uuid, p_grace_days integer default 30)
returns table (plant_id uuid, model text, due_date date, units integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_member(p_org, null);
  return query
    select pos.plant_id, m.manufacturer || ' ' || m.model, e.warranty_until, count(*)::int
    from public.equipment e
    join public.equipment_models m on m.id = e.model_id
    left join public.installations i on i.equipment_id = e.id and i.removed_at is null
    left join public.positions pos on pos.id = i.position_id
    where e.org_id = p_org and e.warranty_until is not null and e.warranty_until >= current_date - p_grace_days
      and e.lifecycle not in ('scrapped', 'retired')
    group by pos.plant_id, m.manufacturer, m.model, e.warranty_until;
end;
$$;

-- Grants and public wrappers ----------------------------------------------------------------------------------------
revoke execute on all functions in schema private from public, anon;
grant execute on function private.set_yield_table(uuid, numeric[]), private.import_production(uuid, text, jsonb), private.delete_production(uuid, date),
  private.plant_performance(uuid, date, date), private.downtime(uuid, timestamptz), private.warranty_deadlines(uuid, integer) to authenticated;

create or replace function public.set_yield_table(p_org uuid, p_values numeric[])
returns void language sql security invoker set search_path = '' as $$ select private.set_yield_table(p_org, p_values); $$;
create or replace function public.import_production(p_plant uuid, p_source text, p_rows jsonb)
returns jsonb language sql security invoker set search_path = '' as $$ select private.import_production(p_plant, p_source, p_rows); $$;
create or replace function public.delete_production(p_plant uuid, p_day date)
returns void language sql security invoker set search_path = '' as $$ select private.delete_production(p_plant, p_day); $$;
create or replace function public.plant_performance(p_org uuid, p_from date, p_to date)
returns table (plant_id uuid, kwp numeric, days integer, actual_kwh numeric, expected_kwh numeric, ratio numeric, expected_period_kwh numeric)
language sql stable security invoker set search_path = '' as $$ select * from private.plant_performance(p_org, p_from, p_to); $$;
create or replace function public.downtime(p_org uuid, p_from timestamptz)
returns table (fault_id uuid, plant_id uuid, position_id uuid, ancestors uuid[], kwp numeric, start_at timestamptz, end_at timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from private.downtime(p_org, p_from); $$;
create or replace function public.warranty_deadlines(p_org uuid, p_grace_days integer default 30)
returns table (plant_id uuid, model text, due_date date, units integer)
language sql stable security invoker set search_path = '' as $$ select * from private.warranty_deadlines(p_org, p_grace_days); $$;
revoke execute on function public.set_yield_table(uuid, numeric[]), public.import_production(uuid, text, jsonb), public.delete_production(uuid, date),
  public.plant_performance(uuid, date, date), public.downtime(uuid, timestamptz), public.warranty_deadlines(uuid, integer) from public, anon;
grant execute on function public.set_yield_table(uuid, numeric[]), public.import_production(uuid, text, jsonb), public.delete_production(uuid, date),
  public.plant_performance(uuid, date, date), public.downtime(uuid, timestamptz), public.warranty_deadlines(uuid, integer) to authenticated;
