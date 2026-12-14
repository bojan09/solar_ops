-- Built-in error log for the signed-in app: browser errors (uncaught errors, unhandled promise rejections, error
-- boundaries) are recorded with the page and the person, for the operator to read in the Supabase dashboard.
-- Signed-in users only, at most 30 per person per hour, fields trimmed, query strings and invite tokens removed from
-- the page address; nobody can read them through the API.
-- Kept 30 days.

create table public.app_errors (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('error', 'rejection', 'boundary')),
  message text not null check (char_length(message) <= 500),
  url text check (char_length(url) <= 300),
  stack text check (char_length(stack) <= 4000),
  user_agent text check (char_length(user_agent) <= 300),
  release text check (char_length(release) <= 60),
  created_at timestamptz not null default now()
);
create index app_errors_created_idx on public.app_errors (created_at desc);
create index app_errors_user_idx on public.app_errors (user_id, created_at desc);
alter table public.app_errors enable row level security;
grant all on public.app_errors to service_role;

create or replace function private.log_client_error(p_kind text, p_message text, p_url text, p_stack text, p_ua text, p_release text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then return; end if;
  if (select count(*) from public.app_errors where user_id = v_uid and created_at > now() - interval '1 hour') >= 30 then return; end if;
  insert into public.app_errors (user_id, kind, message, url, stack, user_agent, release)
  values (v_uid, case when p_kind in ('error', 'rejection', 'boundary') then p_kind else 'error' end, left(coalesce(nullif(btrim(p_message), ''), '(no message)'), 500),
          left(regexp_replace(regexp_replace(coalesce(p_url, ''), '[?#].*$', ''), '/join/[^/]+', '/join/…'), 300), left(p_stack, 4000), left(p_ua, 300), left(p_release, 60));
end;
$$;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.log_client_error(text, text, text, text, text, text) to authenticated;
create or replace function public.log_client_error(p_kind text, p_message text, p_url text default null, p_stack text default null, p_ua text default null, p_release text default null)
returns void language sql security invoker set search_path = '' as $$ select private.log_client_error(p_kind, p_message, p_url, p_stack, p_ua, p_release); $$;
revoke execute on function public.log_client_error(text, text, text, text, text, text) from public, anon;
grant execute on function public.log_client_error(text, text, text, text, text, text) to authenticated;

select cron.schedule('app-errors-purge', '37 3 * * *', $job$ delete from public.app_errors where created_at < now() - interval '30 days' $job$);
