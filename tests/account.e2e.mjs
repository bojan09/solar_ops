// End-to-end: company export (owner only), personal export, account deletion refused while last owner with members,
// e-mail notification switch, delete company (wrong name refused, exact name deletes it), security headers present.
// Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3126; const BASE = `http://localhost:${PORT}`;
const local = (u) => u.replace(/^https?:\/\/[^/]+/, BASE);
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('exports, account guard, delete company, headers', async () => {
  const head = await fetch(`${BASE}/sign-in`);
  assert.match(head.headers.get('content-security-policy') ?? '', /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  assert.match(head.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
  assert.equal(head.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(head.headers.get('strict-transport-security'));

  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Бришење ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'DL01'); await p.fill('#f-name', 'Бришење');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\?created=1$/);
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test'); const t = tc.page;
  await t.goto(local(link)); await t.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');

  // Company export: owner gets the data; technician is refused.
  const ex = await p.request.get(`${org}/export`);
  assert.equal(ex.status(), 200);
  const data = await ex.json();
  assert.equal(data.organization.name, 'E2E Бришење ДООЕЛ');
  assert.equal(data.plants.length, 1);
  assert.ok(Array.isArray(data.work_orders) && Array.isArray(data.production_daily));
  assert.equal((await t.request.get(local(`${org}/export`))).status(), 403);

  // Personal export and account page.
  await p.goto(`${BASE}/app/account`);
  const mine = await (await p.request.get(`${BASE}/app/account/export`)).json();
  assert.equal(mine.email, 'e2e-owner@solarops.test');
  assert.ok(mine.memberships.some((m) => m.organizations?.name === 'E2E Бришење ДООЕЛ'));
  // E-mail notifications: on by default, the person switches them off and on again.
  assert.ok(await p.isVisible('#mail-h:has-text("Вклучени")'));
  await p.click('#mail button:has-text("Исклучи")');
  await p.waitForURL(/saved=mail/);
  assert.ok(await p.isVisible('#mail-h:has-text("Исклучени")'));
  await p.click('#mail button:has-text("Вклучи")');
  await p.waitForSelector('#mail-h:has-text("Вклучени")');
  // Last owner of a company with a technician: deleting the account is refused.
  await p.fill('#acc-confirm', 'e2e-owner@solarops.test');
  await p.click('form:has(#acc-confirm) button[type="submit"]');
  await p.waitForURL(/e=last_owner/);
  assert.ok(await p.isVisible('text=Вие сте единствен сопственик на компанија со други членови.'));

  // Delete the company: wrong name refused, exact name deletes it.
  await p.goto(`${org}/settings`);
  await p.fill('#del-org', 'Погрешно име');
  await p.click('form:has(#del-org) button[type="submit"]');
  await p.waitForURL(/de=confirm/);
  await p.fill('#del-org', 'E2E Бришење ДООЕЛ');
  await p.click('form:has(#del-org) button[type="submit"]');
  await p.waitForURL(/\/app\?new=1&deleted=1$/);
  assert.ok(await p.isVisible('text=Компанијата е избришана.'));
  assert.equal((await p.goto(org)).status(), 404);
  assert.deepEqual(o.errors, []);
});
