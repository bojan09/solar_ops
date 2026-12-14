-- Tests for the offline_ops migration (apply_op: idempotency, expected-state conflicts, reassignment, device time,
-- offline fault report, refusals stored, other users' op ids). Run rolled back.
do $$
declare
  o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); t2 uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  v_org uuid; v_plant uuid; v_mod uuid; w uuid; op1 uuid := gen_random_uuid(); op2 uuid := gen_random_uuid(); res jsonb; f uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f-tech@test.example', now(), now(), now()),
    (t2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f-tech2@test.example', now(), now(), now()),
    (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f-out@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Терен Офлајн');
  insert into public.plants (org_id, code, name) values (v_org, 'OF01', 'Офлајн') returning id into v_plant;
  insert into public.equipment_models (org_id, type_id, manufacturer, model, specs) select v_org, id, 'JA', 'M500', '{"wp":500}' from public.equipment_types where org_id is null and key = 'module' returning id into v_mod;
  perform public.generate_structure(v_plant, 0, 1, 1, 1, 20, null, v_mod);
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link'), (v_org, t2, 'technician', 'active', 'link');
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  w := public.create_work_order(v_plant, null, 'Миење панели', null, 'preventive', 'low', t, null, null);
  execute 'reset role';

  -- Technician, offline 2 hours ago: accept (expect assigned) → applied, device time on the timeline; replay → same, flagged.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  res := public.apply_op(op1, 'wo_transition', jsonb_build_object('wo', w, 'to', 'accepted', 'expect', 'assigned', 'at', (now() - interval '2 hours')::text));
  if not (res ->> 'ok')::boolean or res ->> 'status' <> 'accepted' then raise exception 'F1 apply %', res; end if;
  res := public.apply_op(op1, 'wo_transition', jsonb_build_object('wo', w, 'to', 'accepted', 'expect', 'assigned'));
  if not (res ->> 'replay')::boolean or (select count(*) from public.wo_events where work_order_id = w and kind = 'status' and to_status = 'accepted') <> 1 then raise exception 'F1 replay %', res; end if;
  if (select client_at from public.wo_events where work_order_id = w and to_status = 'accepted') > now() - interval '1 hour' then raise exception 'F1 client_at'; end if;
  -- Stale expectation → conflict, nothing applied; stored (replay gives the same conflict).
  res := public.apply_op(op2, 'wo_transition', jsonb_build_object('wo', w, 'to', 'in_progress', 'expect', 'assigned'));
  if (res ->> 'conflict')::boolean is not true or res ->> 'status' <> 'accepted' then raise exception 'F2 conflict %', res; end if;
  if (select status from public.work_orders where id = w) <> 'accepted' then raise exception 'F2 applied anyway'; end if;
  res := public.apply_op(op2, 'wo_transition', jsonb_build_object('wo', w, 'to', 'in_progress', 'expect', 'accepted'));
  if (res ->> 'conflict')::boolean is not true or not (res ->> 'replay')::boolean then raise exception 'F2 replay %', res; end if;
  -- Refusal is stored (short completion note).
  res := public.apply_op(gen_random_uuid(), 'wo_transition', jsonb_build_object('wo', w, 'to', 'in_progress', 'expect', 'accepted'));
  res := public.apply_op(gen_random_uuid(), 'wo_transition', jsonb_build_object('wo', w, 'to', 'completed', 'expect', 'in_progress', 'note', 'кратко'));
  if (res ->> 'ok')::boolean or res ->> 'error' <> 'completion_note' then raise exception 'F3 refusal %', res; end if;
  res := public.apply_op(gen_random_uuid(), 'wo_comment', jsonb_build_object('wo', w, 'note', 'Пристигнав.'));
  if not (res ->> 'ok')::boolean then raise exception 'F3 comment %', res; end if;
  -- Offline fault report by position code, 3 hours ago → reported_at kept; unknown code refused.
  res := public.apply_op(gen_random_uuid(), 'report_fault', jsonb_build_object('plant', v_plant, 'position', 'of01-inv01', 'title', 'Инверторот не работи', 'severity', 'critical', 'at', (now() - interval '3 hours')::text));
  if not (res ->> 'ok')::boolean or res ->> 'number' <> 'F-000001' then raise exception 'F4 fault %', res; end if;
  f := (res ->> 'id')::uuid;
  if (select reported_at from public.faults where id = f) > now() - interval '2 hours' then raise exception 'F4 reported_at'; end if;
  res := public.apply_op(gen_random_uuid(), 'report_fault', jsonb_build_object('plant', v_plant, 'position', 'NOPE', 'title', 'Хак'));
  if (res ->> 'ok')::boolean or res ->> 'error' <> 'position' then raise exception 'F4 bad position %', res; end if;
  execute 'reset role';

  -- Another user cannot reuse an op id; an outsider gets not_found; reassignment → conflict for the old assignee.
  perform set_config('request.jwt.claims', json_build_object('sub', t2, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.apply_op(op1, 'wo_comment', jsonb_build_object('wo', w, 'note', 'x')); raise exception 'F5 op id reused'; exception when check_violation then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  res := public.apply_op(gen_random_uuid(), 'wo_comment', jsonb_build_object('wo', w, 'note', 'x'));
  if res ->> 'error' <> 'not_found' then raise exception 'F6 outsider %', res; end if;
  begin perform count(*) from private.client_ops; raise exception 'F6 log readable'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.wo_assign(w, t2, null, null);
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  res := public.apply_op(gen_random_uuid(), 'wo_transition', jsonb_build_object('wo', w, 'to', 'paused', 'expect', 'in_progress'));
  if res ->> 'reason' <> 'reassigned' then raise exception 'F7 reassigned %', res; end if;
  execute 'reset role';
end;
$$;
