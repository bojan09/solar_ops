-- Phase 6: notifications. Written by the database when something happens (so nothing is missed whichever screen or
-- import made the change), shown in the app (bell + list) and pushed to the person's devices (Web Push).
--  * work order assigned → the assignee;  * work order completed → the owners (to check and close);
--  * critical fault (also from an alarm import) → the owners;  * daily summary at 07:05 → owners with overdue work
--    orders or deadlines within 7 days.
-- Nobody is notified about their own action. Text is in the person's language (profiles.lang, set by the app).
-- Push: a new notification makes pg_net call the Edge Function `notify-push` (Vault token, as storage-gc); the
-- function sends to the person's subscriptions and removes dead ones. The VAPID key pair is created by the function
-- and kept in Vault; the app reads only the public key.

alter table public.profiles add column lang text not null default 'mk' check (lang in ('mk', 'en'));
grant update (full_name, phone, lang) on public.profiles to authenticated;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('wo_assigned', 'wo_completed', 'fault_critical', 'daily_digest')),
  title text not null check (char_length(title) <= 200),
  body text check (char_length(body) <= 500),
  link text check (link ~ '^/app/'),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id, org_id) where read_at is null;
create index notifications_org_idx on public.notifications (org_id);
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  user_agent text check (char_length(user_agent) <= 200),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz,
  failures integer not null default 0
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy push_select on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
grant select on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- This device now belongs to the caller (a browser shared after sign-out moves to the new person).
create or replace function private.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_ua text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent) values ((select auth.uid()), p_endpoint, p_p256dh, p_auth, left(p_ua, 200));
end;
$$;
create or replace function private.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = (select auth.uid());
$$;
create or replace function private.vapid_public_key()
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public';
$$;

-- Text ------------------------------------------------------------------------------------------------------------
create or replace function private.notif_text(p_kind text, p_lang text, p jsonb, out title text, out body text)
language plpgsql immutable set search_path = '' as $$
begin
  if p_kind = 'wo_assigned' then
    title := case when p_lang = 'en' then 'New work order: ' else 'Нов налог: ' end || (p ->> 'number');
    body := concat_ws(' · ', p ->> 'title', p ->> 'plant', case when p ->> 'due' is not null then (case when p_lang = 'en' then 'due ' else 'рок ' end) || to_char((p ->> 'due')::date, 'DD.MM.YYYY') end);
  elsif p_kind = 'wo_completed' then
    title := case when p_lang = 'en' then 'Work order ' || (p ->> 'number') || ' completed' else 'Налогот ' || (p ->> 'number') || ' е завршен' end;
    body := (p ->> 'title') || case when p_lang = 'en' then ' – check and close.' else ' – проверете и затворете.' end;
  elsif p_kind = 'fault_critical' then
    title := case when p_lang = 'en' then 'Critical fault: ' else 'Критичен дефект: ' end || (p ->> 'number');
    body := concat_ws(' · ', p ->> 'title', p ->> 'plant');
  else
    title := case when p_lang = 'en' then 'Daily summary' else 'Дневен преглед' end;
    body := case when p_lang = 'en'
      then (p ->> 'overdue') || ' overdue work orders · ' || (p ->> 'deadlines') || ' deadlines within 7 days'
      else (p ->> 'overdue') || ' задоцнети налози · ' || (p ->> 'deadlines') || ' рокови во 7 дена' end;
  end if;
end;
$$;

create or replace function private.notify(p_user uuid, p_org uuid, p_kind text, p_link text, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_lang text; t record;
begin
  if p_user is null or p_user = (select auth.uid()) then return; end if;
  if not exists (select 1 from public.memberships where org_id = p_org and user_id = p_user and status = 'active') then return; end if;
  select coalesce((select lang from public.profiles where id = p_user), 'mk') into v_lang;
  t := private.notif_text(p_kind, v_lang, p);
  insert into public.notifications (user_id, org_id, kind, title, body, link) values (p_user, p_org, p_kind, left(t.title, 200), left(t.body, 500), p_link);
end;
$$;

create or replace function private.notify_owners(p_org uuid, p_kind text, p_link text, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  for u in select user_id from public.memberships where org_id = p_org and role = 'owner' and status = 'active' loop
    perform private.notify(u, p_org, p_kind, p_link, p);
  end loop;
end;
$$;

-- Events ----------------------------------------------------------------------------------------------------------
create or replace function private.on_work_order_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p jsonb;
begin
  p := jsonb_build_object('number', new.number, 'title', new.title, 'due', new.due_date,
                          'plant', (select code || ' · ' || name from public.plants where id = new.plant_id));
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) then
    perform private.notify(new.assignee_id, new.org_id, 'wo_assigned', '/app/' || new.org_id || '/work-orders/' || new.id, p);
  end if;
  if tg_op = 'UPDATE' and new.status = 'completed' and old.status <> 'completed' then
    perform private.notify_owners(new.org_id, 'wo_completed', '/app/' || new.org_id || '/work-orders/' || new.id, p);
  end if;
  return null;
end;
$$;
create trigger work_orders_notify after insert or update of assignee_id, status on public.work_orders
  for each row execute function private.on_work_order_change();

create or replace function private.on_fault_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.severity = 'critical' then
    perform private.notify_owners(new.org_id, 'fault_critical', '/app/' || new.org_id || '/faults/' || new.id,
      jsonb_build_object('number', new.number, 'title', new.title,
        'plant', concat_ws(' · ', (select code from public.plants where id = new.plant_id), (select code from public.positions where id = new.position_id))));
  end if;
  return null;
end;
$$;
create trigger faults_notify after insert on public.faults for each row execute function private.on_fault_insert();

-- Daily summary (cron): owners with overdue work orders or deadlines within 7 days; once a day per person and company.
create or replace function private.daily_digest()
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0; v_today date := (now() at time zone 'Europe/Skopje')::date;
begin
  for r in
    select m.user_id, m.org_id,
      (select count(*) from public.work_orders w where w.org_id = m.org_id and w.due_date < v_today and w.status in ('open', 'assigned', 'accepted', 'in_progress', 'paused')) as overdue,
      (select count(*) from public.deadlines d where d.org_id = m.org_id and d.done_at is null and d.due_date <= v_today + 7) as deadlines
    from public.memberships m where m.role = 'owner' and m.status = 'active'
  loop
    continue when r.overdue + r.deadlines = 0;
    continue when exists (select 1 from public.notifications where user_id = r.user_id and org_id = r.org_id and kind = 'daily_digest'
                          and (created_at at time zone 'Europe/Skopje')::date = v_today);
    perform private.notify(r.user_id, r.org_id, 'daily_digest', '/app/' || r.org_id, jsonb_build_object('overdue', r.overdue, 'deadlines', r.deadlines));
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Push dispatch ---------------------------------------------------------------------------------------------------
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'push_token', 'Token for the notify-push Edge Function')
where not exists (select 1 from vault.secrets where name = 'push_token');

