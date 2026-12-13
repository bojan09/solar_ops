-- Phase 2b: equipment catalogue, plant structure tree, equipment units and installation history.
--
-- Model (ported from the prototype):
--   equipment_types   what kind of thing (inverter, PV module, transformer…), with a field schema; 9 standard types are
--                     shared read-only (org_id null), companies can add their own.
--   equipment_models  a manufacturer's model (Huawei SUN2000-100KTL-M2…) with its specs; per company.
--   positions         the plant's structure: block → inverter → MPPT → string → module, plus devices. A position is a
--                     place, not a thing: equipment comes and goes, the position and its history stay.
--   equipment         a physical unit with a serial number.
--   installations     which unit sat in which position, from when to when. At most one open row per position and per unit.
-- Members read; Owners write. Install / remove / generate-structure run as single transactions (functions below).

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Equipment types
create table public.equipment_types (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations (id) on delete cascade,
  key text check (key ~ '^[a-z][a-z0-9_]{1,30}$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  name_en text check (char_length(name_en) <= 80),
  category text not null check (category in ('generation', 'conversion', 'protection', 'distribution', 'metering', 'monitoring', 'storage', 'other')),
  prefix text not null check (prefix ~ '^[A-Z]{2,4}$'),
  position_kind text not null check (position_kind in ('inverter', 'module', 'device')),
  fields jsonb not null default '[]' check (jsonb_typeof(fields) = 'array'),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create unique index equipment_types_system_key on public.equipment_types (key) where org_id is null;
create index equipment_types_org_idx on public.equipment_types (org_id);
create index equipment_types_created_by_idx on public.equipment_types (created_by);
create index equipment_types_updated_by_idx on public.equipment_types (updated_by);

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Models
create table public.equipment_models (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  type_id uuid not null references public.equipment_types (id) on delete restrict,
  manufacturer text not null check (char_length(btrim(manufacturer)) between 1 and 80),
  model text not null check (char_length(btrim(model)) between 1 and 120),
  specs jsonb not null default '{}' check (jsonb_typeof(specs) = 'object'),
  warranty_years numeric(4, 1) check (warranty_years between 0 and 50),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (org_id, manufacturer, model)
);
create index equipment_models_type_idx on public.equipment_models (type_id);
create index equipment_models_created_by_idx on public.equipment_models (created_by);
create index equipment_models_updated_by_idx on public.equipment_models (updated_by);

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Positions (structure tree)
create table public.positions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plant_id uuid not null references public.plants (id) on delete restrict,
  parent_id uuid references public.positions (id) on delete restrict,
  kind text not null check (kind in ('block', 'inverter', 'mppt', 'string', 'module', 'device')),
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9._-]{0,39}$'),
  name text check (char_length(name) <= 120),
  type_id uuid references public.equipment_types (id) on delete restrict,
  design_model_id uuid references public.equipment_models (id) on delete set null,
  module_count integer check (module_count between 1 and 200),
  dc_kwp numeric(10, 2) check (dc_kwp >= 0),
  sort_key integer not null default 0,
  notes text check (char_length(notes) <= 2000),
  decommissioned_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (plant_id, code),
  check ((kind = 'device') = (type_id is not null)),
  check (module_count is null or kind = 'string')
);
comment on column public.positions.design_model_id is 'Planned model for the position (e.g. the panel model of a string whose panels are not tracked one by one); used for capacity.';
create index positions_plant_idx on public.positions (plant_id, parent_id);
create index positions_parent_idx on public.positions (parent_id);
create index positions_org_idx on public.positions (org_id);
create index positions_type_idx on public.positions (type_id);
create index positions_design_model_idx on public.positions (design_model_id);
create index positions_created_by_idx on public.positions (created_by);
create index positions_updated_by_idx on public.positions (updated_by);

