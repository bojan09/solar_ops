-- Phase 3a: operations — company settings, faults, work orders and their timeline.
-- Tables are read-only to the API (members read); every change goes through the functions below, which check who may
-- do what: anyone working in the company (owner, technician) reports faults; the Owner triages, creates, assigns,
-- closes and cancels work orders; the assigned technician accepts, starts, pauses, completes and comments.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Company settings (one row per company, created on demand)
create table public.org_settings (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  tariff_mkd_mwh numeric(10, 2) not null default 5500 check (tariff_mkd_mwh >= 0),
  priority_thresholds jsonb not null default '{"medium": 2000, "high": 10000, "critical": 40000}' check (jsonb_typeof(priority_thresholds) = 'object'),
  fault_counter integer not null default 0,
  wo_counter integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index org_settings_updated_by_idx on public.org_settings (updated_by);

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Faults
create table public.faults (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  number text not null,
  plant_id uuid not null references public.plants (id) on delete restrict,
  position_id uuid references public.positions (id) on delete restrict,
  equipment_id uuid references public.equipment (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 3 and 160),
  description text check (char_length(description) <= 4000),
  severity text not null default 'major' check (severity in ('minor', 'major', 'critical')),
  status text not null default 'new' check (status in ('new', 'triaged', 'wo_created', 'resolved', 'dismissed')),
  source text not null default 'manual' check (source in ('manual', 'alarm', 'inspection')),
  work_order_id uuid,
  reported_by uuid references auth.users (id) on delete set null,
  reported_at timestamptz not null default now(),
  closed_at timestamptz,
  close_note text check (char_length(close_note) <= 2000),
  unique (org_id, number)
);
create index faults_org_status_idx on public.faults (org_id, status, reported_at desc);
create index faults_plant_idx on public.faults (plant_id);
create index faults_position_idx on public.faults (position_id);
create index faults_equipment_idx on public.faults (equipment_id);
create index faults_wo_idx on public.faults (work_order_id);
create index faults_reported_by_idx on public.faults (reported_by);

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Work orders and their timeline
create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  number text not null,
  plant_id uuid not null references public.plants (id) on delete restrict,
  position_id uuid references public.positions (id) on delete restrict,
  equipment_id uuid references public.equipment (id) on delete restrict,
  type text not null default 'corrective' check (type in ('corrective', 'preventive', 'inspection_followup', 'warranty')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  description text check (char_length(description) <= 4000),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'open' check (status in ('open', 'assigned', 'accepted', 'in_progress', 'paused', 'completed', 'closed', 'cancelled')),
  assignee_id uuid references auth.users (id) on delete set null,
  due_date date,
  est_kwp numeric(10, 2),
  est_loss_kwh integer,
  est_loss_mkd integer,
  started_at timestamptz,
  completed_at timestamptz,
  closed_at timestamptz,
  completion_note text check (char_length(completion_note) <= 4000),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (org_id, number)
);
alter table public.faults add constraint faults_work_order_fkey foreign key (work_order_id) references public.work_orders (id) on delete set null;
create index work_orders_org_status_idx on public.work_orders (org_id, status, due_date);
create index work_orders_assignee_idx on public.work_orders (assignee_id, status);
create index work_orders_plant_idx on public.work_orders (plant_id);
create index work_orders_position_idx on public.work_orders (position_id);
create index work_orders_equipment_idx on public.work_orders (equipment_id);
create index work_orders_created_by_idx on public.work_orders (created_by);

create table public.wo_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  work_order_id uuid not null references public.work_orders (id) on delete cascade,
  kind text not null check (kind in ('created', 'status', 'assigned', 'comment')),
  from_status text,
  to_status text,
  note text check (char_length(note) <= 4000),
  actor_id uuid references auth.users (id) on delete set null,
  at timestamptz not null default now()
);
create index wo_events_wo_idx on public.wo_events (work_order_id, at);
create index wo_events_org_idx on public.wo_events (org_id);
create index wo_events_actor_idx on public.wo_events (actor_id);

