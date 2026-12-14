-- Tests for the error_log migration (rate limit, address trimming, no API reads or direct writes, signed-out ignored).
do $$
declare u uuid := gen_random_uuid(); i int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at) values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'err@test.example', now(), now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  perform public.log_client_error('boundary', 'Boom', 'https://x.test/join/SECRET123/x?token=abc#h', 'stack', 'ua', 'r1');
  for i in 1..40 loop perform public.log_client_error('error', 'spam ' || i); end loop;
  begin perform count(*) from public.app_errors; if (select count(*) from public.app_errors) > 0 then raise exception 'E1 readable'; end if; exception when insufficient_privilege then null; end;
  begin insert into public.app_errors (kind, message) values ('error', 'x'); raise exception 'E1 direct insert'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  if (select count(*) from public.app_errors where user_id = u) <> 30 then raise exception 'E2 rate limit'; end if;
  if (select url from public.app_errors where user_id = u and kind = 'boundary') <> 'https://x.test/join/…/x' then raise exception 'E3 url'; end if;
  perform set_config('request.jwt.claims', '', true);
  perform public.log_client_error('error', 'anon');
  if (select count(*) from public.app_errors where message = 'anon') <> 0 then raise exception 'E4 anon logged'; end if;
end;
$$;
