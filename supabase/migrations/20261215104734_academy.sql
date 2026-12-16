-- Academy: one learning path per role (Owner, Technician, Viewer), built from the help articles, with a short test
-- per module and a certificate per completed path.
--  * Structure and questions are global content (same for every company), readable by signed-in users; the correct
--    answers are NOT readable (column grants): tests are graded here, so a pass or a certificate cannot be faked by
--    calling the API directly.
--  * Progress is per company and person. Reading a lesson is self-declared (it measures that the lesson was read);
--    a module is complete when all its lessons are read and its test passed; modules open in order.
--  * Owners see their company's progress, assign paths (with an optional due date; the person is notified) and see
--    certificates. Everyone may take their role's path and paths assigned to them; Owners may take any path.

create table public.academy_paths (
  id text primary key, role text not null check (role in ('owner', 'technician', 'viewer')), sort integer not null,
  title_mk text not null, title_en text not null, summary_mk text not null, summary_en text not null
);
create table public.academy_modules (
  id text primary key, path_id text not null references public.academy_paths (id) on delete cascade, sort integer not null,
  title_mk text not null, title_en text not null, pass_pct integer not null default 75 check (pass_pct between 1 and 100)
);
create index academy_modules_path_idx on public.academy_modules (path_id);
create table public.academy_lessons (
  id text primary key, module_id text not null references public.academy_modules (id) on delete cascade, sort integer not null,
  help_slug text not null, minutes integer not null default 4 check (minutes between 1 and 60)
);
create index academy_lessons_module_idx on public.academy_lessons (module_id);
create table public.academy_questions (
  id integer generated always as identity primary key, module_id text not null references public.academy_modules (id) on delete cascade,
  sort integer not null, q_mk text not null, q_en text not null, options_mk text[] not null, options_en text[] not null,
  correct integer not null, check (correct >= 0 and correct < cardinality(options_mk) and cardinality(options_mk) = cardinality(options_en))
);
create index academy_questions_module_idx on public.academy_questions (module_id);

create table public.academy_progress (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id text not null references public.academy_lessons (id) on delete cascade,
  done_at timestamptz not null default now(),
  primary key (org_id, user_id, lesson_id)
);
create index academy_progress_user_idx on public.academy_progress (user_id);
create index academy_progress_lesson_idx on public.academy_progress (lesson_id);
create table public.academy_attempts (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  module_id text not null references public.academy_modules (id) on delete cascade,
  score integer not null, total integer not null, passed boolean not null, at timestamptz not null default now()
);
create index academy_attempts_lookup_idx on public.academy_attempts (org_id, user_id, module_id);
create index academy_attempts_user_idx on public.academy_attempts (user_id);
create index academy_attempts_module_idx on public.academy_attempts (module_id);
create table public.academy_assignments (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  path_id text not null references public.academy_paths (id) on delete cascade,
  due_date date, assigned_by uuid references auth.users (id) on delete set null, created_at timestamptz not null default now(),
  primary key (org_id, user_id, path_id)
);
create index academy_assignments_user_idx on public.academy_assignments (user_id);
create index academy_assignments_path_idx on public.academy_assignments (path_id);
create index academy_assignments_by_idx on public.academy_assignments (assigned_by);
create sequence private.academy_certificate_seq;
create table public.academy_certificates (
  id uuid primary key default gen_random_uuid(), number text not null unique,
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  path_id text not null references public.academy_paths (id) on delete cascade,
  issued_at timestamptz not null default now(),
  unique (org_id, user_id, path_id)
);
create index academy_certificates_user_idx on public.academy_certificates (user_id);
create index academy_certificates_path_idx on public.academy_certificates (path_id);

alter table public.academy_paths enable row level security;
alter table public.academy_modules enable row level security;
alter table public.academy_lessons enable row level security;
alter table public.academy_questions enable row level security;
alter table public.academy_progress enable row level security;
alter table public.academy_attempts enable row level security;
alter table public.academy_assignments enable row level security;
alter table public.academy_certificates enable row level security;

