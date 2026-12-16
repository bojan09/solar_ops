# SolarOps

Production app: Next.js 16 + Supabase. It replaces the IndexedDB prototype, which stays as a demo in `bojan09/solar_mc` and is the reference for business rules still to be ported. Phase 1b covers accounts and companies only.

## What works
- Sign-in: Google, or email link / 6-digit code (`/sign-in`, `/auth/callback`).
- Create a company (`create_organization` RPC; creator becomes Owner).
- Join by QR/link (`/join/<token>`) → status *pending* until an Owner approves.
- Email invitation → joins active on first sign-in with that confirmed address.
- Owner team page (`/app/<orgId>/team`): approve/reject, change role, remove, create/revoke invitations.
- Company picker when a person belongs to several companies.
- Macedonian (default) / English via `lang` cookie.

Authorization lives in Postgres RLS and RPCs (`supabase/migrations`), not in this app.

## Run locally
```bash
cp .env.example .env.local   # public URL + publishable key only
npm ci
npm run dev                  # http://localhost:3000
```
In the cloud sandbox, prefix Node commands with `NODE_USE_ENV_PROXY=1`.

## Front door (phase 1c)
- `/` landing page: animated hero (live plant preview, parallax scene), features with small looping demos, roles, a scroll story (alarm → fault → work order → field → closed → lost money; pinned mock screen on desktop, inline on phones), how it works, screenshots of the real app, FAQ. All motion is CSS or IntersectionObserver plus `motion` in the hero, and stops under reduced motion.
- `/sign-up` and `/sign-in`: same passwordless flow (Google or email link/code), different wording; consent line on sign-up.
- `/privacy`, `/terms`: **drafts** with `[placeholders]` for the operator's details; `noindex` until reviewed.
- Signed-in shell: sidebar on desktop, top bar + bottom navigation on phones; light/dark follows the system.

## Design system
- Tokens in `app/globals.css` (`:root` light, `prefers-color-scheme: dark`), mapped to Tailwind via `@theme inline`. Components use tokens, never raw hex.
- Font: Onest (variable, Latin + Cyrillic), self-hosted with `next/font`.
- Motion: CSS keyframes (transform/opacity only) + Motion (`motion/react`, `LazyMotion` + `m`) only in the hero preview. Everything stops under `prefers-reduced-motion`.
- Scroll reveal: `components/landing/Reveal.tsx` (IntersectionObserver, no library); use `data-reveal` only below the fold. It also feeds the cursor spotlight on `[data-spot]` cards.
- Company overview (`/app/<orgId>`): needs-attention list, KPI tiles (production with 30-day trend, downtime loss, work orders by stage, faults by severity), 30-day production chart for all plants, plant health list (% of expected), active work orders and upcoming deadlines. Chart colours are `--viz-*` tokens validated for both themes (dataviz palette).
- Numbers: `lib/format.ts` (deterministic; `Intl` 'mk-MK' differs between browsers and breaks hydration).
- Copy: `lib/i18n.ts` (app), `lib/copy/landing.ts`, `lib/copy/legal.ts` (mk source, en mirror, type-checked).

## Layout
- `app/`, `components/`, `lib/` — Next.js app
- `supabase/` — migrations, SQL tests, schema docs
- `components/landing`, `components/auth`, `components/shell` — page sections, auth layout, app navigation
- `public/showcase` — demo screenshots (WebP)
- `docs/BACKEND_PLAN.md` — phased plan (file paths like `js/...` refer to the prototype repo)

## Phase 2 (plants and equipment)
- Plants: list, map (Leaflet + OpenStreetMap), location picker, detail, edit, delete with code confirmation.
- Structure: generator, tree with the unit installed now, positions with install / swap / remove and history.
- Catalogue (standard + own types, models with type-specific fields), equipment units with QR labels.
- Import from .xlsx / .csv (incl. FusionSolar device lists): mapping, preview, idempotent chunked save.
- Contacts: per company, for all or selected plants, emergency first with call buttons.

