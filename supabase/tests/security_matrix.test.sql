-- Security matrix (read-only). Fails on: a public table without RLS; any table or function reachable by the anonymous
-- role; a SECURITY DEFINER function in public callable by signed-in users; a public Storage bucket.
-- Direct table writes by signed-in users are allowed only for the tables listed (owner CRUD guarded by RLS policies,
-- column grants and same-company triggers).
do $$
declare v text;
begin
  select string_agg(x, '; ') into v from (
    select 'no RLS: ' || c.relname as x from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
    union all select 'anon table: ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') and has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
    union all select 'anon function: ' || n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'EXECUTE')
    union all select 'definer callable: ' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef and has_function_privilege('authenticated', p.oid, 'EXECUTE')
    union all select 'public bucket: ' || id from storage.buckets where public
    union all select 'unexpected direct write: ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
        and (has_table_privilege('authenticated', c.oid, 'INSERT') or has_table_privilege('authenticated', c.oid, 'DELETE'))
        and c.relname not in ('attachments', 'contacts', 'deadlines', 'equipment', 'equipment_models', 'equipment_types', 'installations', 'notifications', 'plants', 'positions')
  ) s;
  if v is not null then raise exception 'security matrix: %', v; end if;
end;
$$;