create policy academy_paths_read on public.academy_paths for select to authenticated using (true);
create policy academy_modules_read on public.academy_modules for select to authenticated using (true);
create policy academy_lessons_read on public.academy_lessons for select to authenticated using (true);
create policy academy_questions_read on public.academy_questions for select to authenticated using (true);
create policy academy_progress_read on public.academy_progress for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_member(org_id, array['owner'])));
create policy academy_attempts_read on public.academy_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_member(org_id, array['owner'])));
create policy academy_assignments_read on public.academy_assignments for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_member(org_id, array['owner'])));
create policy academy_certificates_read on public.academy_certificates for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_member(org_id, array['owner'])));

revoke all on public.academy_paths, public.academy_modules, public.academy_lessons, public.academy_questions,
  public.academy_progress, public.academy_attempts, public.academy_assignments, public.academy_certificates from anon, authenticated;
grant select on public.academy_paths, public.academy_modules, public.academy_lessons,
  public.academy_progress, public.academy_attempts, public.academy_assignments, public.academy_certificates to authenticated;
grant select (id, module_id, sort, q_mk, q_en, options_mk, options_en) on public.academy_questions to authenticated;

-- Rules ------------------------------------------------------------------------------------------------------------
-- May this person take this path in this company? Their role's path, an assigned path, or any path for an Owner.
create or replace function private.academy_can(p_org uuid, p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m join public.academy_paths p on p.id = p_path
                  where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active'
                    and (m.role = 'owner' or m.role = p.role
                         or exists (select 1 from public.academy_assignments a where a.org_id = p_org and a.user_id = m.user_id and a.path_id = p_path)));
$$;

create or replace function private.academy_module_done(p_org uuid, p_user uuid, p_module text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.academy_lessons l where l.module_id = p_module
                      and not exists (select 1 from public.academy_progress p where p.org_id = p_org and p.user_id = p_user and p.lesson_id = l.id))
     and exists (select 1 from public.academy_attempts a where a.org_id = p_org and a.user_id = p_user and a.module_id = p_module and a.passed);
$$;

-- Open when every earlier module of the same path is done.
create or replace function private.academy_module_open(p_org uuid, p_user uuid, p_module text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.academy_modules me join public.academy_modules prev on prev.path_id = me.path_id and prev.sort < me.sort
                      where me.id = p_module and not private.academy_module_done(p_org, p_user, prev.id));
$$;

