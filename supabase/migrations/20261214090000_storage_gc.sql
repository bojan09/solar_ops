-- Storage clean-up. Files can't be deleted with SQL (storage.protect_delete), so the database only queues paths and
-- the Edge Function `storage-gc` removes them through the Storage API, hourly (pg_cron → pg_net).
-- Queued: the file of every deleted attachment row (this covers a deleted company, whose rows cascade), the
-- attachments of a deleted plant / position / unit / fault / work order, and uploads that never got a row (> 1 day).

create extension if not exists pg_net;
create extension if not exists pg_cron;

create table private.storage_purge (
  path text primary key,
  bucket text not null default 'attachments',
  queued_at timestamptz not null default now(),
  attempts integer not null default 0,
  last_error text
);
revoke all on private.storage_purge from public, anon, authenticated;

create or replace function private.queue_attachment_purge()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_purge (path) values (old.path) on conflict (path) do nothing;
  return null;
end;
$$;
create trigger attachments_purge after delete on public.attachments for each row execute function private.queue_attachment_purge();

-- Owner record gone → its attachment rows go (which queues the files). TG_ARGV[0] is the owner_kind.
create or replace function private.drop_owner_attachments()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.attachments where owner_kind = tg_argv[0] and owner_id = old.id;
  return null;
end;
$$;
create trigger plants_attachments after delete on public.plants for each row execute function private.drop_owner_attachments('plant');
create trigger positions_attachments after delete on public.positions for each row execute function private.drop_owner_attachments('position');
create trigger equipment_attachments after delete on public.equipment for each row execute function private.drop_owner_attachments('equipment');
create trigger faults_attachments after delete on public.faults for each row execute function private.drop_owner_attachments('fault');
create trigger work_orders_attachments after delete on public.work_orders for each row execute function private.drop_owner_attachments('work_order');

-- Shared token between the cron job and the cleaner (random, generated here, never leaves the database and the function).
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'storage_gc_token', 'Token for the storage-gc Edge Function')
where not exists (select 1 from vault.secrets where name = 'storage_gc_token');

create or replace function private.gc_token_ok(p_token text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_token, '') <> '' and exists (select 1 from vault.decrypted_secrets where name = 'storage_gc_token' and decrypted_secret = p_token);
$$;

-- Cleaner API (service role only, token checked): claim a batch, then report it done or failed.
create or replace function public.storage_gc_claim(p_token text, p_limit integer default 500)
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  if not private.gc_token_ok(p_token) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  insert into private.storage_purge (path)
    select o.name from storage.objects o
    where o.bucket_id = 'attachments' and o.created_at < now() - interval '1 day'
      and not exists (select 1 from public.attachments a where a.path = o.name)
  on conflict (path) do nothing;
  -- A path that is live again (never expected; paths are random) is not removed.
  delete from private.storage_purge q where exists (select 1 from public.attachments a where a.path = q.path);
  return array(select path from private.storage_purge where attempts < 20 order by queued_at limit least(greatest(p_limit, 1), 1000));
end;
$$;

create or replace function public.storage_gc_done(p_token text, p_paths text[], p_error text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.gc_token_ok(p_token) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  if p_error is null then
    delete from private.storage_purge where path = any (p_paths);
  else
    update private.storage_purge set attempts = attempts + 1, last_error = left(p_error, 500) where path = any (p_paths);
  end if;
end;
$$;

revoke execute on all functions in schema private from public, anon;
revoke execute on function public.storage_gc_claim(text, integer), public.storage_gc_done(text, text[], text) from public, anon, authenticated;
grant execute on function public.storage_gc_claim(text, integer), public.storage_gc_done(text, text[], text) to service_role;

-- Hourly run (minute 17). The project URL is this project's; change it if the project moves.
select cron.schedule('storage-gc', '17 * * * *', $job$
  select net.http_post(
    url := 'https://uvcirzqgxiurotiqwneq.supabase.co/functions/v1/storage-gc',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-gc-token', (select decrypted_secret from vault.decrypted_secrets where name = 'storage_gc_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
$job$);