-- ---------------------------------------------------------------------------------------------------------------
-- 4. RLS: members read; no direct writes (functions only)
alter table public.org_settings enable row level security;
alter table public.faults enable row level security;
alter table public.work_orders enable row level security;
alter table public.wo_events enable row level security;
create policy settings_select on public.org_settings for select to authenticated using ((select private.is_member(org_id)));
create policy faults_select on public.faults for select to authenticated using ((select private.is_member(org_id)));
create policy work_orders_select on public.work_orders for select to authenticated using ((select private.is_member(org_id)));
create policy wo_events_select on public.wo_events for select to authenticated using ((select private.is_member(org_id)));
grant select on public.org_settings, public.faults, public.work_orders, public.wo_events to authenticated;
grant all on public.org_settings, public.faults, public.work_orders, public.wo_events to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Helpers
create or replace function private.require_member(p_org uuid, p_roles text[])
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not private.is_member(p_org, p_roles) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
end;
$$;

-- Next number for a company counter ('fault' → F-000001, 'wo' → WO-000001). Row lock keeps numbers unique.
create or replace function private.next_number(p_org uuid, p_kind text)
returns text language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.org_settings (org_id) values (p_org) on conflict (org_id) do nothing;
  if p_kind = 'fault' then
    update public.org_settings set fault_counter = fault_counter + 1 where org_id = p_org returning fault_counter into n;
    return 'F-' || lpad(n::text, 6, '0');
  end if;
  update public.org_settings set wo_counter = wo_counter + 1 where org_id = p_org returning wo_counter into n;
  return 'WO-' || lpad(n::text, 6, '0');
end;
$$;

