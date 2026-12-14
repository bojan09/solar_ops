// End-to-end: notifications. Owner assigns a work order → the technician's bell shows 1; the list shows it in the
// technician's language; opening it marks it read and lands on the work order. The technician completes it → the
// owner is notified; a critical fault → the owner is notified; "mark all read" clears the bell. The push panel shows
// the browser's state (headless Chromium reports notifications as blocked). Needs `npm run build` and E2E_PW.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3123; const BASE = `http://localhost:${PORT}`;
const local = (u) => u.replace(/^https?:\/\/[^/]+/, BASE);
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

const bell = async (page) => ((await page.locator('[data-testid="bell-count"]:visible').count()) ? Number(await page.locator('[data-testid="bell-count"]:visible').first().textContent()) : 0);

test('notifications: bell, list, open, completed, critical fault', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Известувања ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'NT01'); await p.fill('#f-name', 'Известувања'); await p.fill('#f-dc_kwp', '100');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\?created=1$/);
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test', { lang: 'en' }); const t = tc.page;
  await t.goto(local(link)); await t.click('button:has-text("Accept invitation")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');
  // The technician's language is English (switched once in the app → stored on the profile).
  await t.goto(local(org));
  await t.locator('form:has(input[name="lang"]) button:visible').first().click();
  await t.waitForFunction(() => document.documentElement.lang === 'mk');
  await t.locator('form:has(input[name="lang"]) button:visible').first().click();
  await t.waitForFunction(() => document.documentElement.lang === 'en');

  // Owner assigns a work order → technician bell 1, English text; owner's own action does not notify the owner.
  await p.goto(`${org}/work-orders`);
  await p.click('summary:has-text("Нов налог")');
  await p.fill('#wo-title', 'Миење на панели');
  await p.selectOption('#wo-ass', { label: 'E2E Техничар' });
  await p.click('form:has(#wo-title) button[type="submit"]');
  await p.waitForURL(/\/work-orders\/[0-9a-f-]{36}\?ook=created$/);
  const woUrl = p.url().replace(/\?.*$/, '');
  assert.equal(await bell(p), 0, 'own action does not notify');
  await t.goto(local(org));
  assert.equal(await bell(t), 1);
  await t.locator('[data-testid="bell"]:visible').first().click();
  await t.waitForURL(/\/notifications$/);
  const item = t.locator('#notifications a[data-unread]');
  assert.match(await item.textContent(), /New work order: WO-000001/);
  assert.match(await item.textContent(), /NT01/);
  assert.ok(await t.isVisible('section[aria-labelledby="push-h"]'));
  await item.click();
  await t.waitForURL(new RegExp(`${woUrl.split('/').pop()}$`));
  assert.equal(await bell(t), 0, 'opened → read');

  // Technician completes (10-word note) → owner notified; technician reports a critical fault → owner notified.
  await t.click('button:has-text("Start")');
  await t.waitForSelector('.badge:has-text("In progress")');
  await t.fill('#wo-done', 'Washed all panels on both rows and checked every cable connector for damage.');
  await t.click('form:has(#wo-done) button[type="submit"]');
  await t.waitForSelector('.badge:has-text("Completed")');
  await t.goto(local(`${org}/faults?report=1`));
  await t.fill('#rf-title', 'Inverter stopped');
  await t.selectOption('#rf-sev', 'critical');
  await t.click('form:has(#rf-title) button[type="submit"]');
  await t.waitForURL(/ook=reported/);
  await p.goto(`${org}/notifications`);
  assert.equal(await bell(p), 2);
  assert.ok(await p.isVisible('#notifications a:has-text("Налогот WO-000001 е завршен")'));
  assert.ok(await p.isVisible('#notifications a:has-text("Критичен дефект: F-000001")'));
  await p.click('button:has-text("Означи ги сите како прочитани")');
  await p.waitForURL(/\/notifications$/);
  await p.waitForFunction(() => !document.querySelector('#notifications a[data-unread]'));
  assert.equal(await bell(p), 0);
  assert.deepEqual(o.errors, []);
  assert.deepEqual(tc.errors, []);
});
