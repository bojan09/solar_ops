# Operations runbook

Production: Vercel (app, auto-deploys `main`) + Supabase project `SolarPanels` (ref `uvcirzqgxiurotiqwneq`, London).

## 1. Backups — decision needed before real customers

| | Free plan (now) | Pro plan ($25/month) | Pro + PITR (~$100/month extra) |
|---|---|---|---|
| Automatic database backups | **none** | daily, kept 7 days | restore to any second, 7 days |
| Project paused after a week without use | **yes** | no | no |
| Worst-case data loss | everything since your last manual dump | up to 1 day | ~2 minutes |

**Recommendation:** Pro before the first paying company. PITR only once companies depend on same-day data.

Whatever the plan, keep an **off-site copy** monthly (Supabase backups disappear if the project is deleted):

```bash
# From any machine with the Supabase CLI and the database password (Dashboard → Project Settings → Database).
supabase db dump --db-url "$DATABASE_URL" -f solarops-$(date +%F)-schema.sql
supabase db dump --db-url "$DATABASE_URL" --data-only -f solarops-$(date +%F)-data.sql
```

Files (photos, PDFs) are **not** in database backups. They live in Storage bucket `attachments`; copy them with the
Storage S3 endpoint (Dashboard → Storage → S3 connection) and any S3 tool if an off-site copy is needed.

Owners can also download all their company's data at any time: Settings → Data → Export (JSON).

### Restore drill (do once on Pro, then twice a year)
1. Dashboard → Database → Backups → pick yesterday → Restore **to a new project** (Duplicate project), never over production first.
2. Point a local `.env.local` at the new project and run `npx next build && npm start`; sign in, open a plant, a work order, production.
3. Run the SQL tests in `supabase/tests/*.test.sql` there (each `begin; … rollback;`).
4. Note how long it took; delete the copy.

## 2. Scheduled jobs (pg_cron)

| Job | When (UTC) | What | Check |
|---|---|---|---|
| `storage-gc` | hourly :17 | removes files of deleted records/companies and orphan uploads (Edge Function `storage-gc`) | `select status_code, content from net._http_response order by id desc limit 5;` |
| `daily-digest` | 06:05 | owners' daily summary notifications | `select count(*) from notifications where kind = 'daily_digest' and created_at > now() - interval '1 day';` |
| `client-ops-purge` | 03:41 | offline operation ids older than 30 days | — |
| `notifications-purge` | 03:23 | notifications older than 90 days | — |
| `app-errors-purge` | 03:37 | browser error log older than 30 days | — |

Failed runs: `select jobname, status, return_message, start_time from cron.job_run_details d join cron.job j using (jobid) where status <> 'succeeded' order by start_time desc limit 20;`

## 3. Errors and monitoring
- **Browser errors** (signed-in app): table `app_errors` (Dashboard → Table editor, or
  `select created_at, kind, message, url from app_errors order by id desc limit 50;`). Max 30 per person per hour.
- **Server errors:** Vercel → project → Logs (filter `level:error`); the error screen shows a `#digest` that matches the log line.
- **Edge Functions:** Dashboard → Edge Functions → `storage-gc` / `notify-push` → Logs.
- **Security advisors:** Dashboard → Advisors after every migration (only "leaked password protection" is expected: sign-in is passwordless).
- `supabase/tests/security_matrix.test.sql` must pass after every migration (RLS everywhere, nothing for anonymous users, no exposed definer functions, private bucket).

## 4. Secrets
| Secret | Where | Rotation |
|---|---|---|
| Supabase publishable key | Vercel env `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Dashboard → API keys → new key → update Vercel → redeploy → revoke old |
| `storage_gc_token`, `push_token` | Supabase Vault (database ↔ Edge Functions) | `select vault.update_secret((select id from vault.secrets where name = 'push_token'), replace(gen_random_uuid()::text \|\| gen_random_uuid()::text, '-', ''));` (takes effect immediately for both sides) |
| VAPID keys (`vapid_public`, `vapid_private`) | Supabase Vault | Rotating invalidates every device subscription (people switch push on again). Only if leaked. |
| Google OAuth client | Supabase → Auth → Providers | Google Cloud console |

No secret is in the repository or in Vercel except the public (publishable) key.

## 5. Incidents
1. **App down / 5xx:** Vercel → Deployments → *Instant rollback* to the last good deployment.
2. **Bad migration:** do not edit applied migrations; write a new one that fixes forward. Restore from backup only for data loss.
3. **Suspected account compromise:** Supabase → Authentication → Users → the user → *Sign out all sessions*; owners remove the member under Team.
4. **Leaked token:** rotate as in §4; check `app_errors` and Edge Function logs for the period.

## 6. Test accounts
`e2e-owner|tech|outsider@solarops.test` exist only for the automated tests (their password is kept outside the
repository and passed to the tests as `E2E_PW`). Remove them before launch unless a CI keeps running the tests; as an admin in the SQL editor:
`delete from public.organizations where created_by in (select id from auth.users where email like 'e2e-%@solarops.test'); delete from auth.users where email like 'e2e-%@solarops.test';`