-- Allowed parents per kind (null = directly under the plant). Same plant and same company as the parent.
create or replace function private.check_position()
returns trigger language plpgsql set search_path = '' as $$
declare v_parent public.positions; v_plant_org uuid; v_type public.equipment_types;
begin
  select org_id into v_plant_org from public.plants where id = new.plant_id;
  if v_plant_org is distinct from new.org_id then raise exception 'position_plant' using errcode = 'check_violation'; end if;
  if new.parent_id is not null then
    select * into v_parent from public.positions where id = new.parent_id;
    if v_parent.id is null or v_parent.plant_id <> new.plant_id then raise exception 'position_parent' using errcode = 'check_violation'; end if;
  end if;
  if not (
       (new.kind = 'block'    and new.parent_id is null)
    or (new.kind = 'inverter' and (new.parent_id is null or v_parent.kind = 'block'))
    or (new.kind = 'mppt'     and v_parent.kind = 'inverter')
    or (new.kind = 'string'   and v_parent.kind in ('mppt', 'inverter'))
    or (new.kind = 'module'   and v_parent.kind = 'string')
    or (new.kind = 'device'   and (new.parent_id is null or v_parent.kind in ('block', 'inverter')))
  ) then raise exception 'position_parent_kind' using errcode = 'check_violation'; end if;
  if new.type_id is not null then
    select * into v_type from public.equipment_types where id = new.type_id;
    if v_type.position_kind <> 'device' or (v_type.org_id is not null and v_type.org_id <> new.org_id) then
      raise exception 'position_type' using errcode = 'check_violation';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.kind <> old.kind or new.plant_id <> old.plant_id) then
    raise exception 'position_immutable' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Equipment units
create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  model_id uuid not null references public.equipment_models (id) on delete restrict,
  serial text check (char_length(btrim(serial)) between 1 and 80),
  asset_code text check (asset_code ~ '^[A-Z0-9][A-Z0-9-]{1,39}$'),
  condition text not null default 'ok' check (condition in ('ok', 'degraded', 'faulty', 'offline')),
  lifecycle text not null default 'registered' check (lifecycle in ('registered', 'installed', 'removed', 'rma', 'scrapped', 'retired')),
  purchase_date date,
  commissioned_on date,
  warranty_until date,
  specs jsonb not null default '{}' check (jsonb_typeof(specs) = 'object'),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create unique index equipment_serial_key on public.equipment (org_id, model_id, serial) where serial is not null;
create unique index equipment_asset_code_key on public.equipment (org_id, asset_code) where asset_code is not null;
create index equipment_model_idx on public.equipment (model_id);
create index equipment_created_by_idx on public.equipment (created_by);
create index equipment_updated_by_idx on public.equipment (updated_by);

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Installations (history)
create table public.installations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null references public.equipment (id) on delete restrict,
  position_id uuid not null references public.positions (id) on delete restrict,
  installed_at timestamptz not null default now(),
  removed_at timestamptz,
  reason text not null default 'initial' check (reason in ('initial', 'replacement', 'transfer')),
  end_reason text check (end_reason in ('removed', 'replaced', 'rma', 'scrapped')),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  check (removed_at is null or removed_at >= installed_at),
  check ((removed_at is null) = (end_reason is null))
);
create unique index installations_open_position on public.installations (position_id) where removed_at is null;
create unique index installations_open_equipment on public.installations (equipment_id) where removed_at is null;
create index installations_position_idx on public.installations (position_id, installed_at desc);
create index installations_equipment_idx on public.installations (equipment_id, installed_at desc);
create index installations_org_idx on public.installations (org_id);
create index installations_created_by_idx on public.installations (created_by);
create index installations_updated_by_idx on public.installations (updated_by);

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Stamps, checks, RLS, grants
create trigger equipment_types_stamp before insert or update on public.equipment_types for each row execute function private.stamp_row();
create trigger equipment_models_stamp before insert or update on public.equipment_models for each row execute function private.stamp_row();
create trigger positions_stamp before insert or update on public.positions for each row execute function private.stamp_row();
create trigger positions_check before insert or update on public.positions for each row execute function private.check_position();
create trigger equipment_stamp before insert or update on public.equipment for each row execute function private.stamp_row();
create trigger installations_stamp before insert or update on public.installations for each row execute function private.stamp_row();

-- Models must use a type the company can see (standard or its own).
create or replace function private.check_model_type()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.equipment_types t where t.id = new.type_id and (t.org_id is null or t.org_id = new.org_id)) then
    raise exception 'model_type' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger equipment_models_check before insert or update of type_id on public.equipment_models for each row execute function private.check_model_type();

