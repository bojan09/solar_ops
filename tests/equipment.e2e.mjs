// End-to-end: structure, catalogue, units, install / swap with history (phase 2b). Needs `npm run build` and E2E_PW.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3109; const BASE = `http://localhost:${PORT}`;
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('owner builds structure, installs and swaps units; technician reads only', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test');
  const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Опрема ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();

  // Catalogue: a panel model and an inverter model.
  await p.goto(`${org}/catalog`);
  await p.selectOption('#m-type', { label: 'Фотонапонски модул' });
  await p.fill('#m-man', 'JA Solar'); await p.fill('#m-model', 'JAM72S30-550'); await p.fill('#m-wp', '550');
  await p.click('form:has(#m-man) button[type="submit"]');
  await p.waitForSelector('text=JA Solar JAM72S30-550');
  await p.click('summary:has-text("Нов модел")');
  await p.selectOption('#m-type', { label: 'Инвертор' });
  await p.fill('#m-man', 'Huawei'); await p.fill('#m-model', 'SUN2000-100KTL'); await p.fill('#m-ratedKw', '100'); await p.fill('#m-mppts', '10'); await p.fill('#m-wy', '10');
  await p.click('form:has(#m-man) button[type="submit"]');
  await p.waitForSelector('text=Huawei SUN2000-100KTL');

  // Plant + generated structure: 2 blocks × 2 inverters × 2 MPPT × 2 strings × 20 panels.
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'ST01'); await p.fill('#f-name', 'Штип');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\/plants\/[0-9a-f-]{36}\?created=1$/);
  const plantUrl = p.url().replace(/\?.*$/, '');
  for (const [k, v] of [['blocks', '2'], ['inverters', '2'], ['mppts', '2'], ['strings', '2'], ['modules', '20']]) await p.fill(`#g-${k}`, v);
  await p.waitForSelector('text=Ќе се создадат 30 позиции.');
  await p.click('button:has-text("Создај")');
  await p.waitForSelector('text=Создадени се 30 позиции.');
  assert.ok(await p.isVisible('text=320'), 'panel total');           // 4 inverters × 4 strings × 20 panels
  assert.ok(await p.isVisible('text=176 kWp'), 'dc from structure'); // 320 × 0.55

  // Inverter position: install a new unit, then swap in a spare; history keeps both.
  await p.click('a:has-text("ST01-A-INV01")');
  await p.waitForURL(/\/positions\//);
  const posUrl = p.url();
  await p.click('summary:has-text("Нов уред")');
  await p.fill('#u-serial', 'HV-0001');
  await p.click('form:has(#u-serial) button[type="submit"]');
  await p.waitForSelector('text=Уредот е монтиран.');
  await p.goto(`${org}/equipment`);
  await p.click('summary:has-text("Нов уред")');
  await p.selectOption('#u-model', { label: 'Huawei SUN2000-100KTL' });
  await p.fill('#u-serial', 'HV-0002');
  await p.click('form:has(#u-serial) button[type="submit"]');
  await p.waitForURL(/\/equipment\/[0-9a-f-]{36}\?ok=created$/);
  await p.goto(posUrl);
  await p.click('summary:has-text("Уред од залиха")');
  await p.selectOption('#i-unit', { label: 'Huawei SUN2000-100KTL · HV-0002' });
  await p.selectOption('#i-disp', 'rma');
  await p.click('form:has(#i-unit) button[type="submit"]');
  await p.waitForSelector('text=Уредот е монтиран.');
  assert.equal(await p.locator('#hist-h + ol > li').count(), 2);
  assert.ok(await p.isVisible('#hist-h + ol >> text=На поправка / RMA'));

  // Unit page: QR and history.
  await p.click('#cur-h ~ a');
  await p.waitForURL(/\/equipment\/[0-9a-f-]{36}$/);
  assert.ok(await p.isVisible('[aria-label="QR код"] svg'));
  assert.ok(await p.isVisible('text=ST01-A-INV01'));

  // Technician: reads the plant and position, no install controls; equipment list visible.
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test');
  await tc.page.goto(link.replace(/^https?:\/\/[^/]+/, BASE));
  await tc.page.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');
  await tc.page.goto(plantUrl.replace(/^https?:\/\/[^/]+/, BASE));
  assert.ok(await tc.page.isVisible('text=ST01-A-INV01'));
  assert.equal(await tc.page.locator('text=Создај структура').count(), 0);
  await tc.page.goto(posUrl.replace(/^https?:\/\/[^/]+/, BASE));
  assert.ok(await tc.page.isVisible('text=HV-0002'));
  assert.equal(await tc.page.locator('summary:has-text("Уред од залиха")').count(), 0);
  assert.equal(await tc.page.locator('summary:has-text("Уреди позиција")').count(), 0);

  for (const x of [o, tc]) { assert.deepEqual(x.errors, []); await x.ctx.close(); }
});