create or replace function private.academy_mark_read(p_org uuid, p_lesson text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_module text; v_path text;
begin
  perform private.require_member(p_org, null);
  select l.module_id, m.path_id into v_module, v_path from public.academy_lessons l join public.academy_modules m on m.id = l.module_id where l.id = p_lesson;
  if v_module is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if not private.academy_can(p_org, v_path) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  if not private.academy_module_open(p_org, (select auth.uid()), v_module) then raise exception 'locked' using errcode = 'check_violation'; end if;
  insert into public.academy_progress (org_id, user_id, lesson_id) values (p_org, (select auth.uid()), p_lesson) on conflict do nothing;
end;
$$;

-- Grades a test. p_answers[i] is the chosen option (0-based) for the module's i-th question (by sort). Returns the
-- score and which answers were right (never the correct options). At most 10 attempts per module per hour.
create or replace function private.academy_submit_quiz(p_org uuid, p_module text, p_answers integer[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_path text; v_pass integer; v_uid uuid := (select auth.uid()); v_right boolean[] := '{}'; v_score integer := 0; v_total integer := 0; q record; v_passed boolean;
begin
  perform private.require_member(p_org, null);
  select path_id, pass_pct into v_path, v_pass from public.academy_modules where id = p_module;
  if v_path is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if not private.academy_can(p_org, v_path) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  if not private.academy_module_open(p_org, v_uid, p_module) then raise exception 'locked' using errcode = 'check_violation'; end if;
  if exists (select 1 from public.academy_lessons l where l.module_id = p_module
              and not exists (select 1 from public.academy_progress p where p.org_id = p_org and p.user_id = v_uid and p.lesson_id = l.id)) then
    raise exception 'lessons_first' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.academy_attempts a where a.org_id = p_org and a.user_id = v_uid and a.module_id = p_module and a.at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many' using errcode = 'check_violation';
  end if;
  for q in select correct from public.academy_questions where module_id = p_module order by sort loop
    v_total := v_total + 1;
    v_right := v_right || (coalesce(p_answers[v_total], -1) = q.correct);
    if coalesce(p_answers[v_total], -1) = q.correct then v_score := v_score + 1; end if;
  end loop;
  if v_total = 0 then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  v_passed := v_score * 100 >= v_pass * v_total;
  insert into public.academy_attempts (org_id, user_id, module_id, score, total, passed) values (p_org, v_uid, p_module, v_score, v_total, v_passed);
  return jsonb_build_object('score', v_score, 'total', v_total, 'passed', v_passed, 'right', to_jsonb(v_right));
end;
$$;

-- Issues the certificate for a completed path (or returns the existing one).
create or replace function private.academy_issue_certificate(p_org uuid, p_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid;
begin
  perform private.require_member(p_org, null);
  if not private.academy_can(p_org, p_path) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  select id into v_id from public.academy_certificates where org_id = p_org and user_id = v_uid and path_id = p_path;
  if v_id is not null then return v_id; end if;
  if not exists (select 1 from public.academy_modules where path_id = p_path)
     or exists (select 1 from public.academy_modules m where m.path_id = p_path and not private.academy_module_done(p_org, v_uid, m.id)) then
    raise exception 'not_complete' using errcode = 'check_violation';
  end if;
  insert into public.academy_certificates (number, org_id, user_id, path_id)
  values ('SO-' || to_char(now() at time zone 'Europe/Skopje', 'YYYY') || '-' || lpad(nextval('private.academy_certificate_seq')::text, 6, '0'), p_org, v_uid, p_path)
  returning id into v_id;
  return v_id;
end;
$$;

-- Owner: assign a path to an active member (notified), or take it back.
create or replace function private.academy_assign(p_org uuid, p_user uuid, p_path text, p_due date default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_title text;
begin
  perform private.require_member(p_org, array['owner']);
  if not exists (select 1 from public.memberships where org_id = p_org and user_id = p_user and status = 'active') then
    raise exception 'member' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.academy_paths where id = p_path) then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  insert into public.academy_assignments (org_id, user_id, path_id, due_date, assigned_by) values (p_org, p_user, p_path, p_due, (select auth.uid()))
  on conflict (org_id, user_id, path_id) do update set due_date = excluded.due_date, assigned_by = excluded.assigned_by;
  perform private.notify(p_user, p_org, 'academy_assigned', '/app/' || p_org || '/academy/' || p_path,
    jsonb_build_object('path_mk', (select title_mk from public.academy_paths where id = p_path),
                       'path_en', (select title_en from public.academy_paths where id = p_path), 'due', p_due));
end;
$$;

create or replace function private.academy_unassign(p_org uuid, p_user uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_org, array['owner']);
  delete from public.academy_assignments where org_id = p_org and user_id = p_user and path_id = p_path;
end;
$$;

-- Notifications: one more kind, with its text.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('wo_assigned', 'wo_completed', 'fault_critical', 'daily_digest', 'academy_assigned'));

create or replace function private.notif_text(p_kind text, p_lang text, p jsonb, out title text, out body text)
language plpgsql immutable set search_path = '' as $$
begin
  if p_kind = 'wo_assigned' then
    title := case when p_lang = 'en' then 'New work order: ' else 'Нов налог: ' end || (p ->> 'number');
    body := concat_ws(' · ', p ->> 'title', p ->> 'plant', case when p ->> 'due' is not null then (case when p_lang = 'en' then 'due ' else 'рок ' end) || to_char((p ->> 'due')::date, 'DD.MM.YYYY') end);
  elsif p_kind = 'wo_completed' then
    title := case when p_lang = 'en' then 'Work order ' || (p ->> 'number') || ' completed' else 'Налогот ' || (p ->> 'number') || ' е завршен' end;
    body := (p ->> 'title') || case when p_lang = 'en' then ' – check and close.' else ' – проверете и затворете.' end;
  elsif p_kind = 'fault_critical' then
    title := case when p_lang = 'en' then 'Critical fault: ' else 'Критичен дефект: ' end || (p ->> 'number');
    body := concat_ws(' · ', p ->> 'title', p ->> 'plant');
  elsif p_kind = 'academy_assigned' then
    title := case when p_lang = 'en' then 'New training: ' || (p ->> 'path_en') else 'Нова обука: ' || (p ->> 'path_mk') end;
    body := case when p ->> 'due' is not null then (case when p_lang = 'en' then 'Finish by ' else 'Завршете до ' end) || to_char((p ->> 'due')::date, 'DD.MM.YYYY')
                 else case when p_lang = 'en' then 'Open the Academy to start.' else 'Отворете ја Академијата за да почнете.' end end;
  else
    title := case when p_lang = 'en' then 'Daily summary' else 'Дневен преглед' end;
    body := case when p_lang = 'en'
      then (p ->> 'overdue') || ' overdue work orders · ' || (p ->> 'deadlines') || ' deadlines within 7 days'
      else (p ->> 'overdue') || ' задоцнети налози · ' || (p ->> 'deadlines') || ' рокови во 7 дена' end;
  end if;
end;
$$;

-- Public wrappers.
create or replace function public.academy_mark_read(p_org uuid, p_lesson text)
returns void language sql security invoker set search_path = '' as $$ select private.academy_mark_read(p_org, p_lesson); $$;
create or replace function public.academy_submit_quiz(p_org uuid, p_module text, p_answers integer[])
returns jsonb language sql security invoker set search_path = '' as $$ select private.academy_submit_quiz(p_org, p_module, p_answers); $$;
create or replace function public.academy_issue_certificate(p_org uuid, p_path text)
returns uuid language sql security invoker set search_path = '' as $$ select private.academy_issue_certificate(p_org, p_path); $$;
create or replace function public.academy_assign(p_org uuid, p_user uuid, p_path text, p_due date default null)
returns void language sql security invoker set search_path = '' as $$ select private.academy_assign(p_org, p_user, p_path, p_due); $$;
create or replace function public.academy_unassign(p_org uuid, p_user uuid, p_path text)
returns void language sql security invoker set search_path = '' as $$ select private.academy_unassign(p_org, p_user, p_path); $$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.academy_mark_read(uuid, text), private.academy_submit_quiz(uuid, text, integer[]),
  private.academy_issue_certificate(uuid, text), private.academy_assign(uuid, uuid, text, date), private.academy_unassign(uuid, uuid, text) to authenticated;
revoke execute on function public.academy_mark_read(uuid, text), public.academy_submit_quiz(uuid, text, integer[]),
  public.academy_issue_certificate(uuid, text), public.academy_assign(uuid, uuid, text, date), public.academy_unassign(uuid, uuid, text) from public, anon;
grant execute on function public.academy_mark_read(uuid, text), public.academy_submit_quiz(uuid, text, integer[]),
  public.academy_issue_certificate(uuid, text), public.academy_assign(uuid, uuid, text, date), public.academy_unassign(uuid, uuid, text) to authenticated;

-- Activity (the "new changes" button) for assignments and certificates.
create trigger academy_assignments_activity after insert or update or delete on public.academy_assignments for each row execute function private.touch_org_activity();
create trigger academy_certificates_activity after insert or update or delete on public.academy_certificates for each row execute function private.touch_org_activity();

-- Content ----------------------------------------------------------------------------------------------------------
insert into public.academy_paths (id, role, sort, title_mk, title_en, summary_mk, summary_en) values
 ('owner', 'owner', 1, 'Сопственик', 'Owner', 'Поставување на компанијата, секојдневно водење, енергија, рокови и податоци.', 'Setting up the company, daily running, energy, deadlines and data.'),
 ('technician', 'technician', 2, 'Техничар на терен', 'Field technician', 'Од првата најава до самостојна работа на налози и дефекти, и без интернет.', 'From the first sign-in to working on work orders and faults on your own, even offline.'),
 ('viewer', 'viewer', 3, 'Набљудувач', 'Viewer', 'Следење на централите, производството, алармите и роковите.', 'Following the plants, production, alarms and deadlines.');

insert into public.academy_modules (id, path_id, sort, title_mk, title_en) values
 ('owner-1-setup', 'owner', 1, 'Поставување', 'Setting up'),
 ('owner-2-daily', 'owner', 2, 'Секојдневно водење', 'Daily running'),
 ('owner-3-energy', 'owner', 3, 'Енергија, рокови и поставки', 'Energy, deadlines and settings'),
 ('owner-4-data', 'owner', 4, 'Податоци, известувања и контакти', 'Data, notifications and contacts'),
 ('tech-1-basics', 'technician', 1, 'Основи', 'Basics'),
 ('tech-2-work', 'technician', 2, 'Налози и дефекти', 'Work orders and faults'),
 ('tech-3-field', 'technician', 3, 'На терен', 'In the field'),
 ('viewer-1-basics', 'viewer', 1, 'Основи', 'Basics'),
 ('viewer-2-follow', 'viewer', 2, 'Следење', 'Following up');

insert into public.academy_lessons (id, module_id, sort, help_slug, minutes) values
 ('owner-1-setup.getting-started', 'owner-1-setup', 1, 'getting-started', 3),
 ('owner-1-setup.plants', 'owner-1-setup', 2, 'plants', 4),
 ('owner-1-setup.structure', 'owner-1-setup', 3, 'structure', 5),
 ('owner-1-setup.team', 'owner-1-setup', 4, 'team', 3),
 ('owner-2-daily.overview', 'owner-2-daily', 1, 'overview', 3),
 ('owner-2-daily.faults', 'owner-2-daily', 2, 'faults', 4),
 ('owner-2-daily.work-orders', 'owner-2-daily', 3, 'work-orders', 5),
 ('owner-2-daily.alarms', 'owner-2-daily', 4, 'alarms', 4),
 ('owner-3-energy.production', 'owner-3-energy', 1, 'production', 5),
 ('owner-3-energy.deadlines', 'owner-3-energy', 2, 'deadlines', 3),
 ('owner-3-energy.settings', 'owner-3-energy', 3, 'settings', 3),
 ('owner-4-data.data-account', 'owner-4-data', 1, 'data-account', 3),
 ('owner-4-data.notifications', 'owner-4-data', 2, 'notifications', 3),
 ('owner-4-data.contacts', 'owner-4-data', 3, 'contacts', 2),
 ('tech-1-basics.getting-started', 'tech-1-basics', 1, 'getting-started', 3),
 ('tech-1-basics.overview', 'tech-1-basics', 2, 'overview', 3),
 ('tech-1-basics.notifications', 'tech-1-basics', 3, 'notifications', 3),
 ('tech-2-work.my-work-orders', 'tech-2-work', 1, 'my-work-orders', 4),
 ('tech-2-work.faults', 'tech-2-work', 2, 'faults', 4),
 ('tech-3-field.field-mode', 'tech-3-field', 1, 'field-mode', 5),
 ('tech-3-field.equipment-qr', 'tech-3-field', 2, 'equipment-qr', 3),
 ('viewer-1-basics.getting-started', 'viewer-1-basics', 1, 'getting-started', 3),
 ('viewer-1-basics.overview', 'viewer-1-basics', 2, 'overview', 3),
 ('viewer-1-basics.notifications', 'viewer-1-basics', 3, 'notifications', 3),
 ('viewer-2-follow.production', 'viewer-2-follow', 1, 'production', 5),
 ('viewer-2-follow.alarms', 'viewer-2-follow', 2, 'alarms', 4),
 ('viewer-2-follow.deadlines', 'viewer-2-follow', 3, 'deadlines', 3),
 ('viewer-2-follow.plants', 'viewer-2-follow', 4, 'plants', 4);

insert into public.academy_questions (module_id, sort, q_mk, q_en, options_mk, options_en, correct) values
 ('tech-1-basics', 1, 'Што може техничарот во SolarOps?', 'What can a technician do in SolarOps?',
   array['Да ја менува цената на енергијата', 'Да ги работи доделените налози и да пријавува дефекти', 'Да одобрува нови членови'],
   array['Change the energy price', 'Work on assigned work orders and report faults', 'Approve new members'], 1),
 ('tech-1-basics', 2, 'Каде ги гледате налозите доделени вам кога ќе ја отворите апликацијата?', 'Where do you see the work orders assigned to you when you open the app?',
   array['Во „Моја работа“ на прегледот', 'Во Поставки', 'Само на е-пошта'], array['Under "My work" on the overview', 'In Settings', 'Only by email'], 0),
 ('tech-1-basics', 3, 'Што отвора копчето „?“ горе во апликацијата?', 'What does the "?" button at the top of the app open?',
   array['Нов дефект', 'Листата известувања', 'Помош за страницата на која сте'], array['A new fault', 'The notification list', 'Help for the page you are on'], 2),
 ('tech-1-basics', 4, 'Кога добивате известување за нов налог?', 'When do you get a notification about a new work order?',
   array['Кога некој ќе се најави', 'Кога налог ќе ви биде доделен', 'Кога самите ќе создадете налог'], array['When someone signs in', 'When a work order is assigned to you', 'When you create a work order yourself'], 1),

 ('tech-2-work', 1, 'Кој е редоследот при работа на налог?', 'What is the order of steps on a work order?',
   array['Прифати → Започни → Заврши', 'Заврши → Прифати → Започни', 'Започни → Затвори → Прифати'], array['Accept → Start → Complete', 'Complete → Accept → Start', 'Start → Close → Accept'], 0),
 ('tech-2-work', 2, 'Што мора да напишете кога завршувате налог?', 'What must you write when you complete a work order?',
   array['Само бројот на налогот', 'Ништо, доволно е копчето', 'Опис од најмалку 10 зборови за сработеното'], array['Only the work order number', 'Nothing, the button is enough', 'A description of at least 10 words of the work done'], 2),
 ('tech-2-work', 3, 'Која тежина значи дека позицијата не произведува?', 'Which severity means the position is not producing?',
   array['Мал', 'Критичен', 'Значаен'], array['Minor', 'Critical', 'Major'], 1),
 ('tech-2-work', 4, 'Кој го затвора налогот откако ќе го завршите?', 'Who closes the work order after you complete it?',
   array['Сопственикот, по проверка', 'Се затвора сам веднаш', 'Набљудувачот'], array['The owner, after checking it', 'It closes itself right away', 'The viewer'], 0),

 ('tech-3-field', 1, 'Што се случува со промените направени без интернет?', 'What happens to changes made without internet?',
   array['Се губат', 'Чекаат на телефонот и се испраќаат кога ќе има сигнал', 'Се праќаат по SMS'], array['They are lost', 'They wait on the phone and are sent when there is signal', 'They are sent by SMS'], 1),
 ('tech-3-field', 2, 'Што значи „за проверка“ во Терен?', 'What does "to check" mean in Field?',
   array['Налогот е завршен', 'Фотографијата е преголема', 'Сопственикот во меѓувреме го променил налогот, па вашата промена не е применета'], array['The work order is completed', 'The photo is too large', 'The owner changed the work order in the meantime, so your change was not applied'], 2),
 ('tech-3-field', 3, 'Што отвора скенирањето на QR кодот на уредот?', 'What does scanning a device''s QR code open?',
   array['Уредот со историјата и копче за пријава на дефект', 'Само сликата на налепницата', 'Поставките'], array['The device with its history and a button to report a fault', 'Only the label image', 'Settings'], 0),
 ('tech-3-field', 4, 'Што е добро да направите пред да тргнете на централа?', 'What is good to do before you leave for a plant?',
   array['Да се одјавите', 'Да го отворите Терен еднаш додека имате интернет', 'Да ги избришете старите налози'], array['Sign out', 'Open Field once while you are online', 'Delete old work orders'], 1),

 ('viewer-1-basics', 1, 'Што може набљудувачот?', 'What can a viewer do?',
   array['Да создава налози', 'Да кани членови', 'Да гледа сè без денари, но да не менува ништо'], array['Create work orders', 'Invite members', 'See everything except money, but change nothing'], 2),
 ('viewer-1-basics', 2, 'Што покажува „Треба внимание“ кога нема ништо итно?', 'What does "Needs attention" show when nothing is urgent?',
   array['Пишува „Сè е во ред“', 'Празна страница', 'Листа на сите налози'], array['It says "All clear"', 'An empty page', 'A list of all work orders'], 0),
 ('viewer-1-basics', 3, 'Што покажува лентата кај секоја централа на прегледот?', 'What does the bar next to each plant on the overview show?',
   array['Бројот на техничари', 'Процент од очекуваното производство овој месец', 'Цената на енергијата'], array['The number of technicians', 'Percent of expected production this month', 'The energy price'], 1),
 ('viewer-1-basics', 4, 'Колку долго се чуваат известувањата?', 'How long are notifications kept?',
   array['7 дена', 'Засекогаш', '90 дена'], array['7 days', 'Forever', '90 days'], 2),

 ('viewer-2-follow', 1, 'Како се пресметува очекуваното производство?', 'How is expected production worked out?',
   array['kWp на централата × месечниот принос од Поставки', 'Просек од минатата година', 'Го внесува рачно техничарот'], array['The plant''s kWp × the monthly yield from Settings', 'The average of last year', 'A technician enters it by hand'], 0),
 ('viewer-2-follow', 2, 'Што значи процент под 75% кај производството?', 'What does a production percent below 75% mean?',
   array['Одлично производство', 'Многу под очекуваното (црвено)', 'Нема податоци'], array['Excellent production', 'Far below expected (red)', 'No data'], 1),
 ('viewer-2-follow', 3, 'Кои аларми сами стануваат дефекти?', 'Which alarms become faults on their own?',
   array['Сите аларми', 'Ниеден', 'Тие со тежина избрана во Поставки, на познат уред'], array['All alarms', 'None', 'Those with a severity chosen in Settings, on a known device'], 2),
 ('viewer-2-follow', 4, 'Каде се прикажуваат поминатите рокови?', 'Where are missed deadlines shown?',
   array['Во „Треба внимание“ на прегледот', 'Само на е-пошта', 'Никаде'], array['Under "Needs attention" on the overview', 'Only by email', 'Nowhere'], 0),

 ('owner-1-setup', 1, 'Што се случува кога некој ќе се приклучи со QR код?', 'What happens when someone joins with a QR code?',
   array['Веднаш станува сопственик', 'Чека ваше одобрување', 'Добива пристап само до една централа'], array['They become an owner right away', 'They wait for your approval', 'They get access to one plant only'], 1),
 ('owner-1-setup', 2, 'Која покана не бара одобрување?', 'Which invitation needs no approval?',
   array['QR кодот', 'Линкот за придружување', 'Покана по е-пошта за една адреса'], array['The QR code', 'The join link', 'An email invitation for one address'], 2),
 ('owner-1-setup', 3, 'Што содржи кодот на позицијата SK01-A-INV03?', 'What does the position code SK01-A-INV03 contain?',
   array['Код на централа, блок и инвертор', 'Сериски број', 'Датум на монтажа'], array['Plant, block and inverter code', 'A serial number', 'An installation date'], 0),
 ('owner-1-setup', 4, 'Што се случува со стариот уред при замена?', 'What happens to the old device when it is swapped?',
   array['Се брише', 'Останува во историјата на позицијата', 'Се враќа на производителот'], array['It is deleted', 'It stays in the position''s history', 'It goes back to the manufacturer'], 1),

 ('owner-2-daily', 1, 'Од што зависи предложениот приоритет на налогот?', 'What does a work order''s suggested priority depend on?',
   array['Од проценетата загуба, не помал од тежината на дефектот', 'Од азбучен ред', 'Од бројот на техничари'], array['The estimated loss, never lower than the fault''s severity', 'Alphabetical order', 'The number of technicians'], 0),
 ('owner-2-daily', 2, 'Што правите со завршен налог?', 'What do you do with a completed work order?',
   array['Ништо, се затвора сам', 'Го бришете', 'Го проверувате: „Затвори (проверено)“ или „Врати во работа“'], array['Nothing, it closes itself', 'Delete it', 'Check it: "Close (verified)" or "Back to work"'], 2),
 ('owner-2-daily', 3, 'Што се случува со дефектот кога ќе се затвори налогот направен од него?', 'What happens to a fault when the work order created from it is closed?',
   array['Останува отворен', 'Се затвора сам', 'Станува аларм'], array['It stays open', 'It closes on its own', 'It becomes an alarm'], 1),
 ('owner-2-daily', 4, 'Што ако ги увезете истите аларми двапати?', 'What if you import the same alarms twice?',
   array['Не се создаваат дупликати', 'Дефектите се дуплираат', 'Увозот се одбива'], array['No duplicates are created', 'Faults are duplicated', 'The import is refused'], 0),

 ('owner-3-energy', 1, 'Од што се пресметува загубата од застои?', 'What is the loss from stops worked out from?',
   array['Од сите аларми', 'Од критичните дефекти, од пријава до затворање, според дневната светлина', 'Од бројот на налози'], array['All alarms', 'Critical faults, from report to closing, following daylight', 'The number of work orders'], 1),
 ('owner-3-energy', 2, 'Кој ја гледа изгубената енергија во денари?', 'Who sees lost energy in money?',
   array['Само сопственикот', 'Сите членови', 'Само техничарите'], array['Owners only', 'Every member', 'Technicians only'], 0),
 ('owner-3-energy', 3, 'Како се додаваат гаранциите на опремата во роковите?', 'How are equipment warranties added to deadlines?',
   array['Секоја рачно', 'Не се прикажуваат', 'Сами, од гаранцијата на моделот'], array['Each by hand', 'They are not shown', 'On their own, from the model''s warranty'], 2),
 ('owner-3-energy', 4, 'Каде ја менувате цената на енергијата?', 'Where do you change the energy price?',
   array['На страницата на централата', 'Во Поставки', 'Во Мој профил'], array['On the plant page', 'In Settings', 'In My profile'], 1),

 ('owner-4-data', 1, 'Што правите пред да ја избришете сметката ако сте единствен сопственик на компанија со други членови?', 'What do you do before deleting your account if you are the only owner of a company with other members?',
   array['Ништо', 'Правите друг сопственик или ја бришете компанијата', 'Ги извезувате алармите'], array['Nothing', 'Make someone else an owner or delete the company', 'Export the alarms'], 1),
 ('owner-4-data', 2, 'Кои контакти се прикажуваат први?', 'Which contacts are shown first?',
   array['Итните', 'Најновите', 'По азбучен ред'], array['Emergency ones', 'The newest', 'Alphabetical'], 0),
 ('owner-4-data', 3, 'Што значи „Има нови промени“ долу на екранот?', 'What does "There are new changes" at the bottom of the screen mean?',
   array['Има нова верзија', 'Нема интернет', 'Некој друг променил податоци – освежете'], array['A new version is out', 'No internet', 'Someone else changed data – refresh'], 2),
 ('owner-4-data', 4, 'Кој добива дневен преглед во 07:05?', 'Who gets the daily summary at 07:05?',
   array['Сопствениците, кога има задоцнети налози или рокови во 7 дена', 'Сите членови секој ден', 'Никој'], array['Owners, when there are overdue work orders or deadlines within 7 days', 'Every member every day', 'Nobody'], 0);
