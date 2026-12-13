-- Behaviour tests for the imports migration (structure + units, idempotent, atomic, Owner only). Run rolled back.
do $$
declare o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); v_org uuid; v_plant uuid; v_inv_m uuid; v_mod_m uuid; j jsonb; rows jsonb;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'i-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'i-tech@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Увоз Тест');
  insert into public.plants (org_id, code, name) values (v_org, 'SK01', 'Скопје') returning id into v_plant;
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) select v_org, id, 'JA', 'M550', '{"wp":550}' from public.equipment_types where org_id is null and key = 'module' returning id into v_mod_m;
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) select v_org, id, 'Huawei', 'H100', '{"ratedKw":100}' from public.equipment_types where org_id is null and key = 'inverter' returning id into v_inv_m;
  rows := jsonb_build_array(
    jsonb_build_object('block', 'sk01-a', 'inverter', 'SK01-A-INV01', 'mppt', 'SK01-A-INV01-M01', 'string', 'SK01-A-INV01-S01', 'modules', 22, 'module_model', v_mod_m),
    jsonb_build_object('block', 'SK01-A', 'inverter', 'SK01-A-INV01', 'mppt', 'SK01-A-INV01-M01', 'string', 'SK01-A-INV01-S02', 'modules', 22),
    jsonb_build_object('block', 'SK01-A', 'inverter', 'SK01-A-INV02', 'inverter_kwp', 110, 'string', 'SK01-A-INV02-S01', 'modules', 20));
  j := public.import_structure(v_plant, rows);
  if j <> '{"rows":3,"created":7,"updated":0}'::jsonb then raise exception 'I1 first import %', j; end if;
  j := public.import_structure(v_plant, rows);
  if j <> '{"rows":3,"created":0,"updated":0}'::jsonb then raise exception 'I2 re-import not idempotent %', j; end if;
  j := public.import_structure(v_plant, jsonb_build_array(jsonb_build_object('inverter', 'SK01-A-INV02', 'string', 'SK01-A-INV02-S01', 'modules', 24)));
  if j ->> 'updated' <> '1' then raise exception 'I3 update %', j; end if;
  begin perform public.import_structure(v_plant, jsonb_build_array(jsonb_build_object('inverter', 'SK01-A'))); raise exception 'I4 kind conflict allowed'; exception when check_violation then null; end;
  j := public.import_units(v_plant, jsonb_build_array(
    jsonb_build_object('model_id', v_inv_m, 'serial', 'HV1', 'position', 'SK01-A-INV01', 'commissioned_on', '2022-05-01'),
    jsonb_build_object('model_id', v_inv_m, 'serial', 'HV2', 'position', 'sk01-a-inv02'),
    jsonb_build_object('model_id', v_inv_m, 'serial', 'HV3')));
  if j <> '{"rows":3,"created":3,"existing":0,"installed":2}'::jsonb then raise exception 'I5 units %', j; end if;
  if (select installed_at::date from public.installations i join public.equipment e on e.id = i.equipment_id where e.serial = 'HV1') <> '2022-05-01' then raise exception 'I5 commissioning date not used'; end if;
  j := public.import_units(v_plant, jsonb_build_array(jsonb_build_object('model_id', v_inv_m, 'serial', 'HV1', 'position', 'SK01-A-INV01'), jsonb_build_object('model_id', v_inv_m, 'serial', 'HV3', 'position', 'SK01-A-INV02')));
  if j <> '{"rows":2,"created":0,"existing":2,"installed":1}'::jsonb then raise exception 'I6 re-run / swap %', j; end if;
  if (select lifecycle from public.equipment where serial = 'HV2') <> 'removed' then raise exception 'I6 swapped unit not to stock'; end if;
  begin perform public.import_units(v_plant, jsonb_build_array(jsonb_build_object('model_id', v_inv_m, 'serial', 'HV9', 'position', 'NOPE'))); raise exception 'I7 unknown position allowed'; exception when check_violation then null; end;
  if exists (select 1 from public.equipment where serial = 'HV9') then raise exception 'I7 failed chunk left a unit behind'; end if;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.import_structure(v_plant, jsonb_build_array(jsonb_build_object('inverter', 'HACK1'))); raise exception 'I8 technician imported'; exception when insufficient_privilege then null; end;
  execute 'reset role';
end $$;
