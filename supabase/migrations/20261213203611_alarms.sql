-- Phase 3c: inverter alarms imported from monitoring-portal exports (FusionSolar, SMA Sunny Portal, any CSV/XLSX).
-- The browser reads the file and maps columns; the database matches each alarm to a device of the plant, removes
-- duplicates, and turns alarms of the auto-fault severities on a known device into faults (or joins the open fault
-- already raised for the same alarm on that device). Other alarms wait for review. A cleared alarm is noted; the fault
-- itself is closed by people. Tables are read-only to the API; changes only through the functions below.

-- 1. Settings and fault link ----------------------------------------------------------------------------------------
alter table public.org_settings add column alarm_auto_fault text[] not null default array['critical', 'major']
  check (alarm_auto_fault <@ array['critical', 'major', 'minor', 'warning']);
alter table public.faults add column alarm_key text check (char_length(alarm_key) <= 200);
create index faults_alarm_open_idx on public.faults (position_id, alarm_key)
  where alarm_key is not null and status in ('new', 'triaged', 'wo_created');

-- 2. Alarms ---------------------------------------------------------------------------------------------------------
create table public.alarms (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plant_id uuid not null references public.plants (id) on delete cascade,
  source text not null check (source in ('fusionsolar', 'sma', 'file')),
  file_name text check (char_length(file_name) <= 200),
  occurred_at timestamptz not null,
  cleared_at timestamptz,
  serial text check (char_length(serial) <= 80),
  device text check (char_length(device) <= 120),
  code text check (char_length(code) <= 40),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  severity text not null check (severity in ('critical', 'major', 'minor', 'warning')),
  dedupe_key text not null check (char_length(dedupe_key) <= 400),
  position_id uuid references public.positions (id) on delete set null,
  equipment_id uuid references public.equipment (id) on delete set null,
  matched_by text check (matched_by in ('serial', 'name', 'manual')),
  status text not null default 'review' check (status in ('review', 'fault', 'dismissed')),
  fault_id uuid references public.faults (id) on delete set null,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  dismiss_reason text check (char_length(dismiss_reason) <= 300),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (plant_id, dedupe_key)
);
create index alarms_org_status_idx on public.alarms (org_id, status, occurred_at desc);
create index alarms_position_idx on public.alarms (position_id);
create index alarms_equipment_idx on public.alarms (equipment_id);
create index alarms_fault_idx on public.alarms (fault_id);
create index alarms_decided_by_idx on public.alarms (decided_by);
create index alarms_created_by_idx on public.alarms (created_by);

alter table public.alarms enable row level security;
create policy alarms_select on public.alarms for select to authenticated using ((select private.is_member(org_id)));
grant select on public.alarms to authenticated;
grant all on public.alarms to service_role;

