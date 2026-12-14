# Operations runbook

Production: Vercel (app, auto-deploys `main`) + Supabase project `SolarPanels` (ref `uvcirzqgxiurotiqwneq`, London).

## 1. Backups and keep-alive (free plan)

The project runs on the Supabase **free plan**: no automatic backups, and it is paused after a week without use.
`.github/workflows/database.yml` covers both, at no cost:

| Job | When | What |
|---|---|---|
| `keep-alive` | daily 02:41 UTC | one auth + one database API request; a failure (paused/unreachable) emails the repository owner |
| `backup` | daily 02:41 UTC | roles, schema and data dump → `tar.gz` → GPG AES-256 → workflow artifact kept **30 days** |

**One-time setup (until done, the backup job is skipped with a notice):**
1. Supabase Dashboard → **Connect** → *Session pooler* → copy the URI and put the database password in it.
2. GitHub → `solar_ops` → Settings → Secrets and variables → Actions → *New repository secret*:
   - `SUPABASE_DB_URL` = that URI
   - `BACKUP_PASSPHRASE` = a long random passphrase. **Store it in your password manager too**; without it no backup can be opened.
3. Actions → *Database keep-alive and backup* → *Run workflow*; check that an artifact `solarops-db-…` appears.

Notes:
- The repository is **public**: anyone signed in to GitHub can download the artifacts, which is why they are only uploaded encrypted.
- GitHub turns off scheduled workflows in a public repository after **60 days without commits**; re-enable it under Actions if that happens.
- **Not in the dump:** Vault secrets (`push_token`, `storage_gc_token`, VAPID keys), Auth settings (Google sign-in, redirect
  URLs, SMTP), Edge Functions (in this repository) and Storage files (photos, PDFs). Files can be copied with the
  Storage S3 endpoint (Dashboard → Storage → S3 connection) and any S3 tool.
- Owners can also download all their company's data at any time: Settings → Data → Export (JSON).

### Restore drill (once now, then twice a year)
Never restore over production first. A free account can have two projects, so restore into a second, empty project:

```bash
gh run download <run-id> -R bojan09/solar_ops -n solarops-db-<timestamp>   # or download from the run page
gpg -d solarops-db-<timestamp>.tar.gz.gpg | tar -xz        # asks for BACKUP_PASSPHRASE
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' --file data.sql \
  --dbname "$NEW_PROJECT_DB_URL"
```

Then in the new project: deploy `supabase/functions/*`, recreate the Vault tokens and point the cron jobs at the new
project (§4), set up Google sign-in and SMTP (§1a). Point a local `.env.local` at it, `npx next build && npm start`,
sign in, open a plant, a work order and production; run `supabase/tests/*.test.sql` there (each rolls back).
Write down how long it took, then delete the copy.

## 1a. E-mail: sign-in, invitations, notifications (free)

Supabase's built-in mailer only delivers to members of the Supabase **team** (and only a few per hour). Until a custom
SMTP sender is set, customers can sign in with **Google only**: email codes and links will not arrive.

Free option without a domain: a dedicated Gmail account (for example `solarops.notify@gmail.com`) with 2-step
verification and an **app password** (Google Account → Security → App passwords). Then Supabase Dashboard →
Authentication → Emails → SMTP settings: host `smtp.gmail.com`, port `465`, user = that address,
password = the app password, sender name `SolarOps`. Gmail allows roughly 500 messages a day.
Enter the app password only in the dashboard, never in chat, code or a commit. Once a domain exists, switch the sender to it.

**Invitations and notifications by e-mail** use the same Gmail account through the Edge Function `notify-email`.
Supabase Dashboard → Edge Functions → Secrets → add:

| Secret | Value |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` (Edge Functions cannot use 25 or 587) |
| `SMTP_USER` | the Gmail address |
| `SMTP_PASS` | the app password |
| `SMTP_FROM` | optional, `SolarOps <that Gmail address>` |
| `APP_URL` | optional, the app's address once it changes from `https://solar-ops-psi.vercel.app` (also set `NEXT_PUBLIC_SITE_URL` in Vercel) |

What is sent: a new work order to its assignee, critical faults and the daily summary to owners, and e-mail invitations.
Everyone can switch notification e-mails off on their Account page. Messages are queued in `private.email_outbox`
and sent within 5 minutes; until the secrets exist they wait a day and expire (invitation links are still shown to the
owner to share). Check: invite your own second address from Team → by e-mail, then

```sql
select id, kind, created_at, sent_at, attempts, last_error from private.email_outbox order by id desc limit 10;
```

The Gmail connection was tested from the Edge runtime (TLS on 465, login reached). The leftover test function
`email-selftest` only answers 410 and can be deleted (Edge Functions → email-selftest → Delete).

## 2. Scheduled jobs (pg_cron)

| Job | When (UTC) | What | Check |
|---|---|---|---|
| `storage-gc` | hourly :17 | removes files of deleted records/companies and orphan uploads (Edge Function `storage-gc`) | `select status_code, content from net._http_response order by id desc limit 5;` |
| `daily-digest` | 06:05 | owners' daily summary notifications | `select count(*) from notifications where kind = 'daily_digest' and created_at > now() - interval '1 day';` |
| `client-ops-purge` | 03:41 | offline operation ids older than 30 days | — |
| `notifications-purge` | 03:23 | notifications older than 90 days | — |
| `app-errors-purge` | 03:37 | browser error log older than 30 days | — |
| `email-send` | every 5 min | wakes `notify-email` when e-mail is waiting; expires day-old messages | `select kind, sent_at, last_error from private.email_outbox order by id desc limit 10;` |
| `email-outbox-purge` | 03:47 | e-mail outbox rows older than 7 days | — |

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
