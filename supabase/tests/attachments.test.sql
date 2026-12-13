-- Tests for the attachments migration (Storage object rules + attachment rows). Run rolled back.
do $$
declare o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); v uuid := gen_random_uuid(); x uuid := gen_random_uuid(); v_org uuid; v_org2 uuid; v_plant uuid; f uuid; p text;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a-o@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a-t@test.example', now(), now(), now()),
    (v, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a-v@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a-x@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Прилози Тест');
  select org_id into v_org2 from public.create_organization('Друга');
  insert into public.plants (org_id, code, name) values (v_org, 'P1', 'Една') returning id into v_plant;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link'), (v_org, v, 'viewer', 'active', 'link');
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  f := public.report_fault(v_plant, null, 'Скршен панел', null, 'major');
  p := v_org || '/fault/' || f || '/a.jpg';
  insert into storage.objects (bucket_id, name, owner_id) values ('attachments', p, t::text);
  insert into public.attachments (org_id, owner_kind, owner_id, path, mime, size_bytes) values (v_org, 'fault', f, p, 'image/jpeg', 1234);
  if (select created_by from public.attachments where path = p) <> t then raise exception 'A1 created_by'; end if;
  begin insert into storage.objects (bucket_id, name, owner_id) values ('attachments', v_org2 || '/fault/x/b.jpg', t::text); raise exception 'A2 upload to another company'; exception when insufficient_privilege then null; end;
  begin insert into public.attachments (org_id, owner_kind, owner_id, path, mime, size_bytes) values (v_org, 'fault', f, v_org2 || '/fault/' || f || '/c.jpg', 'image/jpeg', 1); raise exception 'A3 path outside folder'; exception when check_violation then null; end;
  begin insert into public.attachments (org_id, owner_kind, owner_id, path, mime, size_bytes) values (v_org, 'plant', gen_random_uuid(), v_org || '/plant/x/d.jpg', 'image/jpeg', 1); raise exception 'A3 unknown owner'; exception when check_violation then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from storage.objects where bucket_id = 'attachments') <> 1 or (select count(*) from public.attachments) <> 1 then raise exception 'A4 viewer reads'; end if;
  begin insert into storage.objects (bucket_id, name, owner_id) values ('attachments', v_org || '/fault/' || f || '/v.jpg', v::text); raise exception 'A4 viewer uploaded'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from storage.objects where bucket_id = 'attachments') + (select count(*) from public.attachments) <> 0 then raise exception 'A5 outsider sees files'; end if;
  execute 'reset role';
end $$;
