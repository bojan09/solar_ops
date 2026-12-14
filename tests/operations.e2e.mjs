// End-to-end: faults → work order → technician completes → owner closes (phase 3a). Needs `npm run build` and E2E_PW;
// run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3112; const BASE = `http://localhost:${PORT}`;
const local = (u) => u.replace(/^https?:\/\/[^/]+/, BASE);
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('technician reports, owner creates and assigns, technician completes, owner closes', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Операции ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'OP01'); await p.fill('#f-name', 'Оперативна'); await p.fill('#f-dc_kwp', '500');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\?created=1$/);
  for (const [k, v] of [['blocks', '0'], ['inverters', '2'], ['mppts', '0'], ['strings', '2'], ['modules', '20']]) await p.fill(`#g-${k}`, v);
  await p.fill('#g-kwp', '110');
  await p.click('button:has-text("Создај")');
  await p.waitForSelector('text=Создадени се');

  // Technician joins.
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test'); const t = tc.page;
  await t.goto(local(link));
  await t.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');

  // Technician reports a critical fault from the inverter position.
  await t.goto(local(`${org}/plants`));
  await t.click('a:has-text("Оперативна")');
  await t.click('a:has-text("OP01-INV01")');
  await t.waitForURL(/\/positions\//);
  await t.click('summary:has-text("Пријави дефект")');
  await t.fill('#rf-title', 'Инверторот е исклучен');
  await t.selectOption('#rf-sev', 'critical');
  await t.click('form:has(#rf-title) button[type="submit"]');
  await t.waitForSelector('text=Дефектот е пријавен.');
  assert.equal(await t.locator('summary:has-text("Нов налог")').count(), 0, 'technician cannot create work orders');

  // Owner turns it into a work order for the technician.
  await p.goto(`${org}/faults`);
  await p.click('a:has-text("Инверторот е исклучен")');
  await p.selectOption('#wo-ass', { label: 'E2E Техничар' });
  await p.click('form:has(#wo-title) button[type="submit"]');
  await p.waitForURL(/\/work-orders\/[0-9a-f-]{36}\?ook=created$/);
  const woUrl = p.url().replace(/\?.*$/, '');
  assert.ok(await p.isVisible('text=WO-000001'));
  assert.ok(await p.isVisible('text=/ден\\. за 3 дена застој/'), 'owner sees the loss in денари');
  assert.ok(await p.isVisible('.badge:has-text("Доделен")'));
  assert.ok(await p.locator('.badge:has-text("Висок"), .badge:has-text("Критичен")').count() > 0, 'critical fault → at least high priority');

  // Technician: on the home screen, accepts, starts, comments, completes.
  await t.goto(local(org));
  await t.waitForSelector('section[aria-labelledby="mine-h"] ul >> text=Инверторот е исклучен');
  await t.goto(local(woUrl));
  // Money is for Owners only: the technician sees the energy estimate, never денари.
  assert.ok(await t.isVisible('text=/kWh за 3 дена застој/'));
  assert.ok(!(await t.content()).includes('ден.'), 'technician sees no денари');
  await t.click('button:has-text("Прифати")');
  await t.waitForSelector('.badge:has-text("Прифатен")');
  await t.click('button:has-text("Започни")');
  await t.waitForSelector('.badge:has-text("Во тек")');
  await t.fill('#wo-c', 'Пристигнав, проверувам.');
  await t.click('form:has(#wo-c) button[type="submit"]');
  await t.waitForSelector('text=Коментарот е додаден.');
  await t.fill('#wo-done', 'Заменет осигурувач на DC страна, проверени се врските и инверторот повторно работи.');
  await t.click('form:has(#wo-done) button[type="submit"]');
  await t.waitForSelector('.badge:has-text("Завршен")');
  assert.equal(await t.locator('button:has-text("Затвори (проверено)")').count(), 0, 'technician cannot close');

  // Owner closes; the fault becomes resolved.
  await p.goto(woUrl);
  await p.click('button:has-text("Затвори (проверено)")');
  await p.waitForSelector('.badge:has-text("Затворен")');
  assert.ok(await p.isVisible('.badge:has-text("Решен")'), 'linked fault resolved');
  assert.equal(await p.locator('#tl-h ~ ol > li').count(), 6, 'created, accepted, started, comment, completed, closed');

  for (const x of [o, tc]) { assert.deepEqual(x.errors, []); await x.ctx.close(); }
});