-- Units and installations stay inside one company.
create or replace function private.check_same_org()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'equipment' then
    if not exists (select 1 from public.equipment_models m where m.id = new.model_id and m.org_id = new.org_id) then raise exception 'cross_org' using errcode = 'check_violation'; end if;
  elsif tg_table_name = 'installations' then
    if not exists (select 1 from public.equipment e where e.id = new.equipment_id and e.org_id = new.org_id)
       or not exists (select 1 from public.positions p where p.id = new.position_id and p.org_id = new.org_id) then
      raise exception 'cross_org' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'positions' and new.design_model_id is not null then
    if not exists (select 1 from public.equipment_models m where m.id = new.design_model_id and m.org_id = new.org_id) then raise exception 'cross_org' using errcode = 'check_violation'; end if;
  end if;
  return new;
end;
$$;
create trigger equipment_same_org before insert or update of model_id on public.equipment for each row execute function private.check_same_org();
create trigger installations_same_org before insert or update of equipment_id, position_id on public.installations for each row execute function private.check_same_org();
create trigger positions_same_org before insert or update of design_model_id on public.positions for each row execute function private.check_same_org();

alter table public.equipment_types enable row level security;
alter table public.equipment_models enable row level security;
alter table public.positions enable row level security;
alter table public.equipment enable row level security;
alter table public.installations enable row level security;

create policy types_select on public.equipment_types for select to authenticated using (org_id is null or (select private.is_member(org_id)));
create policy types_insert on public.equipment_types for insert to authenticated with check (org_id is not null and (select private.is_member(org_id, array['owner'])));
create policy types_update on public.equipment_types for update to authenticated using (org_id is not null and (select private.is_member(org_id, array['owner']))) with check (org_id is not null and (select private.is_member(org_id, array['owner'])));
create policy types_delete on public.equipment_types for delete to authenticated using (org_id is not null and (select private.is_member(org_id, array['owner'])));

create policy models_select on public.equipment_models for select to authenticated using ((select private.is_member(org_id)));
create policy models_insert on public.equipment_models for insert to authenticated with check ((select private.is_member(org_id, array['owner'])));
create policy models_update on public.equipment_models for update to authenticated using ((select private.is_member(org_id, array['owner']))) with check ((select private.is_member(org_id, array['owner'])));
create policy models_delete on public.equipment_models for delete to authenticated using ((select private.is_member(org_id, array['owner'])));

create policy positions_select on public.positions for select to authenticated using ((select private.is_member(org_id)));
create policy positions_insert on public.positions for insert to authenticated with check ((select private.is_member(org_id, array['owner'])));
create policy positions_update on public.positions for update to authenticated using ((select private.is_member(org_id, array['owner']))) with check ((select private.is_member(org_id, array['owner'])));
create policy positions_delete on public.positions for delete to authenticated using ((select private.is_member(org_id, array['owner'])));

create policy equipment_select on public.equipment for select to authenticated using ((select private.is_member(org_id)));
create policy equipment_insert on public.equipment for insert to authenticated with check ((select private.is_member(org_id, array['owner'])));
create policy equipment_update on public.equipment for update to authenticated using ((select private.is_member(org_id, array['owner']))) with check ((select private.is_member(org_id, array['owner'])));
create policy equipment_delete on public.equipment for delete to authenticated using ((select private.is_member(org_id, array['owner'])));

create policy installations_select on public.installations for select to authenticated using ((select private.is_member(org_id)));
create policy installations_insert on public.installations for insert to authenticated with check ((select private.is_member(org_id, array['owner'])));
create policy installations_update on public.installations for update to authenticated using ((select private.is_member(org_id, array['owner']))) with check ((select private.is_member(org_id, array['owner'])));

grant select, insert, delete on public.equipment_types, public.equipment_models, public.positions, public.equipment to authenticated;
grant select, insert on public.installations to authenticated;
grant update (name, name_en, category, prefix, fields) on public.equipment_types to authenticated;
grant update (type_id, manufacturer, model, specs, warranty_years, notes) on public.equipment_models to authenticated;
grant update (parent_id, code, name, type_id, design_model_id, module_count, dc_kwp, sort_key, notes, decommissioned_at) on public.positions to authenticated;
grant update (model_id, serial, asset_code, condition, lifecycle, purchase_date, commissioned_on, warranty_until, specs, notes) on public.equipment to authenticated;
grant update (removed_at, end_reason, notes) on public.installations to authenticated;
grant all on public.equipment_types, public.equipment_models, public.positions, public.equipment, public.installations to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Operations (security invoker: RLS decides; each call is one transaction)

