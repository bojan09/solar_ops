// End-to-end: field mode offline. The technician opens field mode online (snapshot + service worker cache), goes
// offline, reloads (page served by the service worker), accepts and starts a work order, comments, adds a photo and
// reports a critical fault – all queued. Meanwhile the owner cancels a second work order the technician also started
// offline. Back online: the queue is sent once, the cancelled order comes back as a conflict, the owner sees the
// changes with the phone time. Sign-out clears the phone's offline store. Needs `npm run build` and E2E_PW.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3118; const BASE = `http://localhost:${PORT}`;
const fx = (n) => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));
const local = (u) => u.replace(/^https?:\/\/[^/]+/, BASE);
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

async function newOrder(p, org, title) {
  await p.goto(`${org}/work-orders`);
  await p.click('summary:has-text("Нов налог")');
  await p.fill('#wo-title', title);
  await p.selectOption('#wo-ass', { label: 'E2E Техничар' });
  await p.click('form:has(#wo-title) button[type="submit"]');
  await p.waitForURL(/\/work-orders\/[0-9a-f-]{36}\?ook=created$/);
  return p.url().replace(/\?.*$/, '');
}

test('field mode works offline and syncs with conflicts', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Офлајн ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'OF01'); await p.fill('#f-name', 'Офлајн'); await p.fill('#f-dc_kwp', '100');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\?created=1$/);
  for (const [k, v] of [['blocks', '0'], ['inverters', '1'], ['mppts', '0'], ['strings', '1'], ['modules', '20']]) await p.fill(`#g-${k}`, v);
  await p.click('button:has-text("Создај")');
  await p.waitForSelector('text=Создадени се');
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test', { viewport: { width: 390, height: 844 } }); const t = tc.page;
  await t.goto(local(link)); await t.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');
  const wo1 = await newOrder(p, org, 'Миење на панели');
  const wo2 = await newOrder(p, org, 'Преглед на ограда');

  // Technician: field mode online → snapshot saved, service worker installed and controlling, page cached.
  const field = local(`${org}/field`);
  await t.goto(field);
  await t.waitForSelector('#field-orders li[data-order="WO-000001"]');
  await t.evaluate(() => navigator.serviceWorker.ready);
  await t.reload();
  await t.waitForFunction(() => !!navigator.serviceWorker.controller);
  await t.waitForSelector('#field-orders li[data-order="WO-000002"]');
  await t.reload(); // a navigation under the controlling worker stores the page for offline use
  await t.waitForSelector('#field-orders li');

  // Offline: reload works (served by the service worker), data from IndexedDB.
  await tc.ctx.setOffline(true);
  await t.reload();
  await t.waitForSelector('text=Без интернет');
  await t.waitForSelector('#field-orders li[data-order="WO-000001"]');
  const o1 = t.locator('#field-orders li[data-order="WO-000001"]');
  await o1.locator('button[aria-expanded]').click();
  await o1.locator('button:has-text("Прифати")').click();
  await t.waitForSelector('text=Зачувано. Ќе се испрати кога ќе има врска.');
  await o1.locator('[data-testid="status"]:text-is("Прифатен")').waitFor();
  await o1.locator('button:has-text("Започни")').click();
  await o1.locator('[data-testid="status"]:text-is("Во тек")').waitFor();
  await o1.locator('input[placeholder="Белешка за налогот…"]').fill('Пристигнав на локација без сигнал.');
  await o1.locator('button:has-text("Додај")').click();
  await o1.locator('input[type="file"]').setInputFiles(fx('panel-photo.jpg'));
  await t.waitForSelector('text=Фотографијата е зачувана за испраќање.');
  const o2 = t.locator('#field-orders li[data-order="WO-000002"]');
  await o2.locator('button[aria-expanded]').click();
  await o2.locator('button:has-text("Започни")').click();
  await o2.locator('[data-testid="status"]:text-is("Во тек")').waitFor();
  await t.click('summary:has-text("Пријави дефект")');
  await t.fill('#fx-pos', 'of01-inv01'); await t.fill('#fx-title', 'Инверторот не работи');
  await t.selectOption('#fx-sev', 'critical');
  await t.click('form:has(#fx-title) button[type="submit"]');
  await t.waitForFunction(() => document.querySelector('[data-testid="pending"]')?.textContent?.startsWith('6'));

  // Owner (online) cancels WO-000002 meanwhile.
  await p.goto(wo2);
  await p.click('button:has-text("Откажи налог")');
  await p.waitForURL(/ook=updated/);

  // Back online: sent once; WO-000002 is a conflict; WO-000001 is in progress on the server.
  await tc.ctx.setOffline(false);
  await t.evaluate(() => window.dispatchEvent(new Event('online')));
  await t.waitForSelector('text=Сè е испратено.', { timeout: 30000 });
  await t.waitForSelector('text=1 за проверка');
  assert.ok(await t.isVisible('text=Налогот во меѓувреме е „Откажан“. Вашата промена не е применета.'));
  assert.equal(await t.locator('button:has-text("Примени пак")').count(), 0, 'cannot start a cancelled order again');
  await t.click('button:has-text("Отфрли")');
  await t.waitForSelector('text=1 за проверка', { state: 'detached' });

  await p.goto(wo1);
  assert.ok(await p.isVisible('.badge:has-text("Во тек")'));
  assert.ok(await p.isVisible('text=Пристигнав на локација без сигнал.'));
  await p.waitForSelector('section[aria-labelledby^="att-"] img');
  await p.goto(`${org}/faults`);
  assert.ok(await p.isVisible('li:has-text("Инверторот не работи")'));
  assert.equal(await p.locator('li:has-text("Инверторот не работи")').count(), 1, 'fault sent once');

  // Sign-out clears the offline store.
  await t.goto(local(`${org}/more`));
  await t.locator('button:has-text("Одјава"):visible').click();
  await t.waitForURL((u) => !u.searchParams.has('signed_out') && u.pathname === '/', { timeout: 15000 });
  await t.waitForFunction(async () => !(await indexedDB.databases()).some((d) => d.name === 'solarops'));
  assert.deepEqual(tc.errors, []);
  assert.deepEqual(o.errors, []);
});