## Phase 3 (operations in the field)
- Faults (F-000001) and work orders (WO-000001): report from a position, loss-based priority, SLA due date, assign, accept/start/pause/complete, owner close/cancel, timeline with comments.
- Settings: tariff, priority thresholds.
- Photos and PDFs on faults, work orders and equipment units: resized on the phone (max 1600 px JPEG) before upload, private bucket, signed links valid 1 hour.
- Scan (`/app/<orgId>/scan`): camera QR scan (jsQR) or typed code → equipment unit.
- Alarms (`/app/<orgId>/alarms`): import FusionSolar / SMA / any CSV-XLSX alarm export (columns guessed from en/es/de/mk headers, checked by the person; times read as Europe/Skopje). Critical and major alarms on a known device become faults (configurable in Settings); others wait for review: make a fault, link an unknown device, or dismiss with a reason. The export formats are not yet verified against real portal files.
- Deleted records and companies: their files are removed within the hour (database queue + `storage-gc` Edge Function).

## Phase 4 (production and money)
- Production (`/app/<orgId>/production`): daily production per plant imported from portal reports (FusionSolar plant report, SMA energy per day, any CSV/XLSX; unit read from the header) or entered by hand; per-plant table and chart against expected (kWp × monthly yield from Settings), ratio, days with data.
- Lost energy: estimated from critical faults (stops), weighted by daylight in Skopje; a stop under a stopped parent is not counted twice. In kWh and denars (tariff from Settings).
- Deadlines (`/app/<orgId>/deadlines`): insurance, grid contract, permits, inspections… recorded by the Owner, plus equipment warranties; grouped overdue / 30 / 90 days / later.
- Overview: what needs attention, production this month vs expected with trend, downtime loss, work orders by stage, faults by severity, 30-day chart, plant health, upcoming deadlines.