create or replace function private.push_token_ok(p_token text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_token, '') <> '' and exists (select 1 from vault.decrypted_secrets where name = 'push_token' and decrypted_secret = p_token);
$$;

create or replace function private.on_notification_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_subscriptions where user_id = new.user_id) then
    perform net.http_post(
      url := 'https://uvcirzqgxiurotiqwneq.supabase.co/functions/v1/notify-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-token', (select decrypted_secret from vault.decrypted_secrets where name = 'push_token')),
      body := jsonb_build_object('action', 'send', 'id', new.id),
      timeout_milliseconds := 15000);
  end if;
  return null;
end;
$$;
create trigger notifications_push after insert on public.notifications for each row execute function private.on_notification_insert();

-- For the function (service role, token checked): what to send, VAPID keys, outcome per subscription.
create or replace function public.push_job(p_token text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n public.notifications;
begin
  if not private.push_token_ok(p_token) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  select * into n from public.notifications where id = p_id;
  return jsonb_build_object(
    'title', n.title, 'body', n.body, 'link', n.link, 'tag', n.kind || ':' || coalesce(n.link, ''),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                      from public.push_subscriptions s where s.user_id = n.user_id), '[]'),
    'vapid_public', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public'),
    'vapid_private', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private'));
end;
$$;
create or replace function public.push_set_vapid(p_token text, p_public text, p_private text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.push_token_ok(p_token) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  if exists (select 1 from vault.secrets where name = 'vapid_public') then return false; end if;
  perform vault.create_secret(p_public, 'vapid_public', 'Web Push VAPID public key');
  perform vault.create_secret(p_private, 'vapid_private', 'Web Push VAPID private key');
  return true;
end;
$$;
create or replace function public.push_result(p_token text, p_sub uuid, p_ok boolean, p_gone boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.push_token_ok(p_token) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  if p_gone then delete from public.push_subscriptions where id = p_sub;
  elsif p_ok then update public.push_subscriptions set last_ok_at = now(), failures = 0 where id = p_sub;
  else update public.push_subscriptions set failures = failures + 1 where id = p_sub;
    delete from public.push_subscriptions where id = p_sub and failures >= 20;
  end if;
end;
$$;

-- Grants and wrappers ---------------------------------------------------------------------------------------------
revoke execute on all functions in schema private from public, anon;
grant execute on function private.save_push_subscription(text, text, text, text), private.delete_push_subscription(text), private.vapid_public_key() to authenticated;
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_ua text default null)
returns void language sql security invoker set search_path = '' as $$ select private.save_push_subscription(p_endpoint, p_p256dh, p_auth, p_ua); $$;
create or replace function public.delete_push_subscription(p_endpoint text)
returns void language sql security invoker set search_path = '' as $$ select private.delete_push_subscription(p_endpoint); $$;
create or replace function public.vapid_public_key()
returns text language sql stable security invoker set search_path = '' as $$ select private.vapid_public_key(); $$;
revoke execute on function public.save_push_subscription(text, text, text, text), public.delete_push_subscription(text), public.vapid_public_key() from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text), public.delete_push_subscription(text), public.vapid_public_key() to authenticated;
revoke execute on function public.push_job(text, uuid), public.push_set_vapid(text, text, text), public.push_result(text, uuid, boolean, boolean) from public, anon, authenticated;
grant execute on function public.push_job(text, uuid), public.push_set_vapid(text, text, text), public.push_result(text, uuid, boolean, boolean) to service_role;

-- Daily summary at 07:05 Skopje winter time (08:05 in summer); notifications older than 90 days removed.
select cron.schedule('daily-digest', '5 6 * * *', $job$ select private.daily_digest() $job$);
select cron.schedule('notifications-purge', '23 3 * * *', $job$ delete from public.notifications where created_at < now() - interval '90 days' $job$);
