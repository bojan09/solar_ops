-- Phase 7: company and account lifecycle.
--  * delete_organization: an Owner deletes the company after typing its exact name. Everything of the company goes
--    (cascade); its files are queued for the storage clean-up by the existing triggers.
--  * delete_my_account: a person deletes their own account after typing their email. Companies where they are the
--    only member are deleted with it; if they are the last Owner of a company that still has other members, it is
--    refused (hand the company over or delete it first). Records they created elsewhere stay (creator set to empty).
-- Two creator references blocked deleting a user (RESTRICT); they now become empty like every other creator column.
-- stamp_row kept "created by" fixed and stamped "updated by" on every update, which turned the database's own
-- ON DELETE SET NULL (a user deleted) into a foreign-key error; an update that only empties those two references
-- now passes untouched (people cannot write these columns: column grants).

create or replace function private.stamp_row()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := (select auth.uid());
  else
    if (new.created_by is null or new.updated_by is null)
       and to_jsonb(new) - 'created_by' - 'updated_by' = to_jsonb(old) - 'created_by' - 'updated_by' then
      return new;
    end if;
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

alter table public.organizations alter column created_by drop not null;
alter table public.organizations drop constraint organizations_created_by_fkey,
  add constraint organizations_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;
alter table public.invitations alter column created_by drop not null;
alter table public.invitations drop constraint invitations_created_by_fkey,
  add constraint invitations_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;

create or replace function private.delete_organization(p_org uuid, p_confirm text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  perform private.require_member(p_org, array['owner']);
  select name into v_name from public.organizations where id = p_org;
  if v_name is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if btrim(coalesce(p_confirm, '')) <> btrim(v_name) then raise exception 'confirm' using errcode = 'check_violation'; end if;
  delete from public.organizations where id = p_org;
end;
$$;

create or replace function private.delete_my_account(p_confirm text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_email text; r record;
begin
  if v_uid is null then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  select email into v_email from auth.users where id = v_uid;
  if lower(btrim(coalesce(p_confirm, ''))) <> lower(coalesce(v_email, '')) then raise exception 'confirm' using errcode = 'check_violation'; end if;
  -- Last Owner of a company that still has other active members: refuse.
  for r in
    select m.org_id from public.memberships m
    where m.user_id = v_uid and m.role = 'owner' and m.status = 'active'
      and not exists (select 1 from public.memberships o where o.org_id = m.org_id and o.user_id <> v_uid and o.role = 'owner' and o.status = 'active')
      and exists (select 1 from public.memberships o where o.org_id = m.org_id and o.user_id <> v_uid and o.status = 'active')
  loop
    raise exception 'last_owner' using errcode = 'check_violation';
  end loop;
  -- Companies where the person is the only active member go with the account.
  delete from public.organizations g where exists (select 1 from public.memberships m where m.org_id = g.id and m.user_id = v_uid and m.status = 'active')
    and not exists (select 1 from public.memberships o where o.org_id = g.id and o.user_id <> v_uid and o.status = 'active');
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.delete_organization(uuid, text), private.delete_my_account(text) to authenticated;
create or replace function public.delete_organization(p_org uuid, p_confirm text)
returns void language sql security invoker set search_path = '' as $$ select private.delete_organization(p_org, p_confirm); $$;
create or replace function public.delete_my_account(p_confirm text)
returns void language sql security invoker set search_path = '' as $$ select private.delete_my_account(p_confirm); $$;
revoke execute on function public.delete_organization(uuid, text), public.delete_my_account(text) from public, anon;
grant execute on function public.delete_organization(uuid, text), public.delete_my_account(text) to authenticated;