## Phase 5 (offline field work)
- Field mode (`/app/<orgId>/field`, technicians' main tab on phones): own open work orders and fault reporting, usable without internet. Work data lives in the phone's IndexedDB (snapshot refreshed when online); the page holds none.
- Outbox: accept / start / pause / complete, comments, photos and fault reports are stored first and sent in order when online (`lib/offline/outbox.ts`). Each action has an operation id, so a retry never applies twice; a work order that changed meanwhile comes back as a conflict to discard or apply again.
- Installable (web manifest, icons) with a hand-written service worker (`public/sw.js`): app files cached, field page network-first with an offline copy, other pages show `/offline`. Supabase is never cached.
- Sign-out clears the offline store and caches; it warns first if unsent changes would be lost. Another user signing in on the same browser starts empty.
- The timeline shows the phone time for actions made offline.

## Phase 6 (notifications)
- Bell with unread count in the shell; `/app/<orgId>/notifications` lists them (opening one marks it read and goes to the work order / fault).
- Events (database triggers, so every path is covered): work order assigned → assignee; completed → owners; critical fault (also from alarm imports) → owners; daily summary at 07:05 → owners with overdue work orders or deadlines within 7 days. Never for your own action. Text in each person's language.
- Push on each device (Notifications page → Turn on): Web Push through the service worker; works with the browser closed on Android / desktop, and on iPhone once the app is added to the Home Screen. Signing out switches push off on that device.
- Email (needs a domain) and Viber (needs a Viber business bot) are not built yet.

## Phase 7a (hardening)
- Content Security Policy per request (`proxy.ts`, `lib/csp.ts`): pages with user data (`/app`, sign-in/up, join, offline) only run scripts carrying that request's nonce; public pages stay static. Plus HSTS, nosniff, frame denial, referrer and permissions policies (`next.config.ts`).
- Security matrix (`supabase/tests/security_matrix.test.sql`): RLS on every table, nothing reachable by anonymous users, no exposed definer functions, private bucket, direct writes only where intended.
- Data: Owners export all company data (Settings → Data) and can delete the company; everyone can download their own data and delete their account (`/app/account`).
- Built-in error log for browser errors (`app_errors`), with an error screen that reports and offers retry.
- Operations runbook: `docs/OPERATIONS.md` (backups, restore drill, scheduled jobs, monitoring, secrets, incidents).
- Accessibility suite (`tests/a11y.e2e.mjs`): axe-core WCAG 2.1 A/AA on every main page, desktop light/dark and phone; fails on serious or critical findings.
- E-mail (free, Gmail SMTP): sign-in codes via Supabase Auth SMTP; invitations and notifications (assigned work order, critical fault, daily summary) via `private.email_outbox` and the Edge Function `notify-email`, sent within 5 minutes once its SMTP secrets exist; each person can switch notification e-mails off on the Account page. Setup: `docs/OPERATIONS.md` §1a.
- Legal pages read the operator's details from `LEGAL_*` environment variables (`lib/legal-entity.ts`); the draft notice and `noindex` go away once all are set and `LEGAL_REVIEWED=1`.
- Help ("Како функционира", `/app/<orgId>/help`): 17 role-based articles in Macedonian and English (`lib/help`), server-side search, a "?" button that opens the article for the current screen, print / save as PDF. Text describes only what the app does; owners see every article.
- Academy (`/app/<orgId>/academy`): a training path per role (Owner, Technician, Viewer) built from the help articles, a test per module (graded in the database, the right answers never reach the browser), modules unlock in order, a printable certificate at the end. Owners see the team's progress and assign extra paths with an optional due date (the member is notified). Included in both data exports.
- Practice company (Academy → Exercises): a personal sandbox with demo data (a plant, its structure, two faults, a work order) for Owners and Technicians. Exercises (report a fault, work order from a fault, start, complete, close, add a plant) tick off from what the person actually did in it, checked by the database. Marked with a banner and a badge, no invitations, no daily digest, deleted on request or after 30 days.
- Guided tours (`lib/tours.ts`): spotlight walkthroughs of the overview, work orders, faults, plants and team screens, started with `?tour=<id>` from a one-time offer on the overview, the "Show me on screen" button of a help article or an Academy lesson. Steps point at `data-tour` elements and skip those not on the screen; keyboard (Esc, ←/→) and reduced motion supported; the overlay code loads only when a tour starts.
- Money (energy price, losses in денари, priority thresholds) is Owner-only, enforced in the database; Viewers and Technicians see energy (kWh) only.
- Update bar (`components/UpdateBar.tsx`): "new changes" when someone else changed the company's data (polls `org_settings.activity_at` every 30 s while visible) and "new version" after a deploy (`/version` vs the build's `NEXT_PUBLIC_APP_VERSION`).
- Performance: functions run in London (`vercel.json` → `lhr1`, next to the database); per-request caching of the user and membership; a loading skeleton for company pages; the Supabase browser library is loaded only where needed (lazy in the error reporter, update bar and sign-out).
- CI (`.github/workflows/ci.yml`): typecheck, lint, unit tests (`tests/unit`, no server needed) and build on every push and pull request.
- Free-plan safety net: `.github/workflows/database.yml` keeps the Supabase project awake daily and, once two repository secrets are added, stores an encrypted nightly database dump for 30 days.

## Checks
```bash
npx tsc --noEmit && npm run lint && npm run build
E2E_PW=... NODE_USE_ENV_PROXY=1 node --test tests/plants.e2e.mjs   # also equipment, import, contacts, operations, field, alarms, production, field-offline, notifications, account, a11y, help, academy, tour, practice, tenancy
```
The e2e test needs three password users (`e2e-owner|tech|outsider@solarops.test`) on the target project, and deletes nothing itself — run `tests/cleanup.sql` before each suite (tenancy expects a clean slate) and after the last.

## Deploy (Vercel)
Vercel project from this repo, framework Next.js, root directory = repo root. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (both public).

Supabase dashboard setup: Auth → URL configuration (Site URL + `https://<domain>/auth/callback`), Google provider, custom SMTP (free: Gmail app password, `docs/OPERATIONS.md` §1a), and `{{ .Token }}` in the magic-link email template for the code fallback.
