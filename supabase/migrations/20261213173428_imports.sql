-- Phase 2c: spreadsheet imports into one plant. Both functions are idempotent (re-running the same file creates
-- nothing twice), so a large file can be sent in chunks and a failed chunk simply re-sent. Each call is one transaction.
-- security invoker: RLS (Owner only) applies to every row written.

-- rows: [{ block?, inverter, inverter_kwp?, mppt?, string?, modules?, module_model? }]
create or replace function public.import_structure(p_plant uuid, p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_plant public.plants; r jsonb; i integer := 0; created integer := 0; updated integer := 0;
  v_blk uuid; v_inv uuid; v_mppt uuid; v_str uuid; v_kind text; v_code text; v_model uuid;
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'import_size' using errcode = 'check_violation'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    v_blk := null; v_mppt := null;
    v_model := case when r ->> 'module_model' ~ '^[0-9a-f-]{36}$' then (r ->> 'module_model')::uuid end;
    -- block
    v_code := nullif(upper(btrim(r ->> 'block')), '');
    if v_code is not null then
      select id, kind into v_blk, v_kind from public.positions where plant_id = p_plant and code = v_code;
      if v_blk is null then
        insert into public.positions (org_id, plant_id, kind, code) values (v_plant.org_id, p_plant, 'block', v_code) returning id into v_blk; created := created + 1;
      elsif v_kind <> 'block' then raise exception 'import_row:%:kind', i using errcode = 'check_violation'; end if;
    end if;
    -- inverter
    v_code := nullif(upper(btrim(r ->> 'inverter')), '');
    if v_code is null then raise exception 'import_row:%:inverter', i using errcode = 'check_violation'; end if;
    select id, kind into v_inv, v_kind from public.positions where plant_id = p_plant and code = v_code;
    if v_inv is null then
      insert into public.positions (org_id, plant_id, parent_id, kind, code, dc_kwp) values (v_plant.org_id, p_plant, v_blk, 'inverter', v_code, (r ->> 'inverter_kwp')::numeric) returning id into v_inv; created := created + 1;
    elsif v_kind <> 'inverter' then raise exception 'import_row:%:kind', i using errcode = 'check_violation';
    elsif (r ->> 'inverter_kwp') is not null then
      update public.positions set dc_kwp = (r ->> 'inverter_kwp')::numeric where id = v_inv and dc_kwp is distinct from (r ->> 'inverter_kwp')::numeric;
      if found then updated := updated + 1; end if;
    end if;
    -- mppt
    v_code := nullif(upper(btrim(r ->> 'mppt')), '');
    if v_code is not null then
      select id, kind into v_mppt, v_kind from public.positions where plant_id = p_plant and code = v_code;
      if v_mppt is null then
        insert into public.positions (org_id, plant_id, parent_id, kind, code) values (v_plant.org_id, p_plant, v_inv, 'mppt', v_code) returning id into v_mppt; created := created + 1;
      elsif v_kind <> 'mppt' then raise exception 'import_row:%:kind', i using errcode = 'check_violation'; end if;
    end if;
    -- string
    v_code := nullif(upper(btrim(r ->> 'string')), '');
    if v_code is not null then
      select id, kind into v_str, v_kind from public.positions where plant_id = p_plant and code = v_code;
      if v_str is null then
        insert into public.positions (org_id, plant_id, parent_id, kind, code, module_count, design_model_id)
          values (v_plant.org_id, p_plant, coalesce(v_mppt, v_inv), 'string', v_code, (r ->> 'modules')::integer, v_model); created := created + 1;
      elsif v_kind <> 'string' then raise exception 'import_row:%:kind', i using errcode = 'check_violation';
      else
        update public.positions set module_count = coalesce((r ->> 'modules')::integer, module_count), design_model_id = coalesce(v_model, design_model_id)
          where id = v_str and (module_count is distinct from coalesce((r ->> 'modules')::integer, module_count) or design_model_id is distinct from coalesce(v_model, design_model_id));
        if found then updated := updated + 1; end if;
      end if;
    end if;
  end loop;
  return jsonb_build_object('rows', i, 'created', created, 'updated', updated);
end;
$$;

-- rows: [{ model_id, serial?, asset_code?, position?, purchase_date?, commissioned_on?, warranty_until?, notes? }]
-- A unit is matched by model + serial (or asset code); new ones are created. With a position code the unit is installed
-- there (an existing unit moves; whatever sat there goes to stock).
create or replace function public.import_units(p_plant uuid, p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_plant public.plants; r jsonb; i integer := 0; created integer := 0; existing integer := 0; installed integer := 0;
  v_unit uuid; v_pos uuid; v_model uuid; v_serial text; v_asset text; v_code text; v_new boolean;
begin
  select * into v_plant from public.plants where id = p_plant;
  if v_plant.id is null then raise exception 'not_found' using errcode = 'no_data_found'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'import_size' using errcode = 'check_violation'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1; v_unit := null;
    if (r ->> 'model_id') !~ '^[0-9a-f-]{36}$' then raise exception 'import_row:%:model', i using errcode = 'check_violation'; end if;
    v_model := (r ->> 'model_id')::uuid;
    v_serial := nullif(btrim(r ->> 'serial'), ''); v_asset := nullif(upper(btrim(r ->> 'asset_code')), '');
    if v_serial is null and v_asset is null then raise exception 'import_row:%:serial', i using errcode = 'check_violation'; end if;
    if v_serial is not null then select id into v_unit from public.equipment where org_id = v_plant.org_id and model_id = v_model and serial = v_serial; end if;
    if v_unit is null and v_asset is not null then select id into v_unit from public.equipment where org_id = v_plant.org_id and asset_code = v_asset; end if;
    if v_unit is null then
      insert into public.equipment (org_id, model_id, serial, asset_code, purchase_date, commissioned_on, warranty_until, notes)
        values (v_plant.org_id, v_model, v_serial, v_asset, (r ->> 'purchase_date')::date, (r ->> 'commissioned_on')::date, (r ->> 'warranty_until')::date, nullif(left(r ->> 'notes', 2000), ''))
        returning id into v_unit;
      created := created + 1; v_new := true;
    else existing := existing + 1; v_new := false; end if;
    v_code := nullif(upper(btrim(r ->> 'position')), '');
    if v_code is not null then
      select id into v_pos from public.positions where plant_id = p_plant and code = v_code;
      if v_pos is null then raise exception 'import_row:%:position', i using errcode = 'check_violation'; end if;
      if not exists (select 1 from public.installations where position_id = v_pos and equipment_id = v_unit and removed_at is null) then
        -- A new unit going into an empty position is dated from its commissioning date; everything else happens now
        -- (so history never runs backwards).
        perform public.install_equipment(v_pos, v_unit, case when v_new and not exists (select 1 from public.installations where position_id = v_pos and removed_at is null)
          then coalesce((r ->> 'commissioned_on')::timestamptz, now()) else now() end);
        installed := installed + 1;
      end if;
    end if;
  end loop;
  return jsonb_build_object('rows', i, 'created', created, 'existing', existing, 'installed', installed);
end;
$$;

revoke execute on function public.import_structure(uuid, jsonb), public.import_units(uuid, jsonb) from public, anon;
grant execute on function public.import_structure(uuid, jsonb), public.import_units(uuid, jsonb) to authenticated;