-- 3. Helpers --------------------------------------------------------------------------------------------------------
-- Device → position in the plant: serial of the unit installed now, then device name as a position code, then as an
-- inverter/device name.
create or replace function private.alarm_match(p_plant uuid, p_serial text, p_device text,
  out position_id uuid, out equipment_id uuid, out matched_by text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if nullif(btrim(p_serial), '') is not null then
    select i.position_id, i.equipment_id, 'serial' into position_id, equipment_id, matched_by
      from public.equipment e join public.installations i on i.equipment_id = e.id and i.removed_at is null
      join public.positions p on p.id = i.position_id and p.plant_id = p_plant
      where lower(e.serial) = lower(btrim(p_serial)) limit 1;
    if position_id is not null then return; end if;
  end if;
  if nullif(btrim(p_device), '') is not null then
    select p.id, 'name' into position_id, matched_by from public.positions p
      where p.plant_id = p_plant and p.decommissioned_at is null
        and (p.code = upper(btrim(p_device)) or (p.kind in ('inverter', 'device') and lower(p.name) = lower(btrim(p_device))))
      order by (p.code = upper(btrim(p_device))) desc limit 1;
    if position_id is not null then
      select i.equipment_id into equipment_id from public.installations i where i.position_id = alarm_match.position_id and i.removed_at is null;
    end if;
  end if;
end;
$$;

-- Fault for an alarm: join the open fault for the same alarm on the same position, else raise a new one.
create or replace function private.alarm_fault(a public.alarms)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_key text := lower(coalesce(nullif(a.code, ''), a.name)); v_id uuid;
begin
  select id into v_id from public.faults
    where position_id = a.position_id and alarm_key = v_key and status in ('new', 'triaged', 'wo_created') order by reported_at limit 1;
  if v_id is not null then return v_id; end if;
  insert into public.faults (org_id, number, plant_id, position_id, equipment_id, title, description, severity, source, reported_by, reported_at, alarm_key)
    values (a.org_id, private.next_number(a.org_id, 'fault'), a.plant_id, a.position_id, a.equipment_id,
            left(case when char_length(btrim(a.name)) < 3 then 'Alarm ' || btrim(a.name) else btrim(a.name) end, 160),
            concat_ws(' — ', case when coalesce(a.code, '') <> '' then a.code || ' · ' || a.name else a.name end, nullif(coalesce(nullif(a.device, ''), a.serial), '')),
            case a.severity when 'critical' then 'critical' when 'major' then 'major' else 'minor' end,
            'alarm', (select auth.uid()), a.occurred_at, v_key)
    returning id into v_id;
  return v_id;
end;
$$;

-- 4. Import (Owner) -------------------------------------------------------------------------------------------------
-- rows: [{ occurred_at, cleared_at?, serial?, device?, code?, name, severity }] (≤ 5 000). Idempotent per plant.
create or replace function private.import_alarms(p_plant uuid, p_source text, p_file text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_plant public.plants; v_auto text[]; r jsonb; i integer := 0; a public.alarms; m record; v_key text; v_occ timestamptz; v_clr timestamptz;
  v_name text; v_code text; v_sev text;
  created integer := 0; faults integer := 0; linked integer := 0; review integer := 0; duplicates integer := 0; cleared integer := 0; unmatched integer := 0;
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(v_plant.org_id, array['owner']);
  if p_source not in ('fusionsolar', 'sma', 'file') then raise exception 'source' using errcode = 'check_violation'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'import_size' using errcode = 'check_violation'; end if;
  select coalesce((select alarm_auto_fault from public.org_settings where org_id = v_plant.org_id), array['critical', 'major']) into v_auto;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    begin
      v_occ := (r ->> 'occurred_at')::timestamptz;
      v_clr := nullif(r ->> 'cleared_at', '')::timestamptz;
    exception when others then raise exception 'import_row:%:time', i using errcode = 'check_violation';
    end;
    if v_occ is null or v_occ > now() + interval '1 day' or v_occ < '2000-01-01' then raise exception 'import_row:%:time', i using errcode = 'check_violation'; end if;
    if v_clr is not null and v_clr < v_occ then v_clr := null; end if;
    v_code := left(nullif(btrim(r ->> 'code'), ''), 40);
    v_name := left(coalesce(nullif(btrim(r ->> 'name'), ''), v_code), 200);
    if v_name is null then raise exception 'import_row:%:name', i using errcode = 'check_violation'; end if;
    v_sev := coalesce(r ->> 'severity', 'warning');
    if v_sev not in ('critical', 'major', 'minor', 'warning') then v_sev := 'warning'; end if;
    v_key := concat_ws('|', lower(coalesce(nullif(btrim(r ->> 'serial'), ''), btrim(r ->> 'device'), '')), lower(coalesce(v_code, v_name)),
                       to_char(v_occ at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS'));
    select * into a from public.alarms where plant_id = p_plant and dedupe_key = v_key;
    if a.id is not null then
      if v_clr is not null and a.cleared_at is null then
        update public.alarms set cleared_at = v_clr where id = a.id; cleared := cleared + 1;
      else duplicates := duplicates + 1; end if;
      continue;
    end if;
    m := private.alarm_match(p_plant, r ->> 'serial', r ->> 'device');
    insert into public.alarms (org_id, plant_id, source, file_name, occurred_at, cleared_at, serial, device, code, name, severity, dedupe_key,
                               position_id, equipment_id, matched_by, created_by)
      values (v_plant.org_id, p_plant, p_source, left(nullif(btrim(p_file), ''), 200), v_occ, v_clr, left(nullif(btrim(r ->> 'serial'), ''), 80),
              left(nullif(btrim(r ->> 'device'), ''), 120), v_code, v_name, v_sev, v_key, m.position_id, m.equipment_id, m.matched_by, (select auth.uid()))
      returning * into a;
    created := created + 1;
    if m.position_id is null then unmatched := unmatched + 1; end if;
    if m.position_id is not null and v_sev = any (v_auto) then
      if exists (select 1 from public.faults where position_id = a.position_id and alarm_key = lower(coalesce(v_code, v_name))
                 and status in ('new', 'triaged', 'wo_created')) then linked := linked + 1; else faults := faults + 1; end if;
      update public.alarms set fault_id = private.alarm_fault(a), status = 'fault', decided_at = now() where id = a.id;
    else review := review + 1; end if;
  end loop;
  return jsonb_build_object('rows', i, 'created', created, 'faults', faults, 'linked', linked, 'review', review,
                            'duplicates', duplicates, 'cleared', cleared, 'unmatched', unmatched);
end;
$$;

-- 5. Review ---------------------------------------------------------------------------------------------------------
-- 'fault' (Owner or technician; device must be known) or 'dismiss' (Owner, with a reason).
create or replace function private.review_alarm(p_alarm uuid, p_decision text, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.alarms; v_fault uuid;
begin
  select * into a from public.alarms where id = p_alarm for update;
  if a.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if p_decision = 'dismiss' then perform private.require_member(a.org_id, array['owner']);
  elsif p_decision = 'fault' then perform private.require_member(a.org_id, array['owner', 'technician']);
  else raise exception 'decision' using errcode = 'check_violation'; end if;
  if a.status <> 'review' then raise exception 'transition' using errcode = 'check_violation'; end if;
  if p_decision = 'dismiss' then
    if nullif(btrim(p_reason), '') is null then raise exception 'reason_required' using errcode = 'check_violation'; end if;
    update public.alarms set status = 'dismissed', dismiss_reason = left(btrim(p_reason), 300), decided_by = (select auth.uid()), decided_at = now() where id = a.id;
    return null;
  end if;
  if a.position_id is null then raise exception 'alarm_unmatched' using errcode = 'check_violation'; end if;
  v_fault := private.alarm_fault(a);
  update public.alarms set status = 'fault', fault_id = v_fault, decided_by = (select auth.uid()), decided_at = now() where id = a.id;
  return v_fault;
end;
$$;

-- Owner: tie an alarm from an unknown device to a position of its plant.
create or replace function private.assign_alarm(p_alarm uuid, p_position uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.alarms; v_eq uuid;
begin
  select * into a from public.alarms where id = p_alarm for update;
  if a.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  perform private.require_member(a.org_id, array['owner']);
  if a.status <> 'review' then raise exception 'transition' using errcode = 'check_violation'; end if;
  if not exists (select 1 from public.positions where id = p_position and plant_id = a.plant_id) then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  select equipment_id into v_eq from public.installations where position_id = p_position and removed_at is null;
  update public.alarms set position_id = p_position, equipment_id = v_eq, matched_by = 'manual' where id = a.id;
end;
$$;

-- Owner: which severities become faults on import.
create or replace function private.set_alarm_auto_fault(p_org uuid, p_levels text[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_org, array['owner']);
  if not (coalesce(p_levels, '{}') <@ array['critical', 'major', 'minor', 'warning']) then raise exception 'levels' using errcode = 'check_violation'; end if;
  insert into public.org_settings (org_id, alarm_auto_fault, updated_by) values (p_org, coalesce(p_levels, '{}'), (select auth.uid()))
  on conflict (org_id) do update set alarm_auto_fault = excluded.alarm_auto_fault, updated_at = now(), updated_by = excluded.updated_by;
end;
$$;

-- 6. Grants and public wrappers -------------------------------------------------------------------------------------
revoke execute on all functions in schema private from public, anon;
grant execute on function private.import_alarms(uuid, text, text, jsonb), private.review_alarm(uuid, text, text),
  private.assign_alarm(uuid, uuid), private.set_alarm_auto_fault(uuid, text[]) to authenticated;

create or replace function public.import_alarms(p_plant uuid, p_source text, p_file text, p_rows jsonb)
returns jsonb language sql security invoker set search_path = '' as $$ select private.import_alarms(p_plant, p_source, p_file, p_rows); $$;
create or replace function public.review_alarm(p_alarm uuid, p_decision text, p_reason text default null)
returns uuid language sql security invoker set search_path = '' as $$ select private.review_alarm(p_alarm, p_decision, p_reason); $$;
create or replace function public.assign_alarm(p_alarm uuid, p_position uuid)
returns void language sql security invoker set search_path = '' as $$ select private.assign_alarm(p_alarm, p_position); $$;
create or replace function public.set_alarm_auto_fault(p_org uuid, p_levels text[])
returns void language sql security invoker set search_path = '' as $$ select private.set_alarm_auto_fault(p_org, p_levels); $$;
revoke execute on function public.import_alarms(uuid, text, text, jsonb), public.review_alarm(uuid, text, text),
  public.assign_alarm(uuid, uuid), public.set_alarm_auto_fault(uuid, text[]) from public, anon;
grant execute on function public.import_alarms(uuid, text, text, jsonb), public.review_alarm(uuid, text, text),
  public.assign_alarm(uuid, uuid), public.set_alarm_auto_fault(uuid, text[]) to authenticated;
