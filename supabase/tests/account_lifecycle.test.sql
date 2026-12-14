-- Tests for the account_lifecycle migration. Run rolled back.
do $$
declare
  o uuid := gen_random_uuid(); o2 uuid := gen_random_uuid(); t uuid := gen_random_uuid(); s uuid := gen_random_uuid();
  v_org uuid; v_solo uuid; v_plant uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values
    (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'l-owner@test.example', now(), now(), now()),
    (o2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'l-owner2@test.example', now(), now(), now()),
    (t, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'l-tech@test.example', now(), now(), now()),
    (s, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'l-solo@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('Животен Циклус');
  insert into public.plants (org_id, code, name) values (v_org, 'LC01', 'Циклус') returning id into v_plant;
  perform public.create_invitation(v_org, 'link', 'technician', null, 7, null);
  execute 'reset role';
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, t, 'technician', 'active', 'link');
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_solo from public.create_organization('Сам');
  execute 'reset role';

  -- Technician cannot delete the company; wrong name refused.
  perform set_config('request.jwt.claims', json_build_object('sub', t, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.delete_organization(v_org, 'Животен Циклус'); raise exception 'L1 technician deleted'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform public.delete_organization(v_org, 'Животен'); raise exception 'L1 wrong name'; exception when check_violation then null; end;
  -- Last owner with a technician still in: account deletion refused; wrong email refused.
  begin perform public.delete_my_account('l-owner@test.example'); raise exception 'L2 last owner deleted'; exception when check_violation then if sqlerrm <> 'last_owner' then raise; end if; end;
  begin perform public.delete_my_account('someone@else'); raise exception 'L2 wrong email'; exception when check_violation then null; end;
  execute 'reset role';
  -- A second owner joins → the first owner can delete their account; the company stays, creator empty.
  insert into public.memberships (org_id, user_id, role, status, joined_via) values (v_org, o2, 'owner', 'active', 'link');
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.delete_my_account('L-OWNER@test.example ');
  execute 'reset role';
  if exists (select 1 from auth.users where id = o) then raise exception 'L3 user not deleted'; end if;
  if (select created_by from public.organizations where id = v_org) is not null then raise exception 'L3 creator kept'; end if;
  if not exists (select 1 from public.plants where id = v_plant) then raise exception 'L3 company data lost'; end if;
  -- Solo member: account deletion takes the company with it.
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.delete_my_account('l-solo@test.example');
  execute 'reset role';
  if exists (select 1 from public.organizations where id = v_solo) then raise exception 'L4 solo company kept'; end if;
  -- Remaining owner deletes the company with its exact name.
  perform set_config('request.jwt.claims', json_build_object('sub', o2, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.delete_organization(v_org, '  Животен Циклус ');
  execute 'reset role';
  if exists (select 1 from public.organizations where id = v_org) or exists (select 1 from public.plants where id = v_plant) then raise exception 'L5 company kept'; end if;
end;
$$;
