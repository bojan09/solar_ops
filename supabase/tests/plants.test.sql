-- Access tests for 20261213133637_plants.sql. Run inside a transaction that is rolled back:
--   begin; <migrations if not applied>; <this file>; rollback;
-- Fictitious users and companies; every check raises an exception on failure.
do $$
declare
  o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  v_org uuid; v_org2 uuid; v_plant uuid; v_n int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p-tech@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p-out@test.example', now(), now(), now());

  -- Owner creates a company and a plant; stamps are set by the database.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Тест Сонце ДООЕЛ');
  insert into public.plants (org_id, code, name, lat, lng, created_by) values (v_org, 'SK01', 'Скопје – Илинден', 41.994, 21.566, x) returning id into v_plant;
  if (select created_by from public.plants where id = v_plant) <> o then raise exception 'P1 created_by not stamped from the session'; end if;
  -- Same code twice in one company is refused; bad code / half coordinates are refused.
  begin insert into public.plants (org_id, code, name) values (v_org, 'SK01', 'Дупликат'); raise exception 'P2 duplicate code allowed'; exception when unique_violation then null; end;
  begin insert into public.plants (org_id, code, name) values (v_org, 'sk 1', 'Лош код'); raise exception 'P2 bad code allowed'; exception when check_violation then null; end;
  begin insert into public.plants (org_id, code, name, lat) values (v_org, 'SK02', 'Половина', 41.9); raise exception 'P2 lat without lng allowed'; exception when check_violation then null; end;
  -- Owner edits; the company of a row cannot be moved.
  select org_id into v_org2 from public.create_organization('Друга Компанија');
  begin update public.plants set org_id = v_org2 where id = v_plant; raise exception 'P3 org_id update allowed'; exception when insufficient_privilege then null; end;
  update public.plants set name = 'Скопје Илинден' where id = v_plant;
  if (select org_id from public.plants where id = v_plant) <> v_org then raise exception 'P3 org_id changed'; end if;
  if (select name from public.plants where id = v_plant) <> 'Скопје Илинден' then raise exception 'P3 owner edit failed'; end if;
  -- Another company may reuse the code.
  insert into public.plants (org_id, code, name) values (v_org2, 'SK01', 'Друга централа');
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');
  execute 'reset role';

  -- Technician (active member of the first company only) reads but cannot write.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.plants) <> 1 then raise exception 'P4 technician should see exactly the 1 plant of their company'; end if;
  update public.plants set name = 'Хак' where id = v_plant;
  get diagnostics v_n = row_count; if v_n <> 0 then raise exception 'P4 technician updated a plant'; end if;
  begin insert into public.plants (org_id, code, name) values (v_org, 'XX01', 'Хак'); raise exception 'P4 technician inserted'; exception when insufficient_privilege then null; end;
  delete from public.plants where id = v_plant;
  get diagnostics v_n = row_count; if v_n <> 0 then raise exception 'P4 technician deleted a plant'; end if;
  execute 'reset role';

  -- Outsider sees nothing and cannot insert into someone else's company.
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.plants) <> 0 then raise exception 'P5 outsider sees plants'; end if;
  begin insert into public.plants (org_id, code, name) values (v_org, 'XX02', 'Хак'); raise exception 'P5 outsider inserted'; exception when insufficient_privilege then null; end;
  execute 'reset role';

  -- Owner deletes a plant.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  delete from public.plants where id = v_plant;
  get diagnostics v_n = row_count; if v_n <> 1 then raise exception 'P6 owner delete failed'; end if;
  execute 'reset role';
  raise notice 'plants tests passed';
end $$;
