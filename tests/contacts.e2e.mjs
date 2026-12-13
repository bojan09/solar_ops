// End-to-end: contacts (phase 2d). Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3111; const BASE = `http://localhost:${PORT}`;
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('owner adds contacts; plant page lists emergency first; technician reads only', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test');
  const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Контакти ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  const urls = [];
  for (const [code, name] of [['K1', 'Куманово'], ['K2', 'Кочани']]) {
    await p.goto(`${org}/plants/new`);
    await p.fill('#f-code', code); await p.fill('#f-name', name);
    await p.click('button[type="submit"]:has-text("Зачувај")');
    await p.waitForURL(/\?created=1$/);
    urls.push(p.url().replace(/\?.*$/, ''));
  }
  const [k1, k2] = urls;

  await p.goto(`${org}/contacts`);
  // Bad phone is refused with a clear message.
  await p.fill('#ct-name', 'Сервис'); await p.fill('#ct-phone', 'abc');
  await p.click('form:has(#ct-name) button[type="submit"]');
  await p.waitForSelector('text=Телефонот не е важечки.');
  // Landowner for K2 only, then an emergency number for all plants.
  await p.selectOption('#ct-kind', 'landowner');
  await p.fill('#ct-name', 'Сопственик на парцела'); await p.fill('#ct-phone', '+389 75 000 500');
  await p.check('input[name="scope"][value="some"]');
  await p.check('label:has-text("Кочани") input[name="plant_ids"]');
  await p.click('form:has(#ct-name) button[type="submit"]');
  await p.waitForSelector('text=Контактот е додаден.');
  await p.click('summary:has-text("Нов контакт")');
  await p.selectOption('#ct-kind', 'emergency');
  await p.fill('#ct-name', 'Противпожарна служба'); await p.fill('#ct-phone', '193'); await p.check('#ct-name >> xpath=ancestor::form//input[@name="emergency"]');
  await p.click('form:has(#ct-name) button[type="submit"]');
  await p.waitForSelector('text=Контактот е додаден.');

  // K1 shows only the emergency number (with a tel: link); the landowner belongs to K2.
  await p.goto(k1);
  const section = p.locator('section[aria-labelledby="pc-h"]');
  assert.ok(await section.locator('text=Противпожарна служба').isVisible());
  assert.equal(await section.locator('text=Сопственик на парцела').count(), 0);
  assert.equal(await section.locator('a[href="tel:193"]').count(), 1);
  await p.goto(k2);
  assert.ok(await p.locator('section[aria-labelledby="pc-h"] >> text=Сопственик на парцела').isVisible(), 'landowner on K2');

  // Technician sees contacts but no edit controls.
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test');
  await tc.page.goto(link.replace(/^https?:\/\/[^/]+/, BASE));
  await tc.page.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');
  await tc.page.goto(`${org}/contacts`.replace(/^https?:\/\/[^/]+/, BASE));
  assert.ok(await tc.page.isVisible('text=Противпожарна служба'));
  assert.equal(await tc.page.locator('summary:has-text("Уреди")').count(), 0);
  assert.equal(await tc.page.locator('summary:has-text("Нов контакт")').count(), 0);
  for (const x of [o, tc]) { assert.deepEqual(x.errors, []); await x.ctx.close(); }
});
