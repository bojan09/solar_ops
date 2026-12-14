-- Tests for the storage_gc migration (queue on delete, company cascade, cleaner API access and token). Run rolled back.
do $$
declare o uuid := gen_random_uuid(); v_org uuid; v_plant uuid; f1 uuid; f2 uuid; tok text; got text[];
begin
  delete from private.storage_purge;
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values (o, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gc-owner@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  select org_id into v_org from public.create_organization('GC Тест');
  insert into public.plants (org_id, code, name) values (v_org, 'GC01', 'GC') returning id into v_plant;
  f1 := public.report_fault(v_plant, null, 'Прв дефект');
  f2 := public.report_fault(v_plant, null, 'Втор дефект');
  insert into public.attachments (org_id, owner_kind, owner_id, path, mime, size_bytes) values
    (v_org, 'fault', f1, v_org || '/fault/' || f1 || '/a.jpg', 'image/jpeg', 10),
    (v_org, 'fault', f2, v_org || '/fault/' || f2 || '/b.jpg', 'image/jpeg', 10),
    (v_org, 'plant', v_plant, v_org || '/plant/' || v_plant || '/c.pdf', 'application/pdf', 10);
  -- G1: deleting a row queues its file.
  delete from public.attachments where path like '%/a.jpg';
  execute 'reset role';
  if (select count(*) from private.storage_purge) <> 1 then raise exception 'G1 queue %', (select count(*) from private.storage_purge); end if;
  -- G2: client roles cannot reach the queue or the cleaner API.
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  begin perform count(*) from private.storage_purge; raise exception 'G2 queue readable'; exception when insufficient_privilege then null; end;
  begin perform public.storage_gc_claim('x'); raise exception 'G2 claim callable'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  -- G3: deleting the company queues every remaining file (cascade).
  delete from public.organizations where id = v_org;
  if (select count(*) from private.storage_purge) <> 3 then raise exception 'G3 queue %', (select count(*) from private.storage_purge); end if;
  -- G4: wrong token refused; claim; one failure counted, the rest done.
  execute 'set local role service_role';
  begin perform public.storage_gc_claim('wrong'); raise exception 'G4 wrong token'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'storage_gc_token';
  execute 'set local role service_role';
  got := public.storage_gc_claim(tok, 10);
  if cardinality(got) <> 3 then raise exception 'G4 claim %', got; end if;
  perform public.storage_gc_done(tok, got[1:1], 'boom');
  perform public.storage_gc_done(tok, got[2:3]);
  execute 'reset role';
  if (select count(*) || '/' || max(attempts) from private.storage_purge) <> '1/1' then raise exception 'G4 done'; end if;
end;
$$;
