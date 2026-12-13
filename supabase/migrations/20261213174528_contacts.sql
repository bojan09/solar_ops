-- Phase 2d: contacts outside the company that plants depend on (grid operator dispatch, insurer, landowner, security,
-- cleaning, service partner, emergency numbers…). plant_ids empty = serves all plants. Members read; Owner writes.
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null default 'other' check (kind in ('dso', 'emergency', 'insurer', 'landowner', 'security', 'cleaning', 'service', 'supplier', 'authority', 'other')),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  organisation text check (char_length(organisation) <= 120),
  phone text check (phone ~ '^\+?[0-9][0-9 ()/-]{2,19}$'),
  phone2 text check (phone2 ~ '^\+?[0-9][0-9 ()/-]{2,19}$'),
  email text check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(email) <= 200),
  notes text check (char_length(notes) <= 2000),
  emergency boolean not null default false,
  plant_ids uuid[] not null default '{}' check (cardinality(plant_ids) <= 500),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  check (phone is not null or email is not null)
);
create index contacts_org_idx on public.contacts (org_id);
create index contacts_plants_idx on public.contacts using gin (plant_ids);
create index contacts_created_by_idx on public.contacts (created_by);
create index contacts_updated_by_idx on public.contacts (updated_by);

-- Every listed plant must belong to the contact's company.
create or replace function private.check_contact_plants()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from unnest(new.plant_ids) pid where not exists (select 1 from public.plants p where p.id = pid and p.org_id = new.org_id)) then
    raise exception 'cross_org' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger contacts_stamp before insert or update on public.contacts for each row execute function private.stamp_row();
create trigger contacts_check before insert or update of plant_ids on public.contacts for each row execute function private.check_contact_plants();

alter table public.contacts enable row level security;
create policy contacts_select on public.contacts for select to authenticated using ((select private.is_member(org_id)));
create policy contacts_insert on public.contacts for insert to authenticated with check ((select private.is_member(org_id, array['owner'])));
create policy contacts_update on public.contacts for update to authenticated using ((select private.is_member(org_id, array['owner']))) with check ((select private.is_member(org_id, array['owner'])));
create policy contacts_delete on public.contacts for delete to authenticated using ((select private.is_member(org_id, array['owner'])));

grant select, insert, delete on public.contacts to authenticated;
grant update (kind, name, organisation, phone, phone2, email, notes, emergency, plant_ids, archived_at) on public.contacts to authenticated;
grant all on public.contacts to service_role;
