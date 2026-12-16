-- Academy rules. Run rolled back.
do $$
declare o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); v uuid := gen_random_uuid(); v_org uuid; r jsonb; ok boolean; cert uuid; n int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ac-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ac-tech@test.example', now(), now(), now()),
    (v, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ac-view@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Академија Тест');
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link'), (v_org, v, 'viewer', 'active', 'link');

  -- Technician: answers are not readable; module 2 locked; test locked until lessons read.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  ok := false; begin perform correct from public.academy_questions; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'AC1 answers readable'; end if;
  if (select count(*) from public.academy_questions where module_id = 'tech-1-basics') <> 4 then raise exception 'AC1 questions'; end if;
  ok := false; begin perform public.academy_mark_read(v_org, 'tech-2-work.faults'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'AC2 locked module readable'; end if;
  ok := false; begin perform public.academy_submit_quiz(v_org, 'tech-1-basics', array[1,0,2,1]); exception when check_violation then ok := true; end;
  if not ok then raise exception 'AC3 quiz before lessons'; end if;
  ok := false; begin perform public.academy_mark_read(v_org, 'owner-1-setup.team'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'AC4 other role path'; end if;
  perform public.academy_mark_read(v_org, 'tech-1-basics.getting-started');
  perform public.academy_mark_read(v_org, 'tech-1-basics.overview');
  perform public.academy_mark_read(v_org, 'tech-1-basics.notifications');
  perform public.academy_mark_read(v_org, 'tech-1-basics.notifications');  -- idempotent
  -- Wrong answers fail, right answers pass; feedback never reveals the right option.
  r := public.academy_submit_quiz(v_org, 'tech-1-basics', array[0,0,0,0]);
  if (r ->> 'passed')::boolean or (r ->> 'score')::int <> 1 or r ? 'correct' then raise exception 'AC5 wrong %', r; end if;
  r := public.academy_submit_quiz(v_org, 'tech-1-basics', array[1,0,2,1]);
  if not (r ->> 'passed')::boolean or (r ->> 'score')::int <> 4 then raise exception 'AC5 right %', r; end if;
  -- Module 2 now open; certificate refused while the path is incomplete.
  perform public.academy_mark_read(v_org, 'tech-2-work.my-work-orders');
  ok := false; begin perform public.academy_issue_certificate(v_org, 'technician'); exception when check_violation then ok := true; end;
  if not ok then raise exception 'AC6 early certificate'; end if;
  perform public.academy_mark_read(v_org, 'tech-2-work.faults');
  perform public.academy_submit_quiz(v_org, 'tech-2-work', array[0,2,1,0]);
  perform public.academy_mark_read(v_org, 'tech-3-field.field-mode');
  perform public.academy_mark_read(v_org, 'tech-3-field.equipment-qr');
  perform public.academy_submit_quiz(v_org, 'tech-3-field', array[1,2,0,1]);
  cert := public.academy_issue_certificate(v_org, 'technician');
  if cert is null or public.academy_issue_certificate(v_org, 'technician') <> cert then raise exception 'AC7 certificate'; end if;
  if (select number from public.academy_certificates where id = cert) !~ '^SO-\d{4}-\d{6}$' then raise exception 'AC7 number'; end if;
  -- Technician cannot assign; cannot write progress directly.
  ok := false; begin perform public.academy_assign(v_org, v, 'technician', null); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'AC8 tech assigns'; end if;
  ok := false; begin insert into public.academy_progress (org_id, user_id, lesson_id) values (v_org, t, 'tech-1-basics.overview'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'AC8 direct write'; end if;
  execute 'reset role';

  -- Viewer sees only own rows; Owner sees the technician's progress and assigns a path (notified).
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if exists (select 1 from public.academy_progress) or exists (select 1 from public.academy_certificates) then raise exception 'AC9 viewer sees others'; end if;
  ok := false; begin perform public.academy_mark_read(v_org, 'tech-1-basics.overview'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'AC9 viewer on tech path before assignment'; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if (select count(*) from public.academy_progress where user_id = t) <> 7 then raise exception 'AC10 owner view'; end if;
  perform public.academy_assign(v_org, v, 'technician', current_date + 14);
  execute 'reset role';
  if not exists (select 1 from public.notifications where user_id = v and kind = 'academy_assigned' and title = 'Нова обука: Техничар на терен') then raise exception 'AC11 notify'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.academy_mark_read(v_org, 'tech-1-basics.overview');   -- assigned path is now allowed
  execute 'reset role';
  raise notice 'academy tests passed';
end $$;
