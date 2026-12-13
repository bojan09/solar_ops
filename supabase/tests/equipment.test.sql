-- Access and behaviour tests for 20261213135755_equipment.sql (apply plants first). Run inside a rolled-back transaction.
do $$
declare
  o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  v_org uuid; v_org2 uuid; v_plant uuid; v_plant2 uuid; v_inv uuid; v_inv2 uuid; v_str uuid; v_blk uuid;
  v_type_inv uuid; v_type_mod uuid; v_type_trf uuid; v_m_inv uuid; v_m_mod uuid; v_m_other uuid;
  v_u1 uuid; v_u2 uuid; v_u3 uuid; v_mod_unit uuid; v_n int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e-tech@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e-out@test.example', now(), now(), now());
  select id into v_type_inv from public.equipment_types where org_id is null and key = 'inverter';
  select id into v_type_mod from public.equipment_types where org_id is null and key = 'module';
  select id into v_type_trf from public.equipment_types where org_id is null and key = 'transformer';

  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Опрема Тест ДООЕЛ');
  if (select count(*) from public.equipment_types where org_id is null) <> 9 then raise exception 'E1 standard types not visible'; end if;
  update public.equipment_types set name = 'Хак' where id = v_type_inv;
  get diagnostics v_n = row_count; if v_n <> 0 then raise exception 'E1 standard type edited'; end if;
  insert into public.plants (org_id, code, name) values (v_org, 'SK01', 'Скопје') returning id into v_plant;

  -- Generate: 1 block × 2 inverters × 2 MPPT × 2 strings = 1 + 2 + 4 + 8 = 15 positions.
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs, warranty_years) values
    (v_org, v_type_mod, 'JA Solar', 'JAM72S30-550/MR', '{"wp":550}', 12) returning id into v_m_mod;
  select public.generate_structure(v_plant, 1, 2, 2, 2, 22, 110, v_m_mod) into v_n;
  if v_n <> 15 or (select count(*) from public.positions where plant_id = v_plant) <> 15 then raise exception 'E2 generate count %', v_n; end if;
  if not exists (select 1 from public.positions where code = 'SK01-A-INV02-S04' and kind = 'string' and module_count = 22) then raise exception 'E2 string codes'; end if;
  begin perform public.generate_structure(v_plant, 1, 2, 2, 2, 22); raise exception 'E2 second generate allowed'; exception when unique_violation then null; end;
  select id into v_inv from public.positions where code = 'SK01-A-INV01';
  select id into v_inv2 from public.positions where code = 'SK01-A-INV02';
  select id into v_str from public.positions where code = 'SK01-A-INV01-S01';
  select id into v_blk from public.positions where code = 'SK01-A';
  -- Tree rules.
  begin insert into public.positions (org_id, plant_id, parent_id, kind, code) values (v_org, v_plant, v_blk, 'mppt', 'BAD1'); raise exception 'E3 mppt under block allowed'; exception when check_violation then null; end;
  begin insert into public.positions (org_id, plant_id, kind, code) values (v_org, v_plant, 'device', 'BAD2'); raise exception 'E3 device without type allowed'; exception when check_violation then null; end;
  insert into public.positions (org_id, plant_id, kind, code, type_id) values (v_org, v_plant, 'device', 'SK01-TRF1', v_type_trf);
  begin update public.positions set kind = 'block' where id = v_inv; raise exception 'E3 kind change allowed'; exception when insufficient_privilege then null; end;

  -- Units, install, swap (history), transfer, remove.
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) values (v_org, v_type_inv, 'Huawei', 'SUN2000-100KTL-M2', '{"ratedKw":100,"mppts":10}') returning id into v_m_inv;
  insert into public.equipment (org_id, model_id, serial) values (v_org, v_m_inv, 'HV2100001') returning id into v_u1;
  insert into public.equipment (org_id, model_id, serial) values (v_org, v_m_inv, 'HV2100002') returning id into v_u2;
  begin insert into public.equipment (org_id, model_id, serial) values (v_org, v_m_inv, 'HV2100001'); raise exception 'E4 duplicate serial allowed'; exception when unique_violation then null; end;
  perform public.install_equipment(v_inv, v_u1);
  if (select lifecycle from public.equipment where id = v_u1) <> 'installed' then raise exception 'E4 lifecycle after install'; end if;
  begin perform public.install_equipment(v_str, v_u2); raise exception 'E4 inverter into string allowed'; exception when check_violation then null; end;
  perform public.install_equipment(v_inv, v_u2, now() + interval '1 hour', 'rma');
  if (select lifecycle from public.equipment where id = v_u1) <> 'rma' then raise exception 'E5 replaced unit disposition'; end if;
  if (select count(*) from public.installations where position_id = v_inv) <> 2 then raise exception 'E5 history rows'; end if;
  if (select reason from public.installations where position_id = v_inv and removed_at is null) <> 'replacement' then raise exception 'E5 replacement reason'; end if;
  perform public.install_equipment(v_inv2, v_u2, now() + interval '2 hours');
  if exists (select 1 from public.installations where position_id = v_inv and removed_at is null) then raise exception 'E6 transfer left position occupied'; end if;
  if (select reason from public.installations where position_id = v_inv2 and removed_at is null) <> 'transfer' then raise exception 'E6 transfer reason'; end if;
  perform public.remove_equipment(v_inv2, now() + interval '3 hours', 'removed');
  if (select lifecycle from public.equipment where id = v_u2) <> 'removed' then raise exception 'E6 remove lifecycle'; end if;
  begin delete from public.positions where id = v_inv; raise exception 'E7 position with history deleted'; exception when foreign_key_violation then null; end;
  begin delete from public.plants where id = v_plant; raise exception 'E7 plant with structure deleted'; exception when foreign_key_violation then null; end;

  -- Cross-company: a unit of another company cannot go into this plant.
  select org_id into v_org2 from public.create_organization('Друга ДООЕЛ');
  insert into public.equipment_models (org_id, type_id, manufacturer, model) values (v_org2, v_type_inv, 'SMA', 'STP 110') returning id into v_m_other;
  insert into public.equipment (org_id, model_id, serial) values (v_org2, v_m_other, 'X1') returning id into v_u3;
  begin perform public.install_equipment(v_inv, v_u3); raise exception 'E8 cross-company install allowed'; exception when no_data_found then null; end;
  begin insert into public.equipment (org_id, model_id, serial) values (v_org, v_m_other, 'X2'); raise exception 'E8 unit with other company model'; exception when check_violation then null; end;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');

  -- Technician reads the structure but cannot change it.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.positions) <> 16 then raise exception 'E9 technician should see 16 positions'; end if;
  if (select count(*) from public.installations) <> 3 then raise exception 'E9 technician should see history'; end if;
  begin perform public.install_equipment(v_inv, v_u2); raise exception 'E9 technician installed'; exception when insufficient_privilege then null; end;
  begin insert into public.positions (org_id, plant_id, parent_id, kind, code) values (v_org, v_plant, v_blk, 'inverter', 'HACK'); raise exception 'E9 technician added position'; exception when insufficient_privilege then null; end;
  execute 'reset role';

  -- Outsider sees nothing.
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.positions) + (select count(*) from public.equipment) + (select count(*) from public.installations) + (select count(*) from public.equipment_models) <> 0 then raise exception 'E10 outsider sees data'; end if;
  execute 'reset role';
end $$;
