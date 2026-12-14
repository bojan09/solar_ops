-- Tests for the notifications migration. Run rolled back.
do $$
declare
  o uuid := gen_random_uuid(); o2 uuid := gen_random_uuid(); t uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  v_org uuid; v_plant uuid; w uuid; f uuid; n integer; r record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n-owner@test.example', now(), now(), now()),
    (o2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n-owner2@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n-tech@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n-out@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Известувања Тест');
  insert into public.plants (org_id, code, name) values (v_org, 'NT01', 'Известувања') returning id into v_plant;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link'), (v_org, o2, 'owner', 'active', 'link');
  update public.profiles set lang = 'en' where id = t;

  -- Owner creates an order for the technician → technician notified (in English), owner not.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  w := public.create_work_order(v_plant, null, 'Washing panels', null, 'preventive', 'low', t, current_date + 3, null);
  execute 'reset role';
  select * into r from public.notifications where user_id = t;
  if r.kind <> 'wo_assigned' or r.title <> 'New work order: WO-000001' or r.link <> '/app/' || v_org || '/work-orders/' || w or r.body not like 'Washing panels · NT01%' then raise exception 'N1 assigned %', row_to_json(r); end if;
  if exists (select 1 from public.notifications where user_id = o) then raise exception 'N1 actor notified'; end if;

  -- Technician completes → both owners notified (Macedonian), technician not; critical fault → owners.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.wo_transition(w, 'in_progress');
  perform public.wo_transition(w, 'completed', 'Измиени се сите панели на двата реда и проверени се спојниците на кабелите.');
  f := public.report_fault(v_plant, null, 'Инверторот не работи', null, 'critical');
  perform public.report_fault(v_plant, null, 'Мала работа', null, 'minor');
  -- Own notifications only; can mark read; cannot read others'.
  if (select count(*) from public.notifications) <> 1 then raise exception 'N2 technician sees others'; end if;
  update public.notifications set read_at = now();
  if (select count(*) from public.notifications where read_at is null) <> 0 then raise exception 'N2 mark read'; end if;
  begin update public.notifications set title = 'x'; raise exception 'N2 title writable'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  select count(*) into n from public.notifications where user_id in (o, o2) and kind = 'wo_completed' and title = 'Налогот WO-000001 е завршен';
  if n <> 2 then raise exception 'N3 completed %', n; end if;
  select count(*) into n from public.notifications where user_id in (o, o2) and kind = 'fault_critical';
  if n <> 2 then raise exception 'N3 critical %', n; end if;
  if exists (select 1 from public.notifications where user_id = t and kind <> 'wo_assigned') then raise exception 'N3 technician got owner notices'; end if;

  -- Reassignment notifies the new assignee only (owner o2 assigns to owner o → o notified).
  perform set_config('request.jwt.claims', json_build_object('sub', o2, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  w := public.create_work_order(v_plant, null, 'Ограда', null, 'corrective', 'low', null, current_date - 2, null);
  perform public.wo_assign(w, o, null, null);
  execute 'reset role';
  if (select count(*) from public.notifications where user_id = o and kind = 'wo_assigned') <> 1 then raise exception 'N4 reassigned'; end if;

  -- Daily summary (runs from cron: no signed-in user): overdue order → owners, once per day.
  perform set_config('request.jwt.claims', '', true);
  n := private.daily_digest();
  if n <> 2 then raise exception 'N5 digest %', n; end if;
  if private.daily_digest() <> 0 then raise exception 'N5 digest twice'; end if;
  if (select body from public.notifications where user_id = o2 and kind = 'daily_digest') <> '1 задоцнети налози · 0 рокови во 7 дена' then raise exception 'N5 body'; end if;

  -- Push subscriptions: own rows; a device moves to the new user; the cleaner API is closed to clients.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.save_push_subscription('https://push.example/abc', 'p', 'a', 'test');
  if (select count(*) from public.push_subscriptions) <> 1 then raise exception 'N6 save'; end if;
  begin perform public.push_job('x', gen_random_uuid()); raise exception 'N6 push_job callable'; exception when insufficient_privilege then null; end;
  begin insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (t, 'https://push.example/d', 'p', 'a'); raise exception 'N6 direct insert'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.push_subscriptions) + (select count(*) from public.notifications) <> 0 then raise exception 'N7 outsider reads'; end if;
  perform public.save_push_subscription('https://push.example/abc', 'p2', 'a2', 'test');
  execute 'reset role';
  if (select user_id from public.push_subscriptions where endpoint = 'https://push.example/abc') <> x then raise exception 'N7 device moved'; end if;
  -- A notification for a user with a subscription queues a pg_net call (not sent inside this rolled-back test).
  insert into public.notifications (user_id, org_id, kind, title) values (x, v_org, 'daily_digest', 'test');
  if not exists (select 1 from net.http_request_queue where url like '%/functions/v1/notify-push') then raise exception 'N8 push not queued'; end if;
end;
$$;
