-- Tests for the contacts migration. Run rolled back.
do $$
declare o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); v_org uuid; v_org2 uuid; v_p1 uuid; v_p2 uuid; v_other uuid; v_c uuid; v_n int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c-tech@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Контакти Тест');
  select org_id into v_org2 from public.create_organization('Друга');
  insert into public.plants (org_id, code, name) values (v_org, 'P1', 'Една') returning id into v_p1;
  insert into public.plants (org_id, code, name) values (v_org, 'P2', 'Друга') returning id into v_p2;
  insert into public.plants (org_id, code, name) values (v_org2, 'X1', 'Туѓа') returning id into v_other;
  insert into public.contacts (org_id, kind, name, phone, emergency) values (v_org, 'emergency', 'Противпожарна', '193', true);
  insert into public.contacts (org_id, kind, name, phone, plant_ids) values (v_org, 'landowner', 'Сопственик на земјиште', '+389 75 000 500', array[v_p1]) returning id into v_c;
  begin insert into public.contacts (org_id, name, phone, plant_ids) values (v_org, 'Хак', '070000000', array[v_other]); raise exception 'C1 other company plant allowed'; exception when check_violation then null; end;
  begin insert into public.contacts (org_id, name) values (v_org, 'Без број'); raise exception 'C2 contact without phone/email allowed'; exception when check_violation then null; end;
  begin insert into public.contacts (org_id, name, phone) values (v_org, 'Лош', 'abc'); raise exception 'C2 bad phone allowed'; exception when check_violation then null; end;
  if (select count(*) from public.contacts where plant_ids = '{}' or v_p1 = any (plant_ids)) <> 2 then raise exception 'C3 plant filter'; end if;
  if (select count(*) from public.contacts where plant_ids = '{}' or v_p2 = any (plant_ids)) <> 1 then raise exception 'C3 plant filter 2'; end if;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.contacts) <> 2 then raise exception 'C4 technician reads'; end if;
  update public.contacts set name = 'Хак' where id = v_c; get diagnostics v_n = row_count; if v_n <> 0 then raise exception 'C4 technician edited'; end if;
  execute 'reset role';
end $$;
