-- Tests for the email_outbox migration. Run rolled back.
do $$
declare
  o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); q uuid := gen_random_uuid();
  v_org uuid; v_plant uuid; w uuid; n integer; r record; v_tok text; v_inv record; v_ids bigint[];
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm-tech@test.example', now(), now(), now()),
    (q, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm-quiet@test.example', now(), now(), now());
  delete from private.email_outbox;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Пошта Тест');
  insert into public.plants (org_id, code, name) values (v_org, 'EM01', 'Пошта') returning id into v_plant;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link'), (v_org, q, 'technician', 'active', 'link');
  update public.profiles set lang = 'en' where id = t;

  -- A person switches e-mail off for themselves only (column grant); cannot touch the outbox.
  perform set_config('request.jwt.claims', json_build_object('sub', q, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  update public.profiles set email_notify = false where id = q;
  begin perform count(*) from private.email_outbox; raise exception 'E1 outbox readable'; exception when insufficient_privilege then null; end;
  begin perform public.email_claim('x', 1); raise exception 'E1 claim callable'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  if (select email_notify from public.profiles where id = q) then raise exception 'E1 switch'; end if;

  -- Assigned order → e-mail in the assignee's language with the in-app link; nobody e-mailed when switched off.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  w := public.create_work_order(v_plant, null, 'Washing panels', null, 'preventive', 'low', t, current_date + 3, null);
  perform public.create_work_order(v_plant, null, 'Тивко', null, 'preventive', 'low', q, null, null);
  -- Invitation by e-mail → one message with the join link, in the inviter's language; link invitations send nothing.
  select * into v_inv from public.create_invitation(v_org, 'email', 'viewer', 'New.Person@Test.example');
  perform public.create_invitation(v_org, 'link', 'technician');
  execute 'reset role';
  select * into r from private.email_outbox where kind = 'wo_assigned';
  if r.to_email <> 'm-tech@test.example' or r.lang <> 'en' or r.subject <> 'New work order: WO-000001' or r.link <> '/app/' || v_org || '/work-orders/' || w then raise exception 'E2 assigned %', row_to_json(r); end if;
  if exists (select 1 from private.email_outbox where to_email = 'm-quiet@test.example') then raise exception 'E2 opted-out person e-mailed'; end if;
  select * into r from private.email_outbox where kind = 'invitation';
  if r.to_email <> 'new.person@test.example' or r.link <> '/join/' || v_inv.token or r.subject <> 'Покана за Пошта Тест на SolarOps' or r.body not like '%како Набљудувач%' then raise exception 'E3 invitation %', row_to_json(r); end if;
  if (select count(*) from private.email_outbox) <> 2 then raise exception 'E3 count %', (select count(*) from private.email_outbox); end if;

  -- Sender: wrong token refused; claim hands out each message once, again after 10 minutes, wiped when sent.
  select decrypted_secret into v_tok from vault.decrypted_secrets where name = 'email_token';
  begin perform public.email_claim('wrong', 5); raise exception 'E4 wrong token'; exception when insufficient_privilege then null; end;
  select array_agg(id) into v_ids from public.email_claim(v_tok, 10);
  if cardinality(v_ids) <> 2 then raise exception 'E4 claim %', v_ids; end if;
  if exists (select 1 from public.email_claim(v_tok, 10)) then raise exception 'E4 claimed twice'; end if;
  perform public.email_done(v_tok, v_ids[1], null);
  perform public.email_done(v_tok, v_ids[2], 'smtp 421');
  if (select link is not null or body <> '' or sent_at is null from private.email_outbox where id = v_ids[1]) then raise exception 'E4 sent not wiped'; end if;
  update private.email_outbox set claimed_at = now() - interval '11 minutes' where id = v_ids[2];
  select count(*) into n from public.email_claim(v_tok, 10);
  if n <> 1 or (select attempts from private.email_outbox where id = v_ids[2]) <> 2 then raise exception 'E5 retry'; end if;

  -- Older than a day: expired, link wiped, never handed out.
  update private.email_outbox set created_at = now() - interval '2 days', claimed_at = null where id = v_ids[2];
  if exists (select 1 from public.email_claim(v_tok, 10)) then raise exception 'E6 expired sent'; end if;
  if (select link is not null or attempts < 5 from private.email_outbox where id = v_ids[2]) then raise exception 'E6 expired not wiped'; end if;
  raise notice 'email_outbox tests passed';
end;
$$;
