-- Phase 3b: photos and documents attached to faults, work orders, equipment, positions and plants.
-- Files live in the private Storage bucket "attachments" under <org_id>/<owner_kind>/<owner_id>/<file>; the first folder
-- decides access. Members read; owners and technicians upload; the Owner (or whoever uploaded it) deletes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Company id from an object path ("<uuid>/..."), or null when the path does not start with one.
create or replace function private.path_org(p_name text)
returns uuid language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(p_name, '/', 1)::uuid end;
$$;
grant execute on function private.path_org(text) to authenticated;

create policy attachments_read on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (select private.is_member(private.path_org(name))));
create policy attachments_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (select private.is_member(private.path_org(name), array['owner', 'technician'])));
create policy attachments_remove on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and ((select private.is_member(private.path_org(name), array['owner'])) or owner_id = (select auth.uid())::text));

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  owner_kind text not null check (owner_kind in ('fault', 'work_order', 'equipment', 'position', 'plant')),
  owner_id uuid not null,
  path text not null unique check (char_length(path) <= 300),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  caption text check (char_length(caption) <= 300),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);
create index attachments_owner_idx on public.attachments (owner_kind, owner_id, created_at);
create index attachments_org_idx on public.attachments (org_id);
create index attachments_created_by_idx on public.attachments (created_by);

-- The path must be inside the company's folder for that record, and the record must belong to the company.
create or replace function private.check_attachment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_by := (select auth.uid());
  new.created_at := now();
  if new.path not like new.org_id::text || '/' || new.owner_kind || '/' || new.owner_id::text || '/%' then
    raise exception 'attachment_path' using errcode = 'check_violation';
  end if;
  if not (case new.owner_kind
    when 'fault' then exists (select 1 from public.faults where id = new.owner_id and org_id = new.org_id)
    when 'work_order' then exists (select 1 from public.work_orders where id = new.owner_id and org_id = new.org_id)
    when 'equipment' then exists (select 1 from public.equipment where id = new.owner_id and org_id = new.org_id)
    when 'position' then exists (select 1 from public.positions where id = new.owner_id and org_id = new.org_id)
    when 'plant' then exists (select 1 from public.plants where id = new.owner_id and org_id = new.org_id)
    else false end) then
    raise exception 'attachment_owner' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger attachments_check before insert on public.attachments for each row execute function private.check_attachment();

alter table public.attachments enable row level security;
create policy attachments_select on public.attachments for select to authenticated using ((select private.is_member(org_id)));
create policy attachments_insert on public.attachments for insert to authenticated with check ((select private.is_member(org_id, array['owner', 'technician'])));
create policy attachments_delete on public.attachments for delete to authenticated
  using ((select private.is_member(org_id, array['owner'])) or created_by = (select auth.uid()));
grant select, insert, delete on public.attachments to authenticated;
grant all on public.attachments to service_role;
