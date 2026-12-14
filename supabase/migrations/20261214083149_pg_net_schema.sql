-- pg_net was registered in the public schema by `create extension if not exists pg_net`; register it in `extensions`
-- (its functions live in the `net` schema either way, so the storage-gc cron call is unchanged).
drop extension if exists pg_net;
create extension pg_net with schema extensions;
