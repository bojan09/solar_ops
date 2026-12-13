-- Phase 2b reads: a plant's tree (blocks, inverters, devices with child counts and the unit installed now) and its totals.
-- Strings and panels are counted, not listed, so a 20 000-position plant stays one small response.
-- security invoker: Row Level Security decides what the caller sees.

create or replace function public.plant_tree(p_plant uuid)
returns table (id uuid, parent_id uuid, kind text, code text, name text, type_id uuid, dc_kwp numeric, decommissioned_at timestamptz,
  mppts integer, strings integer, modules integer, equipment_id uuid, serial text, manufacturer text, model text, condition text)
language sql stable security invoker set search_path = '' as $$
  with recursive tops as (
    select p.* from public.positions p where p.plant_id = p_plant and p.kind in ('block', 'inverter', 'device')
  ),
  under as (  -- every mppt/string/module with the inverter it belongs to
    select p.id, p.kind, p.module_count, p.parent_id as inv from public.positions p join tops t on t.id = p.parent_id and t.kind = 'inverter'
    union all
    select c.id, c.kind, c.module_count, u.inv from public.positions c join under u on c.parent_id = u.id
  ),
  flagged as (
    select u.*, exists (select 1 from public.positions m where m.parent_id = u.id and m.kind = 'module') as has_modules from under u
  ),
  counts as (
    select inv,
      count(*) filter (where kind = 'mppt')::int as mppts,
      count(*) filter (where kind = 'string')::int as strings,
      (coalesce(sum(module_count) filter (where kind = 'string' and not has_modules), 0) + count(*) filter (where kind = 'module'))::int as modules
    from flagged group by inv
  )
  select t.id, t.parent_id, t.kind, t.code, t.name, t.type_id, t.dc_kwp, t.decommissioned_at,
    coalesce(c.mppts, 0), coalesce(c.strings, 0), coalesce(c.modules, 0),
    e.id, e.serial, m.manufacturer, m.model, e.condition
  from tops t
  left join counts c on c.inv = t.id
  left join public.installations i on i.position_id = t.id and i.removed_at is null
  left join public.equipment e on e.id = i.equipment_id
  left join public.equipment_models m on m.id = e.model_id
  order by t.kind <> 'block', t.sort_key, t.code;
$$;

-- Totals for a plant. DC kWp: tracked panels use their model's Wp; strings without tracked panels use
-- module_count × the string's design model Wp; inverters with neither use their design dc_kwp.
create or replace function public.plant_totals(p_plant uuid)
returns table (blocks integer, inverters integer, mppts integer, strings integer, modules integer, devices integer,
  installed integer, empty_inverters integer, dc_kwp numeric, ac_kw numeric)
language sql stable security invoker set search_path = '' as $$
  with pos as materialized (
    select id, parent_id, kind, module_count, design_model_id, dc_kwp from public.positions where plant_id = p_plant and decommissioned_at is null
  ),
  open_i as (
    select i.position_id, e.model_id from public.installations i join public.equipment e on e.id = i.equipment_id join pos p on p.id = i.position_id
    where i.removed_at is null
  ),
  wp as (select id,
    case when specs ->> 'wp' ~ '^[0-9]+(\.[0-9]+)?$' then (specs ->> 'wp')::numeric end as wp,
    case when specs ->> 'ratedKw' ~ '^[0-9]+(\.[0-9]+)?$' then (specs ->> 'ratedKw')::numeric end as kw
    from public.equipment_models),
  mod_parent as (select parent_id as sid from pos where kind = 'module' group by parent_id),
  tracked_kwp as (
    select p.parent_id as sid, sum(w.wp) / 1000 as kwp from pos p join open_i o on o.position_id = p.id join wp w on w.id = o.model_id
    where p.kind = 'module' group by p.parent_id
  ),
  strs as (
    select s.id, s.module_count, s.design_model_id, case when par.kind = 'mppt' then par.parent_id else s.parent_id end as inv
    from pos s join pos par on par.id = s.parent_id where s.kind = 'string'
  ),
  string_kwp as (
    select st.inv,
      case when mp.sid is not null then coalesce(tk.kwp, 0) else coalesce(st.module_count * w.wp, 0) / 1000 end as kwp,
      case when mp.sid is null then coalesce(st.module_count, 0) else 0 end as untracked
    from strs st left join mod_parent mp on mp.sid = st.id left join tracked_kwp tk on tk.sid = st.id left join wp w on w.id = st.design_model_id
  ),
  inv_kwp as (
    select coalesce(sk.kwp, i.dc_kwp, 0) as kwp
    from pos i left join (select inv, sum(kwp) as kwp from string_kwp group by inv) sk on sk.inv = i.id where i.kind = 'inverter'
  )
  select
    (select count(*) from pos where kind = 'block')::int,
    (select count(*) from pos where kind = 'inverter')::int,
    (select count(*) from pos where kind = 'mppt')::int,
    (select count(*) from pos where kind = 'string')::int,
    ((select coalesce(sum(untracked), 0) from string_kwp) + (select count(*) from pos where kind = 'module'))::int,
    (select count(*) from pos where kind = 'device')::int,
    (select count(*) from open_i)::int,
    (select count(*) from pos p where p.kind = 'inverter' and not exists (select 1 from open_i o where o.position_id = p.id))::int,
    round((select coalesce(sum(kwp), 0) from inv_kwp), 2),
    round((select coalesce(sum(w.kw), 0) from open_i o join pos p on p.id = o.position_id and p.kind = 'inverter' join wp w on w.id = o.model_id), 2);
$$;

revoke execute on function public.plant_tree(uuid), public.plant_totals(uuid) from public, anon;
grant execute on function public.plant_tree(uuid), public.plant_totals(uuid) to authenticated;
