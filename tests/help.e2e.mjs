// End-to-end: help ("Како функционира"). Articles by role, search, the "?" button opens the article for the current
// screen (owner and technician get their own work-order article), owner-only articles are refused to technicians,
// English text, and the article renders steps and related links.
// Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as, isNotFound } from './helpers.mjs';

const PORT = 3127; const BASE = `http://localhost:${PORT}`;
const local = (u) => u.replace(/^https?:\/\/[^/]+/, BASE);
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('help: articles by role, search, context button, access', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Помош ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();

  // Help home: groups and owner-only articles for the owner.
  await p.click('aside a[href$="/help"]:has-text("Помош")');
  await p.waitForURL(/\/help$/);
  assert.ok(await p.isVisible('h1:has-text("Помош")'));
  assert.ok(await p.isVisible('h2:has-text("Почеток")'));
  assert.ok(await p.isVisible('a:has-text("Тим и покани")'));
  assert.ok(await p.isVisible('a:has-text("Поставки (сопственик)")'));

  // Search (server-side): finds the QR article; nonsense finds nothing.
  await p.fill('#help-q', 'qr налепници');
  await p.click('form[role="search"] button[type="submit"]');
  await p.waitForURL(/\?q=/);
  assert.ok(await p.isVisible('a:has-text("Опрема и QR кодови")'));
  await p.goto(`${org}/help?q=zzzqqq`);
  assert.ok(await p.isVisible('text=Ништо не е пронајдено.'));

  // Article: steps, tip, related, print.
  await p.goto(`${org}/help/plants`);
  assert.ok(await p.isVisible('h1:has-text("Централи")'));
  assert.ok(await p.locator('article ol li').count() >= 3, 'numbered steps');
  assert.ok(await p.isVisible('h2:has-text("Поврзани написи")'));
  assert.ok(await p.isVisible('button:has-text("Печати / PDF")'));

  // "?" on the work-orders screen → the owner's work-order article.
  await p.goto(`${org}/work-orders`);
  await p.click('aside a[aria-label="Помош за оваа страница"]');
  await p.waitForURL(/\/help\/work-orders$/);
  assert.ok(await p.isVisible('h1:has-text("Работни налози (сопственик)")'));

  // Technician joins.
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test'); const t = tc.page;
  await t.goto(local(link)); await t.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');

  // Technician: own articles, "?" on work orders → their own article, owner-only article refused.
  await t.goto(local(`${org}/help`));
  assert.ok(await t.isVisible('a:has-text("Теренски режим (без интернет)")'));
  assert.ok(!(await t.isVisible('a:has-text("Тим и покани")')), 'technician does not see owner-only articles');
  await t.goto(local(`${org}/work-orders`));
  await t.click('aside a[aria-label="Помош за оваа страница"]');
  await t.waitForURL(/\/help\/my-work-orders$/);
  assert.ok(await t.isVisible('h1:has-text("Мои налози (техничар)")'));
  assert.ok(await isNotFound(t, await t.goto(local(`${org}/help/settings`))));

  // English.
  const oe = await as(browser, 'e2e-owner@solarops.test', { lang: 'en' });
  await oe.page.goto(`${org}/help/field-mode`);
  assert.ok(await oe.page.isVisible('h1:has-text("Field mode (offline)")'));
  assert.deepEqual([...o.errors, ...tc.errors, ...oe.errors], []);
});
