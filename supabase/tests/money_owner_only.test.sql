-- Money figures are Owner-only. Run rolled back.
do $$
declare o uuid := gen_random_uuid(); t uuid := gen_random_uuid(); v_org uuid; p uuid; w uuid; j jsonb; r record; denied boolean;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mo-owner@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mo-tech@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Пари Тест');
  insert into public.plants (org_id, code, name, dc_kwp) values (v_org, 'MO1', 'Пари', 500) returning id into p;
  w := public.create_work_order(p, null, 'Налог со загуба', null, 'corrective', null, null, null, null);
  -- Owner: money through the functions.
  j := public.org_money(v_org);
  if j ->> 'tariff' is null then raise exception 'M1 owner tariff %', j; end if;
  if (select count(*) from public.wo_money(v_org)) <> 1 or (select est_loss_mkd from public.wo_money(v_org, w)) is null then raise exception 'M1 owner wo_money'; end if;
  if (select mkd from public.loss_preview(p, null)) is null then raise exception 'M1 owner preview'; end if;
  -- Direct reads of money columns are refused even for the Owner; normal columns work.
  denied := false; begin perform est_loss_mkd from public.work_orders; exception when insufficient_privilege then denied := true; end;
  if not denied then raise exception 'M2 owner read est_loss_mkd directly'; end if;
  denied := false; begin perform tariff_mkd_mwh from public.org_settings; exception when insufficient_privilege then denied := true; end;
  if not denied then raise exception 'M2 tariff readable'; end if;
  if (select count(*) from (select id, number, title, est_loss_kwh, status from public.work_orders) x) <> 1 then raise exception 'M2 normal read'; end if;
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');
  -- Technician: no money anywhere, energy still visible.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  if public.org_money(v_org) is not null then raise exception 'M3 tech org_money'; end if;
  if exists (select 1 from public.wo_money(v_org)) then raise exception 'M3 tech wo_money'; end if;
  select * into r from public.loss_preview(p, null);
  if r.mkd is not null or r.kwh is null then raise exception 'M3 tech preview %', row_to_json(r); end if;
  denied := false; begin perform est_loss_mkd from public.work_orders; exception when insufficient_privilege then denied := true; end;
  if not denied then raise exception 'M3 tech read est_loss_mkd'; end if;
  if (select est_loss_kwh from public.work_orders where id = w) is null then raise exception 'M3 tech energy'; end if;
  execute 'reset role';
  raise notice 'money_owner_only tests passed';
end $$;