-- Install a unit into a position. Whatever sat there is removed (end_reason 'replaced' + the chosen disposition);
-- if the unit was installed elsewhere it is moved (reason 'transfer'). Type must fit the position.
create or replace function public.install_equipment(p_position uuid, p_equipment uuid, p_at timestamptz default now(), p_disposition text default 'removed', p_notes text default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_pos public.positions; v_eq public.equipment; v_type public.equipment_types; v_old public.installations; v_moving public.installations; v_reason text := 'initial'; v_id uuid;
begin
  if p_disposition not in ('removed', 'rma', 'scrapped') then raise exception 'disposition' using errcode = 'check_violation'; end if;
  select * into v_pos from public.positions where id = p_position;
  select * into v_eq from public.equipment where id = p_equipment;
  if v_pos.id is null or v_eq.id is null or v_pos.org_id <> v_eq.org_id then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if v_pos.decommissioned_at is not null or v_eq.lifecycle in ('scrapped', 'retired') then raise exception 'not_installable' using errcode = 'check_violation'; end if;
  select t.* into v_type from public.equipment_models m join public.equipment_types t on t.id = m.type_id where m.id = v_eq.model_id;
  if v_type.position_kind <> v_pos.kind or (v_pos.kind = 'device' and v_type.id <> v_pos.type_id) then raise exception 'type_mismatch' using errcode = 'check_violation'; end if;
  if v_pos.kind not in ('inverter', 'module', 'device') then raise exception 'type_mismatch' using errcode = 'check_violation'; end if;

  select * into v_old from public.installations where position_id = p_position and removed_at is null;
  if v_old.equipment_id = p_equipment then return v_old.id; end if;
  if v_old.id is not null then
    update public.installations set removed_at = p_at, end_reason = 'replaced' where id = v_old.id;
    update public.equipment set lifecycle = p_disposition where id = v_old.equipment_id;
    v_reason := 'replacement';
  end if;
  select * into v_moving from public.installations where equipment_id = p_equipment and removed_at is null;
  if v_moving.id is not null then
    update public.installations set removed_at = p_at, end_reason = 'removed' where id = v_moving.id;
    v_reason := 'transfer';
  end if;
  insert into public.installations (org_id, equipment_id, position_id, installed_at, reason, notes)
    values (v_pos.org_id, p_equipment, p_position, p_at, v_reason, p_notes) returning id into v_id;
  update public.equipment set lifecycle = 'installed' where id = p_equipment;
  return v_id;
end;
$$;

-- Remove the unit from a position (it goes to spares, repair/RMA or scrap).
create or replace function public.remove_equipment(p_position uuid, p_at timestamptz default now(), p_disposition text default 'removed', p_notes text default null)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_old public.installations;
begin
  if p_disposition not in ('removed', 'rma', 'scrapped') then raise exception 'disposition' using errcode = 'check_violation'; end if;
  select * into v_old from public.installations where position_id = p_position and removed_at is null;
  if v_old.id is null then raise exception 'nothing_installed' using errcode = 'no_data_found'; end if;
  update public.installations set removed_at = p_at, end_reason = case when p_disposition = 'removed' then 'removed' else p_disposition end,
    notes = coalesce(p_notes, notes) where id = v_old.id;
  update public.equipment set lifecycle = p_disposition where id = v_old.equipment_id;
  return v_old.equipment_id;
end;
$$;

-- Generate a regular structure in one go: blocks × inverters × MPPTs × strings (panels counted, not tracked).
-- Codes: <PLANT>-<A..Z> for blocks (when p_blocks > 0), …-INV01, …-INV01-M01, …-INV01-S01 (strings numbered per inverter).
create or replace function public.generate_structure(p_plant uuid, p_blocks integer, p_inverters integer, p_mppts integer, p_strings integer,
  p_modules integer, p_inverter_kwp numeric default null, p_module_model uuid default null)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_plant public.plants; v_blk uuid; v_inv uuid; v_mppt uuid; v_code text; v_inv_code text; n integer := 0; v_s integer;
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if p_blocks not between 0 and 26 or p_inverters not between 1 and 200 or p_mppts not between 0 and 30 or p_strings not between 0 and 40 or p_modules not between 1 and 200
     or greatest(p_blocks, 1) * p_inverters * greatest(p_mppts, 1) * greatest(p_strings, 1) > 20000 then
    raise exception 'structure_size' using errcode = 'check_violation';
  end if;
  for b in 1 .. greatest(p_blocks, 1) loop
    v_blk := null;
    if p_blocks > 0 then
      v_code := v_plant.code || '-' || chr(64 + b);
      insert into public.positions (org_id, plant_id, kind, code, name, sort_key) values (v_plant.org_id, p_plant, 'block', v_code, 'Блок ' || chr(64 + b), b) returning id into v_blk;
      n := n + 1;
    else v_code := v_plant.code; end if;
    for i in 1 .. p_inverters loop
      v_inv_code := v_code || '-INV' || lpad(i::text, 2, '0');
      insert into public.positions (org_id, plant_id, parent_id, kind, code, name, dc_kwp, sort_key)
        values (v_plant.org_id, p_plant, v_blk, 'inverter', v_inv_code, 'Инвертор ' || i, p_inverter_kwp, i) returning id into v_inv;
      n := n + 1; v_s := 0;
      for mi in 1 .. greatest(p_mppts, 1) loop
        v_mppt := v_inv;
        if p_mppts > 0 then
          insert into public.positions (org_id, plant_id, parent_id, kind, code, name, sort_key)
            values (v_plant.org_id, p_plant, v_inv, 'mppt', v_inv_code || '-M' || lpad(mi::text, 2, '0'), 'MPPT ' || mi, mi) returning id into v_mppt;
          n := n + 1;
        end if;
        for s in 1 .. p_strings loop
          v_s := v_s + 1;
          insert into public.positions (org_id, plant_id, parent_id, kind, code, name, module_count, design_model_id, sort_key)
            values (v_plant.org_id, p_plant, v_mppt, 'string', v_inv_code || '-S' || lpad(v_s::text, 2, '0'), 'Стринг ' || v_s, p_modules, p_module_model, v_s);
          n := n + 1;
        end loop;
      end loop;
    end loop;
  end loop;
  return n;
end;
$$;

revoke execute on function public.install_equipment(uuid, uuid, timestamptz, text, text), public.remove_equipment(uuid, timestamptz, text, text),
  public.generate_structure(uuid, integer, integer, integer, integer, integer, numeric, uuid) from public, anon;
grant execute on function public.install_equipment(uuid, uuid, timestamptz, text, text), public.remove_equipment(uuid, timestamptz, text, text),
  public.generate_structure(uuid, integer, integer, integer, integer, integer, numeric, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 8. Standard equipment types (shared, read-only). Field schema: key, label (mk), labelEn, type, unit, options,
--    required, scope ('model' = on the model, 'unit' = per physical unit).
insert into public.equipment_types (org_id, key, name, name_en, category, prefix, position_kind, fields) values
 (null, 'inverter', 'Инвертор', 'Inverter', 'conversion', 'INV', 'inverter', '[
   {"key":"ratedKw","label":"Номинална AC моќност","labelEn":"Rated AC power","type":"number","unit":"kW","required":true,"scope":"model"},
   {"key":"mppts","label":"MPPT влезови","labelEn":"MPPT inputs","type":"number","required":true,"scope":"model"},
   {"key":"maxDcV","label":"Макс. DC напон","labelEn":"Max DC voltage","type":"number","unit":"V","scope":"model"},
   {"key":"efficiency","label":"Макс. ефикасност","labelEn":"Max efficiency","type":"number","unit":"%","scope":"model"},
   {"key":"firmware","label":"Фирмвер","labelEn":"Firmware","type":"text","scope":"unit"}]'),
 (null, 'module', 'Фотонапонски модул', 'PV module', 'generation', 'MOD', 'module', '[
   {"key":"wp","label":"Номинална моќност","labelEn":"Rated power","type":"number","unit":"Wp","required":true,"scope":"model"},
   {"key":"technology","label":"Технологија","labelEn":"Technology","type":"select","options":["mono PERC","mono TOPCon","HJT","poly","thin film"],"scope":"model"},
   {"key":"efficiency","label":"Ефикасност","labelEn":"Efficiency","type":"number","unit":"%","scope":"model"},
   {"key":"voc","label":"Voc","labelEn":"Voc","type":"number","unit":"V","scope":"model"},
   {"key":"isc","label":"Isc","labelEn":"Isc","type":"number","unit":"A","scope":"model"},
   {"key":"flashPmax","label":"Flash-тест Pmax","labelEn":"Flash-test Pmax","type":"number","unit":"W","scope":"unit"}]'),
 (null, 'transformer', 'Трансформатор', 'Transformer', 'conversion', 'TRF', 'device', '[
   {"key":"ratedKva","label":"Номинална моќност","labelEn":"Rated power","type":"number","unit":"kVA","required":true,"scope":"model"},
   {"key":"primaryKv","label":"Примарен напон","labelEn":"Primary voltage","type":"number","unit":"kV","scope":"model"},
   {"key":"secondaryV","label":"Секундарен напон","labelEn":"Secondary voltage","type":"number","unit":"V","scope":"model"},
   {"key":"vectorGroup","label":"Спрега","labelEn":"Vector group","type":"text","scope":"model"},
   {"key":"cooling","label":"Ладење","labelEn":"Cooling","type":"select","options":["ONAN","ONAF","AN (сув)"],"scope":"model"},
   {"key":"oilTestDue","label":"Следен тест на масло","labelEn":"Next oil test","type":"date","scope":"unit"}]'),
 (null, 'combiner', 'Разводна кутија', 'Combiner box', 'distribution', 'CMB', 'device', '[
   {"key":"inputs","label":"Влезови","labelEn":"Inputs","type":"number","required":true,"scope":"model"},
   {"key":"maxDcV","label":"Макс. DC напон","labelEn":"Max DC voltage","type":"number","unit":"V","scope":"model"},
   {"key":"fuseA","label":"Осигурувачи","labelEn":"Fuse rating","type":"number","unit":"A","scope":"model"}]'),
 (null, 'switchgear', 'Склопна опрема', 'Switchgear', 'protection', 'SWG', 'device', '[
   {"key":"ratedKv","label":"Номинален напон","labelEn":"Rated voltage","type":"number","unit":"kV","scope":"model"},
   {"key":"ratedA","label":"Номинална струја","labelEn":"Rated current","type":"number","unit":"A","scope":"model"}]'),
 (null, 'meter', 'Броило за енергија', 'Energy meter', 'metering', 'MTR', 'device', '[
   {"key":"accuracyClass","label":"Класа на точност","labelEn":"Accuracy class","type":"text","required":true,"scope":"model"},
   {"key":"ctRatio","label":"Однос на СТ","labelEn":"CT ratio","type":"text","scope":"model"},
   {"key":"meterId","label":"Број на броило (ОДС)","labelEn":"Meter ID (DSO)","type":"text","scope":"unit"},
   {"key":"calibrationDue","label":"Следна калибрација","labelEn":"Next calibration","type":"date","scope":"unit"}]'),
 (null, 'datalogger', 'Податочен логер', 'Data logger', 'monitoring', 'LOG', 'device', '[
   {"key":"protocol","label":"Протокол","labelEn":"Protocol","type":"text","scope":"model"},
   {"key":"maxDevices","label":"Макс. уреди","labelEn":"Max devices","type":"number","scope":"model"},
   {"key":"ip","label":"IP адреса","labelEn":"IP address","type":"text","scope":"unit"},
   {"key":"simIccid","label":"SIM ICCID","labelEn":"SIM ICCID","type":"text","scope":"unit"}]'),
 (null, 'weather', 'Метеоролошка станица', 'Weather station', 'monitoring', 'WST', 'device', '[
   {"key":"sensors","label":"Сензори","labelEn":"Sensors","type":"text","scope":"model"},
   {"key":"calibrationDue","label":"Следна калибрација","labelEn":"Next calibration","type":"date","scope":"unit"}]'),
 (null, 'battery', 'Батериски систем', 'Battery system', 'storage', 'BAT', 'device', '[
   {"key":"capacityKwh","label":"Капацитет","labelEn":"Capacity","type":"number","unit":"kWh","required":true,"scope":"model"},
   {"key":"chemistry","label":"Хемија","labelEn":"Chemistry","type":"select","options":["LFP","NMC"],"scope":"model"}]');
