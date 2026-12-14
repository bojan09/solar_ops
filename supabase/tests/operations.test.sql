-- Tests for the operations migration (faults, work orders, timeline). Run rolled back.
do $$
declare
  o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); t2 uuid := gen_random_uuid(); v uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  v_org uuid; v_plant uuid; v_inv uuid; v_mod uuid; f1 uuid; f2 uuid; w uuid; w2 uuid; r record; v_n int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o-tech@test.example', now(), now(), now()),
    (t2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o-tech2@test.example', now(), now(), now()),
    (v, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o-viewer@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o-out@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Операции Тест');
  insert into public.plants (org_id, code, name, dc_kwp) values (v_org, 'SK01', 'Скопје', 1000) returning id into v_plant;
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) select v_org, id, 'JA', 'M550', '{"wp":550}' from public.equipment_types where org_id is null and key = 'module' returning id into v_mod;
  perform public.generate_structure(v_plant, 0, 2, 2, 2, 20, null, v_mod);
  select id into v_inv from public.positions where code = 'SK01-INV01';
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link'), (v_org, t2, 'technician', 'active', 'link'), (v_org, v, 'viewer', 'active', 'link');

  -- Technician reports faults; numbers are per company and sequential; viewer and outsider cannot.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  f1 := public.report_fault(v_plant, v_inv, 'Инверторот не работи', 'Грешка 2032', 'critical');
  f2 := public.report_fault(v_plant, null, 'Скршена ограда', null, 'minor');
  if (select string_agg(number, ',' order by number) from public.faults) <> 'F-000001,F-000002' then raise exception 'O1 fault numbers'; end if;
  begin perform public.create_work_order(v_plant, v_inv, 'Хак'); raise exception 'O2 technician created WO'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.report_fault(v_plant, null, 'Хак'); raise exception 'O3 viewer reported'; exception when insufficient_privilege then null; end;
  if (select count(*) from public.faults) <> 2 then raise exception 'O3 viewer reads faults'; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.report_fault(v_plant, null, 'Хак'); raise exception 'O4 outsider reported'; exception when insufficient_privilege then null; end;
  if (select count(*) from public.faults) + (select count(*) from public.work_orders) <> 0 then raise exception 'O4 outsider sees data'; end if;
  execute 'reset role';

  -- Owner: loss preview, WO from the critical fault (priority floor high), assigned to technician.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select * into r from public.loss_preview(v_plant, v_inv);
  if r.kwp <> 44.00 then raise exception 'O5 kwp % (4 strings × 20 × 550 W)', r.kwp; end if;
  w := public.create_work_order(v_plant, v_inv, 'Замена на инвертор', null, 'corrective', null, t, null, array[f1]);
  select * into r from public.work_orders where id = w;
  if r.number <> 'WO-000001' or r.status <> 'assigned' or r.priority not in ('high', 'critical') or r.due_date is null or r.est_kwp <> 44.00 then raise exception 'O6 WO %', row_to_json(r); end if;
  if (select status from public.faults where id = f1) <> 'wo_created' then raise exception 'O6 fault not linked'; end if;
  begin perform public.create_work_order(v_plant, null, 'Втор', null, 'corrective', null, null, null, array[f1]); raise exception 'O7 fault reused'; exception when check_violation then null; end;
  begin perform public.wo_transition(w, 'closed'); raise exception 'O7 assigned → closed allowed'; exception when check_violation then null; end;
  execute 'reset role';

  -- Another technician cannot touch it; the assignee works it through.
  perform set_config('request.jwt.claims', json_build_object('sub', t2, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.wo_transition(w, 'accepted'); raise exception 'O8 other technician moved WO'; exception when insufficient_privilege then null; end;
  begin perform public.wo_comment(w, 'хак'); raise exception 'O8 other technician commented'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.wo_transition(w, 'accepted');
  perform public.wo_transition(w, 'in_progress');
  perform public.wo_comment(w, 'Пристигнав на локација.');
  begin perform public.wo_transition(w, 'completed', 'кратко'); raise exception 'O9 short completion note'; exception when check_violation then null; end;
  begin perform public.wo_transition(w, 'completed', 'Заменет е IGBT модулот, инверторот работи.'); raise exception 'O9 six words accepted'; exception when check_violation then null; end;
  perform public.wo_transition(w, 'completed', 'Заменет е IGBT модулот на инверторот, проверено е и инверторот повторно работи.');
  begin perform public.wo_transition(w, 'closed'); raise exception 'O9 technician closed'; exception when check_violation then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.wo_transition(w, 'closed', 'Проверено.');
  if (select status from public.faults where id = f1) <> 'resolved' then raise exception 'O10 fault not resolved on close'; end if;
  if (select count(*) from public.wo_events where work_order_id = w) <> 6 then raise exception 'O10 timeline % events', (select count(*) from public.wo_events where work_order_id = w); end if;
  -- Cancel returns linked faults to triage; dismiss a fault; settings.
  w2 := public.create_work_order(v_plant, null, 'Поправка на ограда', null, 'corrective', 'low', null, null, array[f2]);
  if (select status from public.work_orders where id = w2) <> 'open' then raise exception 'O11 unassigned WO not open'; end if;
  perform public.wo_transition(w2, 'cancelled', 'Не е потребно.');
  if (select status || coalesce(work_order_id::text, '-') from public.faults where id = f2) <> 'triaged-' then raise exception 'O11 cancel did not free the fault'; end if;
  perform public.set_fault_status(f2, 'dismissed', 'Сопственикот на земјиштето ќе ја поправи.');
  perform public.update_settings(v_org, 6000, '{"medium": 1000, "high": 5000, "critical": 20000}');
  if (select tariff_mkd_mwh from public.org_settings where org_id = v_org) <> 6000 then raise exception 'O12 settings'; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.update_settings(v_org, 1, '{}'); raise exception 'O12 technician changed settings'; exception when insufficient_privilege then null; end;
  begin insert into public.faults (org_id, number, plant_id, title) values (v_org, 'X', v_plant, 'Директно'); raise exception 'O13 direct insert allowed'; exception when insufficient_privilege then null; end;
  execute 'reset role';
end $$;
