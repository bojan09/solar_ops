-- A work order only takes faults from its own plant. Run rolled back.
do $$
declare o uuid := gen_random_uuid(); v_org uuid; a uuid; b uuid; f uuid; ok boolean := false;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wo-plant@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Налог Тест');
  insert into public.plants (org_id, code, name) values (v_org, 'PA1', 'Плант А') returning id into a;
  insert into public.plants (org_id, code, name) values (v_org, 'PB2', 'Плант Б') returning id into b;
  f := public.report_fault(a, null, 'Дефект на А', null, 'major');
  begin perform public.create_work_order(b, null, 'Погрешна централа', null, 'corrective', null, null, null, array[f]); exception when check_violation then ok := true; end;
  if not ok then raise exception 'cross-plant fault was linked'; end if;
  perform public.create_work_order(a, null, 'Иста централа', null, 'corrective', null, null, null, array[f]);
  if (select status from public.faults where id = f) <> 'wo_created' then raise exception 'same-plant link failed'; end if;
  execute 'reset role';
  raise notice 'wo_fault_same_plant tests passed';
end $$;
