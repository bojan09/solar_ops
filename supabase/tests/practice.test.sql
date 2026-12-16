-- Practice company rules. Run rolled back.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); p uuid; p2 uuid; r jsonb; ok boolean; v_plant uuid; v_fault uuid; v_wo uuid; n int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pr-a@test.example', now(), now(), now()),
    (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pr-b@test.example', now(), now(), now());

  -- A: start → seeded company, idempotent, nothing done yet.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  p := public.practice_start('mk');
  p2 := public.practice_start('en');
  if p <> p2 then raise exception 'PR1 second practice company'; end if;
  if (select count(*) from public.plants where org_id = p) <> 1 then raise exception 'PR1 plant'; end if;
  if (select count(*) from public.positions where org_id = p and kind = 'string') <> 8 then raise exception 'PR1 structure'; end if;
  if (select count(*) from public.faults where org_id = p) <> 2 then raise exception 'PR1 faults'; end if;
  if (select count(*) from public.work_orders where org_id = p and assignee_id = a and status = 'assigned') <> 1 then raise exception 'PR1 work order'; end if;
  r := public.practice_status();
  if (r ->> 'org')::uuid <> p or exists (select 1 from jsonb_each_text(r -> 'done') where value = 'true') then raise exception 'PR2 seeded counts as done %', r; end if;
  -- Client cannot flip the practice flag on a real company, and cannot invite into the practice company.
  ok := false; begin update public.organizations set practice = false where id = p; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'PR3 practice flag writable'; end if;
  ok := false; begin perform public.create_invitation(p, 'link', 'technician'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'PR3 invitation into practice'; end if;
  execute 'reset role';

  -- Time passes (the seed happened in this transaction): exercises done after it count.
  execute 'set local session_replication_role = replica';  -- the stamp triggers keep created_at; skip them for the backdate
  update public.organizations set created_at = created_at - interval '1 minute' where id = p;
  update public.plants set created_at = created_at - interval '1 minute' where org_id = p;
  update public.faults set reported_at = reported_at - interval '1 minute' where org_id = p;
  update public.work_orders set created_at = created_at - interval '1 minute' where org_id = p;
  update public.wo_events set at = at - interval '1 minute' where org_id = p;
  execute 'set local session_replication_role = origin';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select id into v_plant from public.plants where org_id = p;
  v_fault := public.report_fault(v_plant, null, 'Тест дефект за вежба', null, 'minor');
  v_wo := public.create_work_order(v_plant, null, 'Налог од дефект', null, 'corrective', null, a, null, array[v_fault]);
  perform public.wo_transition(v_wo, 'in_progress');
  perform public.wo_transition(v_wo, 'completed', 'Заменет е осигурувачот и проверено е дека инверторот повторно произведува струја нормално.');
  perform public.wo_transition(v_wo, 'closed');
  r := public.practice_status();
  if not ((r -> 'done' ->> 'report')::boolean and (r -> 'done' ->> 'wo_from_fault')::boolean and (r -> 'done' ->> 'start')::boolean
          and (r -> 'done' ->> 'complete')::boolean and (r -> 'done' ->> 'close')::boolean) or (r -> 'done' ->> 'plant')::boolean then
    raise exception 'PR4 exercises %', r;
  end if;

  -- B sees nothing of A's practice company and has no status.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  if exists (select 1 from public.organizations where id = p) or exists (select 1 from public.plants where org_id = p) then raise exception 'PR5 leak'; end if;
  if public.practice_status() is not null then raise exception 'PR5 status'; end if;
  perform public.practice_delete();  -- deletes only B's own (none)
  execute 'reset role';
  if not exists (select 1 from public.organizations where id = p) then raise exception 'PR6 B deleted A'; end if;

  -- No digest for practice companies.
  update public.work_orders set due_date = current_date - 5, status = 'assigned' where org_id = p and id <> v_wo;
  perform private.daily_digest();
  if exists (select 1 from public.notifications where org_id = p and kind = 'daily_digest') then raise exception 'PR7 digest'; end if;

  -- A deletes it; everything goes.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.practice_delete();
  execute 'reset role';
  if exists (select 1 from public.organizations where id = p) or exists (select 1 from public.faults where org_id = p) then raise exception 'PR8 delete'; end if;
  raise notice 'practice: PASSED';
end $$;
