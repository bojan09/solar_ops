-- Phase 2a: plants (solar power plants) per company.
-- Members of the company read; Owners create, edit and delete. A plant with equipment under it cannot be deleted
-- (later tables reference it with ON DELETE RESTRICT); retire it with status 'decommissioned' instead.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Shared row stamps: who created / last changed a row, and the company a row belongs to never changes.
create or replace function private.stamp_row()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := (select auth.uid());
  else
    new.id := old.id;
    new.org_id := old.org_id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Plants
create table public.plants (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9-]{2,12}$'),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  status text not null default 'operational'
    check (status in ('planned', 'commissioning', 'operational', 'limited', 'out_of_service', 'decommissioned')),
  city text check (char_length(city) <= 80),
  address text check (char_length(address) <= 200),
  lat numeric(9, 6) check (lat between -90 and 90),
  lng numeric(9, 6) check (lng between -180 and 180),
  commissioned_on date,
  mounting text check (mounting in ('ground', 'roof', 'carport', 'floating')),
  dc_kwp numeric(10, 2) check (dc_kwp >= 0),
  ac_kw numeric(10, 2) check (ac_kw >= 0),
  export_limit_kw numeric(10, 2) check (export_limit_kw >= 0),
  grid_point text check (char_length(grid_point) <= 120),
  voltage_level text check (char_length(voltage_level) <= 40),
  dso text check (char_length(dso) <= 80),
  description text check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (org_id, code),
  check ((lat is null) = (lng is null))
);
comment on table public.plants is 'Solar power plants of a company. dc_kwp/ac_kw are design values entered by the owner; equipment-derived figures come from the structure tree.';

create index plants_created_by_idx on public.plants (created_by);
create index plants_updated_by_idx on public.plants (updated_by);

create trigger plants_stamp before insert or update on public.plants for each row execute function private.stamp_row();

alter table public.plants enable row level security;
create policy plants_select on public.plants for select to authenticated
  using ((select private.is_member(org_id)));
create policy plants_insert on public.plants for insert to authenticated
  with check ((select private.is_member(org_id, array['owner'])));
create policy plants_update on public.plants for update to authenticated
  using ((select private.is_member(org_id, array['owner'])))
  with check ((select private.is_member(org_id, array['owner'])));
create policy plants_delete on public.plants for delete to authenticated
  using ((select private.is_member(org_id, array['owner'])));

grant select, insert, delete on public.plants to authenticated;
grant update (code, name, status, city, address, lat, lng, commissioned_on, mounting, dc_kwp, ac_kw, export_limit_kw,
  grid_point, voltage_level, dso, description) on public.plants to authenticated;
grant all on public.plants to service_role;