-- DC kWp behind a position (plant-level when null): strings use panel count × design model Wp, inverters fall back to
-- their design dc_kwp, the plant to its entered dc_kwp.
create or replace function private.position_kwp(p_plant uuid, p_position uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  with recursive sub as (
    select id, kind, module_count, design_model_id, dc_kwp from public.positions where id = p_position
    union all
    select c.id, c.kind, c.module_count, c.design_model_id, c.dc_kwp from public.positions c join sub s on c.parent_id = s.id
  ),
  strings as (
    select coalesce(sum(s.module_count * case when m.specs ->> 'wp' ~ '^[0-9]+(\.[0-9]+)?$' then (m.specs ->> 'wp')::numeric end), 0) / 1000 as kwp
    from sub s left join public.equipment_models m on m.id = s.design_model_id where s.kind = 'string'
  )
  select case
    when p_position is null then coalesce((select dc_kwp from public.plants where id = p_plant), 0)
    when (select kwp from strings) > 0 then (select kwp from strings)
    else coalesce((select sum(dc_kwp) from sub where kind = 'inverter'), 0) end;
$$;

-- Loss estimate for a stop of p_days starting today: kWp × monthly specific yield (North Macedonia) × days × tariff.
create or replace function private.loss_estimate(p_org uuid, p_kwp numeric, p_days integer default 3)
returns table (kwh integer, mkd integer, priority text) language plpgsql stable security definer set search_path = '' as $$
declare
  y numeric[] := array[1.6, 2.4, 3.6, 4.4, 5.2, 5.8, 6.1, 5.6, 4.4, 3.2, 1.9, 1.4];
  s public.org_settings; v_kwh numeric; v_mkd numeric;
begin
  select * into s from public.org_settings where org_id = p_org;
  v_kwh := coalesce(p_kwp, 0) * y[extract(month from now())::int] * p_days;
  v_mkd := v_kwh / 1000 * coalesce(s.tariff_mkd_mwh, 5500);
  kwh := round(v_kwh); mkd := round(v_mkd);
  priority := case
    when v_mkd >= coalesce((s.priority_thresholds ->> 'critical')::numeric, 40000) then 'critical'
    when v_mkd >= coalesce((s.priority_thresholds ->> 'high')::numeric, 10000) then 'high'
    when v_mkd >= coalesce((s.priority_thresholds ->> 'medium')::numeric, 2000) then 'medium'
    else 'low' end;
  return next;
end;
$$;

create or replace function private.wo_event(p_wo public.work_orders, p_kind text, p_from text, p_to text, p_note text)
returns void language sql security definer set search_path = '' as $$
  insert into public.wo_events (org_id, work_order_id, kind, from_status, to_status, note, actor_id)
  values (p_wo.org_id, p_wo.id, p_kind, p_from, p_to, nullif(btrim(p_note), ''), (select auth.uid()));
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Operations (security definer in private, checks inside; thin invoker wrappers in public below)

create or replace function private.report_fault(p_plant uuid, p_position uuid, p_title text, p_description text, p_severity text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_plant public.plants; v_pos public.positions; v_eq uuid; v_id uuid;
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(v_plant.org_id, array['owner', 'technician']);
  if p_position is not null then
    select * into v_pos from public.positions where id = p_position and plant_id = p_plant;
    if v_pos.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
    select equipment_id into v_eq from public.installations where position_id = p_position and removed_at is null;
  end if;
  insert into public.faults (org_id, number, plant_id, position_id, equipment_id, title, description, severity, reported_by)
    values (v_plant.org_id, private.next_number(v_plant.org_id, 'fault'), p_plant, p_position, v_eq, btrim(p_title), nullif(btrim(p_description), ''),
            coalesce(p_severity, 'major'), (select auth.uid()))
    returning id into v_id;
  return v_id;
end;
$$;

-- Owner: triage or dismiss a fault (a fault with a work order is closed through the work order).
create or replace function private.set_fault_status(p_fault uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.faults;
begin
  select * into f from public.faults where id = p_fault for update;
  if f.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(f.org_id, array['owner']);
  if p_status not in ('triaged', 'dismissed', 'new') or f.status in ('wo_created', 'resolved') then raise exception 'transition' using errcode = 'check_violation'; end if;
  update public.faults set status = p_status, close_note = case when p_status = 'dismissed' then nullif(btrim(p_note), '') else close_note end,
    closed_at = case when p_status = 'dismissed' then now() else null end where id = p_fault;
end;
$$;

-- Owner: create a work order (optionally from faults). Priority defaults to the loss-based suggestion, raised to the
-- faults' severity floor (critical → high, major → medium); due date from the priority's SLA unless given.
create or replace function private.create_work_order(p_plant uuid, p_position uuid, p_title text, p_description text, p_type text,
  p_priority text, p_assignee uuid, p_due date, p_faults uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_plant public.plants; v_eq uuid; v_kwp numeric; l record; v_pri text; v_floor text := 'low'; v_id uuid; v_wo public.work_orders;
  order_ text[] := array['low', 'medium', 'high', 'critical'];
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(v_plant.org_id, array['owner']);
  if p_position is not null then
    if not exists (select 1 from public.positions where id = p_position and plant_id = p_plant) then raise exception 'not_found' using errcode = 'no_data_found'; end if;
    select equipment_id into v_eq from public.installations where position_id = p_position and removed_at is null;
  end if;
  if p_assignee is not null and not exists (select 1 from public.memberships where org_id = v_plant.org_id and user_id = p_assignee and status = 'active' and role in ('owner', 'technician')) then
    raise exception 'assignee' using errcode = 'check_violation';
  end if;
  if exists (select 1 from unnest(coalesce(p_faults, '{}')) fid where not exists (select 1 from public.faults where id = fid and org_id = v_plant.org_id and status in ('new', 'triaged'))) then
    raise exception 'fault_state' using errcode = 'check_violation';
  end if;
  select case max(case severity when 'critical' then 3 when 'major' then 2 else 1 end) when 3 then 'high' when 2 then 'medium' else 'low' end
    into v_floor from public.faults where id = any (coalesce(p_faults, '{}'));
  v_kwp := private.position_kwp(p_plant, p_position);
  select * into l from private.loss_estimate(v_plant.org_id, v_kwp);
  v_pri := coalesce(p_priority, case when coalesce(p_type, 'corrective') = 'preventive' then 'low' else l.priority end);
  if p_priority is null and array_position(order_, coalesce(v_floor, 'low')) > array_position(order_, v_pri) then v_pri := v_floor; end if;
  insert into public.work_orders (org_id, number, plant_id, position_id, equipment_id, type, title, description, priority, status, assignee_id, due_date,
      est_kwp, est_loss_kwh, est_loss_mkd, created_by)
    values (v_plant.org_id, private.next_number(v_plant.org_id, 'wo'), p_plant, p_position, v_eq, coalesce(p_type, 'corrective'), btrim(p_title), nullif(btrim(p_description), ''),
      v_pri, case when p_assignee is null then 'open' else 'assigned' end, p_assignee,
      coalesce(p_due, current_date + case v_pri when 'critical' then 1 when 'high' then 3 when 'medium' then 7 else 14 end),
      round(v_kwp, 2), l.kwh, l.mkd, (select auth.uid()))
    returning * into v_wo;
  perform private.wo_event(v_wo, 'created', null, v_wo.status, null);
  update public.faults set status = 'wo_created', work_order_id = v_wo.id where id = any (coalesce(p_faults, '{}'));
  return v_wo.id;
end;
$$;

-- Status changes. Owner: any sensible move incl. close (verify) and cancel. Assignee: accept, start, pause, resume, complete.
create or replace function private.wo_transition(p_wo uuid, p_to text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare w public.work_orders; v_owner boolean; v_mine boolean; ok boolean;
begin
  select * into w from public.work_orders where id = p_wo for update;
  if w.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  v_owner := private.is_member(w.org_id, array['owner']);
  v_mine := w.assignee_id = (select auth.uid()) and private.is_member(w.org_id, array['owner', 'technician']);
  if not (v_owner or v_mine) then raise exception 'forbidden' using errcode = 'insufficient_privilege'; end if;
  ok := (w.status, p_to) in (('assigned', 'accepted'), ('assigned', 'in_progress'), ('accepted', 'in_progress'), ('in_progress', 'paused'), ('paused', 'in_progress'), ('in_progress', 'completed'))
     or (v_owner and ((w.status, p_to) in (('completed', 'closed'), ('completed', 'in_progress')) or (p_to = 'cancelled' and w.status not in ('closed', 'cancelled'))));
  if not ok then raise exception 'transition' using errcode = 'check_violation'; end if;
  if p_to = 'completed' and char_length(btrim(coalesce(p_note, ''))) < 10 then raise exception 'completion_note' using errcode = 'check_violation'; end if;
  update public.work_orders set status = p_to, updated_at = now(),
    started_at = case when p_to = 'in_progress' then coalesce(started_at, now()) else started_at end,
    completed_at = case when p_to = 'completed' then now() when p_to = 'in_progress' then null else completed_at end,
    completion_note = case when p_to = 'completed' then btrim(p_note) else completion_note end,
    closed_at = case when p_to in ('closed', 'cancelled') then now() else closed_at end
    where id = p_wo;
  perform private.wo_event(w, 'status', w.status, p_to, p_note);
  if p_to = 'closed' then update public.faults set status = 'resolved', closed_at = now() where work_order_id = p_wo and status = 'wo_created'; end if;
  if p_to = 'cancelled' then update public.faults set status = 'triaged', work_order_id = null where work_order_id = p_wo and status = 'wo_created'; end if;
end;
$$;

-- Owner: assign (or reassign) and set the due date / priority.
create or replace function private.wo_assign(p_wo uuid, p_assignee uuid, p_due date, p_priority text)
returns void language plpgsql security definer set search_path = '' as $$
declare w public.work_orders;
begin
  select * into w from public.work_orders where id = p_wo for update;
  if w.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(w.org_id, array['owner']);
  if w.status in ('completed', 'closed', 'cancelled') then raise exception 'transition' using errcode = 'check_violation'; end if;
  if p_assignee is not null and not exists (select 1 from public.memberships where org_id = w.org_id and user_id = p_assignee and status = 'active' and role in ('owner', 'technician')) then
    raise exception 'assignee' using errcode = 'check_violation';
  end if;
  if p_priority is not null and p_priority not in ('low', 'medium', 'high', 'critical') then raise exception 'priority' using errcode = 'check_violation'; end if;
  update public.work_orders set assignee_id = p_assignee, due_date = coalesce(p_due, due_date), priority = coalesce(p_priority, priority), updated_at = now(),
    status = case when p_assignee is null then 'open' when w.assignee_id is distinct from p_assignee then 'assigned' else status end
    where id = p_wo;
  if w.assignee_id is distinct from p_assignee then perform private.wo_event(w, 'assigned', w.status, case when p_assignee is null then 'open' else 'assigned' end, null); end if;
end;
$$;

create or replace function private.wo_comment(p_wo uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare w public.work_orders;
begin
  select * into w from public.work_orders where id = p_wo;
  if w.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if not (private.is_member(w.org_id, array['owner']) or (w.assignee_id = (select auth.uid()) and private.is_member(w.org_id, array['technician', 'owner']))) then
    raise exception 'forbidden' using errcode = 'insufficient_privilege';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) < 1 then raise exception 'empty' using errcode = 'check_violation'; end if;
  perform private.wo_event(w, 'comment', null, null, left(p_note, 4000));
end;
$$;

create or replace function private.update_settings(p_org uuid, p_tariff numeric, p_thresholds jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_org, array['owner']);
  if p_tariff < 0 or p_tariff > 1000000 then raise exception 'tariff' using errcode = 'check_violation'; end if;
  insert into public.org_settings (org_id, tariff_mkd_mwh, priority_thresholds, updated_by) values (p_org, p_tariff, p_thresholds, (select auth.uid()))
  on conflict (org_id) do update set tariff_mkd_mwh = excluded.tariff_mkd_mwh, priority_thresholds = excluded.priority_thresholds, updated_at = now(), updated_by = excluded.updated_by;
end;
$$;

-- Loss preview for the create form (same numbers the work order will store).
create or replace function private.loss_preview(p_plant uuid, p_position uuid)
returns table (kwp numeric, kwh integer, mkd integer, priority text) language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_kwp numeric;
begin
  select org_id into v_org from public.plants where id = p_plant;
  perform private.require_member(v_org, null);
  v_kwp := private.position_kwp(p_plant, p_position);
  return query select round(v_kwp, 2), l.kwh, l.mkd, l.priority from private.loss_estimate(v_org, v_kwp) l;
end;
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.report_fault(uuid, uuid, text, text, text), private.set_fault_status(uuid, text, text),
  private.create_work_order(uuid, uuid, text, text, text, text, uuid, date, uuid[]), private.wo_transition(uuid, text, text),
  private.wo_assign(uuid, uuid, date, text), private.wo_comment(uuid, text), private.update_settings(uuid, numeric, jsonb),
  private.loss_preview(uuid, uuid), private.is_member(uuid, text[]), private.shares_org(uuid) to authenticated;

-- Public wrappers (invoker) for the Data API.
create or replace function public.report_fault(p_plant uuid, p_position uuid, p_title text, p_description text default null, p_severity text default 'major')
returns uuid language sql security invoker set search_path = '' as $$ select private.report_fault(p_plant, p_position, p_title, p_description, p_severity); $$;
create or replace function public.set_fault_status(p_fault uuid, p_status text, p_note text default null)
returns void language sql security invoker set search_path = '' as $$ select private.set_fault_status(p_fault, p_status, p_note); $$;
create or replace function public.create_work_order(p_plant uuid, p_position uuid, p_title text, p_description text default null, p_type text default 'corrective',
  p_priority text default null, p_assignee uuid default null, p_due date default null, p_faults uuid[] default null)
returns uuid language sql security invoker set search_path = '' as $$ select private.create_work_order(p_plant, p_position, p_title, p_description, p_type, p_priority, p_assignee, p_due, p_faults); $$;
create or replace function public.wo_transition(p_wo uuid, p_to text, p_note text default null)
returns void language sql security invoker set search_path = '' as $$ select private.wo_transition(p_wo, p_to, p_note); $$;
create or replace function public.wo_assign(p_wo uuid, p_assignee uuid, p_due date default null, p_priority text default null)
returns void language sql security invoker set search_path = '' as $$ select private.wo_assign(p_wo, p_assignee, p_due, p_priority); $$;
create or replace function public.wo_comment(p_wo uuid, p_note text)
returns void language sql security invoker set search_path = '' as $$ select private.wo_comment(p_wo, p_note); $$;
create or replace function public.update_settings(p_org uuid, p_tariff numeric, p_thresholds jsonb)
returns void language sql security invoker set search_path = '' as $$ select private.update_settings(p_org, p_tariff, p_thresholds); $$;
create or replace function public.loss_preview(p_plant uuid, p_position uuid default null)
returns table (kwp numeric, kwh integer, mkd integer, priority text) language sql stable security invoker set search_path = '' as $$ select * from private.loss_preview(p_plant, p_position); $$;
revoke execute on function public.report_fault(uuid, uuid, text, text, text), public.set_fault_status(uuid, text, text),
  public.create_work_order(uuid, uuid, text, text, text, text, uuid, date, uuid[]), public.wo_transition(uuid, text, text),
  public.wo_assign(uuid, uuid, date, text), public.wo_comment(uuid, text), public.update_settings(uuid, numeric, jsonb), public.loss_preview(uuid, uuid) from public, anon;
grant execute on function public.report_fault(uuid, uuid, text, text, text), public.set_fault_status(uuid, text, text),
  public.create_work_order(uuid, uuid, text, text, text, text, uuid, date, uuid[]), public.wo_transition(uuid, text, text),
  public.wo_assign(uuid, uuid, date, text), public.wo_comment(uuid, text), public.update_settings(uuid, numeric, jsonb), public.loss_preview(uuid, uuid) to authenticated;
