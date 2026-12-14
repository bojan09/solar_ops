-- E-mail: notifications and invitations by e-mail, through the project's own SMTP sender (free: a Gmail account with
-- an app password, see docs/OPERATIONS.md §1a). Nothing is sent until the Edge Function `notify-email` has its SMTP
-- secrets; until then messages wait in the outbox for a day and expire.
--  * notifications: work order assigned, critical fault, daily summary (not "completed": that one is in-app/push);
--    only for people with profiles.email_notify (default on, switch on the Account page).
--  * invitations of kind 'email': the invitation link, in the inviter's language.
-- The outbox is private (no client access). An invitation link is wiped from it once sent or expired.
-- pg_cron looks every 5 minutes and calls the function only when something is waiting (Vault token, as storage-gc).

alter table public.profiles add column email_notify boolean not null default true;
grant update (full_name, phone, lang, email_notify) on public.profiles to authenticated;

create table private.email_outbox (
  id bigint generated always as identity primary key,
  to_email text not null check (to_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  lang text not null default 'mk' check (lang in ('mk', 'en')),
  kind text not null check (kind in ('wo_assigned', 'fault_critical', 'daily_digest', 'invitation')),
  subject text not null check (char_length(subject) <= 200),
  body text not null default '' check (char_length(body) <= 2000),
  link text check (link ~ '^/(app|join)/'),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz,
  last_error text
);
create index email_outbox_pending_idx on private.email_outbox (id) where sent_at is null;
alter table private.email_outbox enable row level security;

-- Notifications ---------------------------------------------------------------------------------------------------
create or replace function private.on_notification_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  if new.kind not in ('wo_assigned', 'fault_critical', 'daily_digest') then return null; end if;
  select coalesce(pr.email, u.email) as email, coalesce(pr.lang, 'mk') as lang, coalesce(pr.email_notify, true) as on_
    into p from auth.users u left join public.profiles pr on pr.id = u.id where u.id = new.user_id;
  if p.email is null or not p.on_ or p.email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then return null; end if;
  insert into private.email_outbox (to_email, lang, kind, subject, body, link)
  values (lower(p.email), p.lang, new.kind, new.title, coalesce(new.body, ''), new.link);
  return null;
end;
$$;
create trigger notifications_email after insert on public.notifications for each row execute function private.on_notification_email();

-- Invitations by e-mail (same function as before, plus the outbox row) -------------------------------------------
create or replace function private.create_invitation(p_org uuid, p_kind text, p_role text, p_email text default null, p_days integer default 7, p_max_uses integer default null)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_id uuid;
  v_exp timestamptz := now() + make_interval(days => least(greatest(coalesce(p_days, 7), 1), 30));
  v_lang text;
  v_org text;
  v_role text;
begin
  if (select auth.uid()) is null then raise exception 'not_signed_in'; end if;
  if not private.is_member(p_org, array['owner']) then raise exception 'forbidden'; end if;
  if p_kind not in ('email', 'link') then raise exception 'invalid_kind'; end if;
  if p_kind = 'email' and (p_email is null or p_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$') then raise exception 'invalid_email'; end if;
  insert into public.invitations (org_id, kind, role, email, token_hash, expires_at, max_uses, created_by)
  values (p_org, p_kind, p_role, case when p_kind = 'email' then lower(btrim(p_email)) end,
          encode(extensions.digest(v_token, 'sha256'), 'hex'), v_exp,
          case when p_kind = 'email' then 1 else p_max_uses end, (select auth.uid()))
  returning id into v_id;

  if p_kind = 'email' then
    select coalesce((select lang from public.profiles where id = (select auth.uid())), 'mk') into v_lang;
    select name into v_org from public.organizations where id = p_org;
    v_role := case p_role
      when 'owner' then case when v_lang = 'en' then 'Owner' else 'Сопственик' end
      when 'technician' then case when v_lang = 'en' then 'Technician' else 'Техничар' end
      else case when v_lang = 'en' then 'Viewer' else 'Набљудувач' end end;
    insert into private.email_outbox (to_email, lang, kind, subject, body, link)
    values (lower(btrim(p_email)), v_lang, 'invitation',
      left(case when v_lang = 'en' then 'Invitation to ' || v_org || ' on SolarOps' else 'Покана за ' || v_org || ' на SolarOps' end, 200),
      case when v_lang = 'en'
        then 'You are invited to join ' || v_org || ' as ' || v_role || '. The invitation is valid until ' || to_char(v_exp at time zone 'Europe/Skopje', 'DD.MM.YYYY') || ' and can be used once.'
        else 'Поканети сте да се приклучите кон ' || v_org || ' како ' || v_role || '. Поканата важи до ' || to_char(v_exp at time zone 'Europe/Skopje', 'DD.MM.YYYY') || ' и може да се искористи еднаш.' end,
      '/join/' || v_token);
  end if;
  return query select v_id, v_token, v_exp;
end;
$$;

-- Sender (Edge Function notify-email, service role, Vault token checked here) ------------------------------------
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'email_token', 'Token for the notify-email Edge Function')
where not exists (select 1 from vault.secrets where name = 'email_token');

create or replace function private.email_token_ok(p_token text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_token, '') <> '' and exists (select 1 from vault.decrypted_secrets where name = 'email_token' and decrypted_secret = p_token);
$$;

-- Hands out up to p_limit messages; one that was handed out and not confirmed is handed out again after 10 minutes,
-- at most 5 times. Messages older than a day are expired (invitation links wiped), not sent late.
create or replace function public.email_claim(p_token text, p_limit integer default 20)
returns table (id bigint, to_email text, lang text, kind text, subject text, body text, link text)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.email_token_ok(p_token) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  update private.email_outbox o set link = null, body = '', last_error = coalesce(o.last_error, 'expired'), attempts = greatest(o.attempts, 5)
   where o.sent_at is null and o.attempts < 5 and o.created_at < now() - interval '1 day';
  return query
  with c as (
    select o.id from private.email_outbox o
     where o.sent_at is null and o.attempts < 5 and (o.claimed_at is null or o.claimed_at < now() - interval '10 minutes')
     order by o.id limit least(greatest(coalesce(p_limit, 20), 1), 100)
     for update skip locked)
  update private.email_outbox o set claimed_at = now(), attempts = o.attempts + 1
    from c where o.id = c.id
  returning o.id, o.to_email, o.lang, o.kind, o.subject, o.body, o.link;
end;
$$;

create or replace function public.email_done(p_token text, p_id bigint, p_error text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.email_token_ok(p_token) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  if p_error is null then
    update private.email_outbox set sent_at = now(), link = null, body = '', last_error = null where id = p_id;
  else
    update private.email_outbox set last_error = left(p_error, 500),
      link = case when attempts >= 5 then null else link end where id = p_id;
  end if;
end;
$$;

-- Called by pg_cron: expires day-old messages (also while no SMTP sender is set up), then wakes the function only
-- when something is waiting.
create or replace function private.email_kick()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update private.email_outbox set link = null, body = '', last_error = coalesce(last_error, 'expired'), attempts = greatest(attempts, 5)
   where sent_at is null and attempts < 5 and created_at < now() - interval '1 day';
  if exists (select 1 from private.email_outbox where sent_at is null and attempts < 5
               and (claimed_at is null or claimed_at < now() - interval '10 minutes')) then
    perform net.http_post(
      url := 'https://uvcirzqgxiurotiqwneq.supabase.co/functions/v1/notify-email',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-email-token', (select decrypted_secret from vault.decrypted_secrets where name = 'email_token')),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000);
  end if;
end;
$$;

revoke execute on all functions in schema private from public, anon;
revoke execute on function public.email_claim(text, integer), public.email_done(text, bigint, text) from public, anon, authenticated;
grant execute on function public.email_claim(text, integer), public.email_done(text, bigint, text) to service_role;

select cron.schedule('email-send', '*/5 * * * *', $job$ select private.email_kick() $job$);
select cron.schedule('email-outbox-purge', '47 3 * * *', $job$
  delete from private.email_outbox where (sent_at is not null and sent_at < now() - interval '7 days')
                                      or (sent_at is null and created_at < now() - interval '7 days') $job$);
