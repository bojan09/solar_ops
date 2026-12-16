-- Practice company: a private sandbox with demo data where a person does the Academy's hands-on exercises without
-- touching real data. One per person; only its creator is ever a member (no invitations); deleted on request or
-- after 30 days; no daily digest. Exercises are checked by the database against what the person did in it
-- (rows created after the sandbox was set up), so they cannot be ticked off by hand.

alter table public.organizations add column practice boolean not null default false;
comment on column public.organizations.practice is 'A personal practice company (Academy exercises); demo data, single member, removed after 30 days.';
create index organizations_practice_idx on public.organizations (created_at) where practice;

-- No invitations into a practice company.
create or replace function private.no_practice_invites()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.organizations where id = new.org_id and practice) then
    raise exception 'practice' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger invitations_no_practice before insert on public.invitations for each row execute function private.no_practice_invites();

-- Set up (or return) the person's practice company with a plant, its structure, two faults and a work order.
create or replace function private.practice_start(p_lang text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_org uuid; v_plant uuid; v_inv1 uuid; v_inv2 uuid; v_str uuid; en boolean := p_lang = 'en';
begin
  if v_uid is null then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  select id into v_org from public.organizations where created_by = v_uid and practice;
  if v_org is not null then return v_org; end if;

  insert into public.organizations (name, created_by, practice)
    values (case when en then 'Practice company' else 'Вежбална компанија' end, v_uid, true) returning id into v_org;
  insert into public.plants (org_id, code, name, status, city, lat, lng, mounting, dc_kwp, ac_kw, commissioned_on, created_by)
    values (v_org, 'PR-01', case when en then 'Practice East' else 'Вежба Исток' end, 'operational', case when en then 'Shtip' else 'Штип' end,
            41.745800, 22.195800, 'ground', 86.40, 80.00, date '2024-05-01', v_uid)
    returning id into v_plant;
  perform public.generate_structure(v_plant, 0, 2, 2, 2, 18, 43.20, null);
  select id into v_inv1 from public.positions where plant_id = v_plant and code = 'PR-01-INV01';
  select id into v_inv2 from public.positions where plant_id = v_plant and code = 'PR-01-INV02';
  select id into v_str from public.positions where plant_id = v_plant and code = 'PR-01-INV01-S03';

  perform private.report_fault(v_plant, v_inv2,
    case when en then 'Inverter INV02 shows no production' else 'Инверторот INV02 не покажува производство' end,
    case when en then 'Display off since this morning; breaker looks on.' else 'Екранот е изгаснат од утрово; прекинувачот изгледа вклучен.' end, 'critical');
  perform private.report_fault(v_plant, v_str,
    case when en then 'Cracked module on string S03' else 'Напукнат модул на стринг S03' end,
    case when en then 'Seen during the walk-round; glass cracked in one corner.' else 'Забележано при обиколка; стаклото е напукнато во еден агол.' end, 'major');
  perform private.create_work_order(v_plant, v_inv1,
    case when en then 'Clean the modules of INV01' else 'Чистење на модулите на INV01' end,
    case when en then 'Wash the modules of both MPPTs with clean water; no brushes on the coating.' else 'Измијте ги модулите на двата MPPT со чиста вода; без четки по премазот.' end,
    'preventive', 'medium', v_uid, current_date + 3, null);
  return v_org;
end;
$$;

-- Remove the person's practice company (to start over or when done).
create or replace function private.practice_delete()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  delete from public.organizations where created_by = (select auth.uid()) and practice;
end;
$$;

-- Which exercises the person has done in their practice company (only what happened after it was set up counts).
create or replace function private.practice_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); o public.organizations;
begin
  if v_uid is null then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  select * into o from public.organizations where created_by = v_uid and practice;
  if o.id is null then return null; end if;
  return jsonb_build_object('org', o.id, 'created_at', o.created_at, 'done', jsonb_build_object(
    'report', exists (select 1 from public.faults f where f.org_id = o.id and f.reported_at > o.created_at and f.reported_by = v_uid),
    'wo_from_fault', exists (select 1 from public.work_orders w join public.faults f on f.work_order_id = w.id
                             where w.org_id = o.id and w.created_at > o.created_at),
    'start', exists (select 1 from public.wo_events e where e.org_id = o.id and e.at > o.created_at and e.kind = 'status' and e.to_status = 'in_progress' and e.actor_id = v_uid),
    'complete', exists (select 1 from public.wo_events e where e.org_id = o.id and e.at > o.created_at and e.kind = 'status' and e.to_status = 'completed' and e.actor_id = v_uid),
    'close', exists (select 1 from public.wo_events e where e.org_id = o.id and e.at > o.created_at and e.kind = 'status' and e.to_status = 'closed' and e.actor_id = v_uid),
    'plant', exists (select 1 from public.plants p where p.org_id = o.id and p.created_at > o.created_at)
  ));
end;
$$;

-- Practice companies get no daily digest.
create or replace function private.daily_digest()
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0; v_today date := (now() at time zone 'Europe/Skopje')::date;
begin
  for r in
    select m.user_id, m.org_id,
      (select count(*) from public.work_orders w where w.org_id = m.org_id and w.due_date < v_today and w.status in ('open', 'assigned', 'accepted', 'in_progress', 'paused')) as overdue,
      (select count(*) from public.deadlines d where d.org_id = m.org_id and d.done_at is null and d.due_date <= v_today + 7) as deadlines
    from public.memberships m join public.organizations g on g.id = m.org_id and not g.practice
    where m.role = 'owner' and m.status = 'active'
  loop
    continue when r.overdue + r.deadlines = 0;
    continue when exists (select 1 from public.notifications where user_id = r.user_id and org_id = r.org_id and kind = 'daily_digest'
                          and (created_at at time zone 'Europe/Skopje')::date = v_today);
    perform private.notify(r.user_id, r.org_id, 'daily_digest', '/app/' || r.org_id, jsonb_build_object('overdue', r.overdue, 'deadlines', r.deadlines));
    n := n + 1;
  end loop;
  return n;
end;
$$;

select cron.schedule('practice-purge', '47 3 * * *', $job$ delete from public.organizations where practice and created_at < now() - interval '30 days' $job$);

revoke execute on all functions in schema private from public, anon;
grant execute on function private.practice_start(text), private.practice_delete(), private.practice_status() to authenticated;

create or replace function public.practice_start(p_lang text default 'mk')
returns uuid language sql security invoker set search_path = '' as $$ select private.practice_start(p_lang) $$;
create or replace function public.practice_delete()
returns void language sql security invoker set search_path = '' as $$ select private.practice_delete() $$;
create or replace function public.practice_status()
returns jsonb language sql security invoker set search_path = '' as $$ select private.practice_status() $$;
revoke execute on function public.practice_start(text), public.practice_delete(), public.practice_status() from public, anon;
grant execute on function public.practice_start(text), public.practice_delete(), public.practice_status() to authenticated;
