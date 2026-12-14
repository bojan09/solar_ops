-- "New changes" button: one timestamp per company, touched whenever shared company data changes. The app polls it
-- (cheap single-row read) and offers a refresh when it moved since the page was rendered.
-- Row triggers write at most once per transaction (now() is the transaction time), so a 5,000-row import costs one
-- write, not 5,000.

alter table public.org_settings add column activity_at timestamptz not null default now();
grant select (activity_at) on public.org_settings to authenticated;

-- Every company gets its settings row when it is created (before: only on the first settings save or numbered
-- record), so there is always a row to hold activity_at. Existing companies without one get it now.
insert into public.org_settings (org_id) select id from public.organizations on conflict (org_id) do nothing;
create or replace function private.org_settings_row()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.org_settings (org_id) values (new.id) on conflict (org_id) do nothing;
  return null;
end;
$$;
create trigger organizations_settings after insert on public.organizations for each row execute function private.org_settings_row();

create or replace function private.touch_org_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_org uuid := coalesce((case when tg_op = 'DELETE' then old.org_id else new.org_id end), null);
begin
  if v_org is not null then
    update public.org_settings set activity_at = now() where org_id = v_org and activity_at < now();
  end if;
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['plants', 'positions', 'equipment', 'installations', 'faults', 'work_orders', 'wo_events', 'alarms',
                           'deadlines', 'production_daily', 'contacts', 'memberships', 'attachments']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_activity', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.touch_org_activity()', t || '_activity', t);
  end loop;
end $$;

revoke execute on all functions in schema private from public, anon;
