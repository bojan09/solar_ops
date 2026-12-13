-- Tests for the alarms migration (import, matching, dedupe, auto-fault, review, assign). Run rolled back.
do $$
declare
  o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  v_org uuid; v_plant uuid; v_inv1 uuid; v_inv2 uuid; v_invm uuid; v_mod uuid; v_eq uuid; res jsonb; a_minor uuid; a_unk uuid; f uuid; v_n int;
  rows_ jsonb;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a-tech@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a-out@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Аларми Тест');
  insert into public.plants (org_id, code, name, dc_kwp) values (v_org, 'AL01', 'Аларми', 500) returning id into v_plant;
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) select v_org, id, 'JA', 'M550', '{"wp":550}' from public.equipment_types where org_id is null and key = 'module' returning id into v_mod;
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) select v_org, id, 'Huawei', 'SUN2000-100KTL', '{}' from public.equipment_types where org_id is null and key = 'inverter' returning id into v_invm;
  perform public.generate_structure(v_plant, 0, 2, 1, 1, 20, null, v_mod);
  select id into v_inv1 from public.positions where code = 'AL01-INV01';
  select id into v_inv2 from public.positions where code = 'AL01-INV02';
  execute 'reset role';
  insert into public.equipment (org_id, model_id, serial, lifecycle) values (v_org, v_invm, 'HW-SN-0001', 'installed') returning id into v_eq;
  insert into public.installations (org_id, equipment_id, position_id) values (v_org, v_eq, v_inv1);
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');

  rows_ := jsonb_build_array(
    jsonb_build_object('occurred_at', '2026-12-01T08:00:00Z', 'serial', 'hw-sn-0001', 'code', '2032', 'name', 'Grid loss', 'severity', 'critical'),
    jsonb_build_object('occurred_at', '2026-12-01T09:00:00Z', 'serial', 'HW-SN-0001', 'code', '2032', 'name', 'Grid loss', 'severity', 'critical'),
    jsonb_build_object('occurred_at', '2026-12-01T10:00:00Z', 'device', 'al01-inv02', 'code', '2086', 'name', 'External fan abnormal', 'severity', 'minor'),
    jsonb_build_object('occurred_at', '2026-12-01T11:00:00Z', 'serial', 'UNKNOWN-1', 'device', 'Inverter-X', 'code', '2001', 'name', 'High string input voltage', 'severity', 'major'));

  -- Technician and outsider cannot import.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.import_alarms(v_plant, 'fusionsolar', 'x.xlsx', rows_); raise exception 'A1 technician imported'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.import_alarms(v_plant, 'fusionsolar', 'x.xlsx', rows_); raise exception 'A1 outsider imported'; exception when insufficient_privilege then null; end;
  execute 'reset role';

  -- Owner imports: two critical alarms on the same unit → one fault (second linked); minor waits; unknown device waits.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  res := public.import_alarms(v_plant, 'fusionsolar', 'alarms.xlsx', rows_);
  if (res ->> 'created')::int <> 4 or (res ->> 'faults')::int <> 1 or (res ->> 'linked')::int <> 1 or (res ->> 'review')::int <> 2 or (res ->> 'unmatched')::int <> 1 then raise exception 'A2 result %', res; end if;
  select count(*) into v_n from public.faults where source = 'alarm' and position_id = v_inv1 and equipment_id = v_eq and severity = 'critical' and alarm_key = '2032';
  if v_n <> 1 then raise exception 'A2 fault count %', v_n; end if;
  if (select reported_at from public.faults where alarm_key = '2032') <> '2026-12-01T08:00:00Z'::timestamptz then raise exception 'A2 fault time'; end if;
  if (select count(*) from public.alarms where status = 'fault' and fault_id is not null) <> 2 then raise exception 'A2 alarms not linked'; end if;
  if (select matched_by from public.alarms where code = '2086') <> 'name' then raise exception 'A2 device-name match'; end if;

  -- Re-import is idempotent; the cleared time is the only news.
  res := public.import_alarms(v_plant, 'fusionsolar', 'alarms.xlsx', rows_);
  if (res ->> 'created')::int <> 0 or (res ->> 'duplicates')::int <> 4 then raise exception 'A3 re-import %', res; end if;
  res := public.import_alarms(v_plant, 'fusionsolar', 'alarms.xlsx', jsonb_build_array(rows_ -> 0 || '{"cleared_at":"2026-12-01T08:30:00Z"}'));
  if (res ->> 'cleared')::int <> 1 or (select cleared_at from public.alarms where occurred_at = '2026-12-01T08:00:00Z') is null then raise exception 'A3 cleared %', res; end if;
  if (select status from public.faults where alarm_key = '2032') <> 'new' then raise exception 'A3 cleared alarm closed the fault'; end if;

  -- Bad rows name the row; size limit.
  begin perform public.import_alarms(v_plant, 'file', 'bad.csv', jsonb_build_array(rows_ -> 2, '{"occurred_at":"not a date","name":"x"}'::jsonb)); raise exception 'A4 bad time accepted';
  exception when check_violation then if sqlerrm <> 'import_row:2:time' then raise exception 'A4 message %', sqlerrm; end if; end;
  begin perform public.import_alarms(v_plant, 'file', 'bad.csv', '[{"occurred_at":"2026-12-01T10:00:00Z"}]'); raise exception 'A4 no name accepted';
  exception when check_violation then null; end;
  execute 'reset role';

  select id into a_minor from public.alarms where code = '2086';
  select id into a_unk from public.alarms where code = '2001';

  -- Technician: may raise a fault from a matched alarm, not from an unmatched one; may not dismiss or assign.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.review_alarm(a_unk, 'fault'); raise exception 'A5 unmatched became fault'; exception when check_violation then null; end;
  begin perform public.review_alarm(a_unk, 'dismiss', 'шум'); raise exception 'A5 technician dismissed'; exception when insufficient_privilege then null; end;
  begin perform public.assign_alarm(a_unk, v_inv2); raise exception 'A5 technician assigned'; exception when insufficient_privilege then null; end;
  f := public.review_alarm(a_minor, 'fault');
  if (select severity || '/' || source from public.faults where id = f) <> 'minor/alarm' then raise exception 'A5 minor fault'; end if;
  begin perform public.review_alarm(a_minor, 'fault'); raise exception 'A5 reviewed twice'; exception when check_violation then null; end;
  if (select count(*) from public.alarms) <> 4 then raise exception 'A5 technician reads alarms'; end if;
  execute 'reset role';

  -- Owner: assign the unknown device, then dismiss needs a reason.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.assign_alarm(a_unk, v_inv2);
  if (select matched_by from public.alarms where id = a_unk) <> 'manual' then raise exception 'A6 assign'; end if;
  begin perform public.review_alarm(a_unk, 'dismiss', '  '); raise exception 'A6 empty reason'; exception when check_violation then null; end;
  perform public.review_alarm(a_unk, 'dismiss', 'Тест на мрежата');
  if (select status from public.alarms where id = a_unk) <> 'dismissed' then raise exception 'A6 dismiss'; end if;
  -- Direct writes are closed.
  begin update public.alarms set status = 'review' where id = a_unk; if found then raise exception 'A7 direct update'; end if; exception when insufficient_privilege then null; end;
  -- Auto-fault levels: only critical → a new major alarm waits.
  perform public.set_alarm_auto_fault(v_org, array['critical']);
  res := public.import_alarms(v_plant, 'sma', 'events.csv', '[{"occurred_at":"2026-12-02T10:00:00Z","serial":"HW-SN-0001","code":"3501","name":"Insulation fault","severity":"major"}]');
  if (res ->> 'review')::int <> 1 or (res ->> 'faults')::int <> 0 then raise exception 'A8 auto levels %', res; end if;
  begin perform public.set_alarm_auto_fault(v_org, array['bogus']); raise exception 'A8 bad level'; exception when check_violation then null; end;
  execute 'reset role';

  -- Outsider sees nothing.
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.alarms) <> 0 then raise exception 'A9 outsider reads alarms'; end if;
  begin perform public.review_alarm(a_minor, 'dismiss', 'x'); raise exception 'A9 outsider reviewed'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  raise notice 'alarms tests passed';
end;
$$;
