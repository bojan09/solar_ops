# SolarOps database (Supabase project "SolarPanels", ref uvcirzqgxiurotiqwneq, region eu-west-2)

Migrations in `migrations/` are applied to the project in order; file names match the versions recorded in Supabase.

| Version | What |
|---|---|
| 20261211114820 tenancy_core | Companies, profiles, memberships, invitations; QR/link join with Owner approval; email invitations; RLS on every table; API exposure is opt-in (no default grants) |
| 20261211114907 tenancy_fk_indexes | Indexes on foreign keys to auth.users |
| 20261211115715 pending_org_name_and_profile_email | Applicants waiting for approval see the company name; profiles keep the account email (read-only copy, synced) so Owners recognise applicants |
| 20261213133637 plants | Plants per company (code unique per company, status, location, design capacity, grid data). Members read; Owner writes. Row stamps (`private.stamp_row`) set created/updated by and keep the company fixed |
| 20261213135755 equipment | Equipment types (9 standard, shared read-only + company types), models, structure positions (block → inverter → MPPT → string → panel, devices; placement rules in a trigger), units, installation history (one open row per position and unit). Functions: `install_equipment` (install / swap / move), `remove_equipment`, `generate_structure` |
| 20261213140622 structure_reads | `plant_tree` (blocks, inverters, devices with counts and the unit installed now) and `plant_totals` (counts, DC kWp from structure, AC kW from installed inverters); ~130 ms on a 6 000-position plant |
| 20261213173428 imports | `import_structure` and `import_units`: spreadsheet rows into one plant, idempotent (re-running creates nothing twice), one transaction per chunk (≤ 5 000 rows), Owner only |
| 20261213174528 contacts | Contacts outside the company (grid operator, emergency, insurer, landowner…), for all plants or selected ones (plants checked to be the company's), emergency first. Members read; Owner writes |
| 20261213175704 operations | Company settings (tariff, priority thresholds, counters), faults (F-000001), work orders (WO-000001) and their timeline. Tables read-only to the API; changes only through checked functions: `report_fault` (owner, technician), `set_fault_status`, `create_work_order` (loss-based priority with fault severity floor, SLA due date), `wo_assign`, `wo_transition` (assignee: accept/start/pause/complete; owner: close/cancel), `wo_comment`, `update_settings`, `loss_preview` |
| 20261213181405 attachments | Private Storage bucket `attachments` (10 MB; JPEG, PNG, WebP, PDF). Path `<company>/<kind>/<record>/<file>`; Storage rules read the company from the path. `attachments` table: members read; owner/technician add (record must exist in the company, path must match); owner or uploader removes |
| 20261213203611 alarms | Inverter alarms from monitoring-portal exports. `alarms` table (read-only to the API, unique per plant + dedupe key). `import_alarms` (Owner, ≤ 5 000 rows, idempotent: repeats only add a cleared time): matches the device by installed unit serial, then position code / inverter name; alarms of the company's auto-fault severities (`org_settings.alarm_auto_fault`, default critical + major) on a known device raise a fault or join the open fault for the same alarm on that device (`faults.alarm_key`). `review_alarm` (fault: owner/technician; dismiss: owner, reason required), `assign_alarm` (owner), `set_alarm_auto_fault` (owner) |

## Tests
`tests/*.test.sql` (tenancy_core, plants, equipment, imports, contacts, operations, attachments, alarms) check access rules with fictitious users. Run it inside a transaction and roll back:
`begin; <file contents>; rollback;` (SQL editor or MCP `execute_sql`). It raises an exception on the first failed rule.

## Functions the app calls (RPC, signed-in users only)
- `create_organization(p_name)` → the caller becomes Owner.
- `create_invitation(p_org, p_kind 'email'|'link', p_role, p_email, p_days = 7, p_max_uses)` → Owner only; returns the token once (only its SHA-256 hash is stored). Links can't grant Owner.
- `accept_invitation(p_token)` → email invitation: account email must match, becomes active; link/QR: pending until an Owner approves (`memberships.status = 'active'`).
