-- Tests for the production migration (yield table, daily production, performance, downtime, deadlines). Run rolled back.
do $$
declare
  o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  v_org uuid; v_plant uuid; v_mod uuid; v_inv uuid; v_str uuid; res jsonb; r record; f1 uuid; f2 uuid; d uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p-tech@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p-out@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Производство Тест');
  insert into public.plants (org_id, code, name) values (v_org, 'PR01', 'Производство') returning id into v_plant;
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) select v_org, id, 'JA', 'M500', '{"wp":500}' from public.equipment_types where org_id is null and key = 'module' returning id into v_mod;
  -- 2 inverters × 1 MPPT × 2 strings × 20 panels × 500 W = 40 kWp (plant has no recorded dc_kwp → from structure).
  perform public.generate_structure(v_plant, 0, 2, 1, 2, 20, null, v_mod);
  select id into v_inv from public.positions where code = 'PR01-INV01';
  select id into v_str from public.positions where parent_id in (select id from public.positions where parent_id = v_inv) and kind = 'string' limit 1;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');
  if private.plant_kwp(v_plant) <> 40 then raise exception 'P0 plant kwp %', private.plant_kwp(v_plant); end if;

  -- Yield table: owner sets it; bad tables refused; technician cannot.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.set_yield_table(v_org, array[1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1]);
  begin perform public.set_yield_table(v_org, array[1, 2, 3]); raise exception 'P1 short table'; exception when check_violation then null; end;
  begin perform public.set_yield_table(v_org, array[1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 50]); raise exception 'P1 high value'; exception when check_violation then null; end;

  -- Production import: two December days; re-import updates; implausible value and future day refused.
  res := public.import_production(v_plant, 'fusionsolar', '[{"day":"2026-12-01","kwh":60},{"day":"2026-12-02","kwh":20}]');
  if (res ->> 'created')::int <> 2 then raise exception 'P2 created %', res; end if;
  res := public.import_production(v_plant, 'fusionsolar', '[{"day":"2026-12-02","kwh":40}]');
  if (res ->> 'updated')::int <> 1 or (select kwh from public.production_daily where day = '2026-12-02') <> 40 then raise exception 'P2 update %', res; end if;
  begin perform public.import_production(v_plant, 'file', '[{"day":"2026-12-03","kwh":5000}]'); raise exception 'P3 implausible accepted';
  exception when check_violation then if sqlerrm <> 'import_row:1:too_high' then raise exception 'P3 msg %', sqlerrm; end if; end;
  begin perform public.import_production(v_plant, 'file', jsonb_build_array(jsonb_build_object('day', (current_date + 2)::text, 'kwh', 1))); raise exception 'P3 future accepted';
  exception when check_violation then null; end;

  -- Performance for 1–2 Dec: expected = 40 kWp × 1 kWh/kWp/day (December) × 2 days = 80; actual 100 → ratio 1.25.
  select * into r from public.plant_performance(v_org, '2026-12-01', '2026-12-02') where plant_id = v_plant;
  if r.actual_kwh <> 100 or r.expected_kwh <> 80 or r.ratio <> 1.250 or r.days <> 2 or r.expected_period_kwh <> 80 then raise exception 'P4 performance %', row_to_json(r); end if;
  execute 'reset role';

  -- Technician reads but cannot import; outsider sees nothing.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.production_daily) <> 2 then raise exception 'P5 technician read'; end if;
  begin perform public.import_production(v_plant, 'file', '[{"day":"2026-12-04","kwh":1}]'); raise exception 'P5 technician imported'; exception when insufficient_privilege then null; end;
  -- Downtime: a critical fault on INV01 and one on a string under it; a dismissed critical fault is ignored.
  f1 := public.report_fault(v_plant, v_inv, 'Инверторот стои', null, 'critical');
  f2 := public.report_fault(v_plant, v_str, 'Стринг без напон', null, 'critical');
  perform public.report_fault(v_plant, null, 'Мал проблем', null, 'minor');
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.production_daily) <> 0 then raise exception 'P6 outsider read'; end if;
  begin perform * from public.plant_performance(v_org, '2026-12-01', '2026-12-02'); raise exception 'P6 outsider performance'; exception when insufficient_privilege then null; end;
  begin perform * from public.downtime(v_org, now() - interval '30 days'); raise exception 'P6 outsider downtime'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.downtime(v_org, now() - interval '30 days')) <> 2 then raise exception 'P7 downtime count'; end if;
  select * into r from public.downtime(v_org, now() - interval '30 days') where fault_id = f1;
  if r.kwp <> 20 or r.end_at is not null then raise exception 'P7 inverter row %', row_to_json(r); end if;
  select * into r from public.downtime(v_org, now() - interval '30 days') where fault_id = f2;
  if not (v_inv = any (r.ancestors)) or r.kwp <> 10 then raise exception 'P7 string ancestors/kwp %', row_to_json(r); end if;

  -- Deadlines: owner CRUD; plant must be the company's; warranties grouped.
  insert into public.deadlines (org_id, plant_id, kind, title, due_date) values (v_org, v_plant, 'insurance', 'Осигурување на централа', current_date + 20) returning id into d;
  update public.deadlines set done_at = now() where id = d;
  if (select done_at from public.deadlines where id = d) is null then raise exception 'P8 update'; end if;
  execute 'reset role';
  insert into public.equipment (org_id, model_id, serial, warranty_until) values (v_org, v_mod, 'W-1', current_date + 100), (v_org, v_mod, 'W-2', current_date + 100), (v_org, v_mod, 'W-3', current_date - 90);
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin insert into public.deadlines (org_id, kind, title, due_date) values (v_org, 'permit', 'Хак', current_date); raise exception 'P9 technician inserted'; exception when insufficient_privilege then null; end;
  if (select count(*) from public.deadlines) <> 1 then raise exception 'P9 technician read'; end if;
  select * into r from public.warranty_deadlines(v_org);
  if r.units <> 2 or r.model <> 'JA M500' then raise exception 'P10 warranties %', row_to_json(r); end if;
  execute 'reset role';
end;
$$;
