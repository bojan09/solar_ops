// End-to-end: alarm import from a FusionSolar-style export → faults and review list; re-import is idempotent; owner
// links an unknown device, raises a fault from a waiting alarm, dismisses one, and changes the auto-fault levels.
// Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3114; const BASE = `http://localhost:${PORT}`;
const fx = (n) => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('alarm import, review and settings', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Аларми ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();

  // Inverter model, plant with two inverters, unit HW-A1 installed on the first.
  await p.goto(`${org}/catalog`);
  await p.selectOption('#m-type', { label: 'Инвертор' });
  await p.fill('#m-man', 'Huawei'); await p.fill('#m-model', 'SUN2000-50'); await p.fill('#m-ratedKw', '50'); await p.fill('#m-mppts', '4');
  await p.click('form:has(#m-man) button[type="submit"]');
  await p.waitForSelector('text=Huawei SUN2000-50');
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'AL01'); await p.fill('#f-name', 'Аларми');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\/plants\/[0-9a-f-]{36}\?created=1$/);
  for (const [k, v] of [['blocks', '0'], ['inverters', '2'], ['mppts', '1'], ['strings', '1'], ['modules', '20']]) await p.fill(`#g-${k}`, v);
  await p.click('button:has-text("Создај")');
  await p.waitForSelector('text=Создадени се');
  await p.click('a:has-text("AL01-INV01")');
  await p.waitForURL(/\/positions\//);
  await p.click('summary:has-text("Нов уред")');
  await p.fill('#u-serial', 'HW-A1');
  await p.click('form:has(#u-serial) button[type="submit"]');
  await p.waitForSelector('text=Уредот е монтиран.');

  // Empty state, then import: 4 good rows, 1 bad time.
  await p.goto(`${org}/alarms`);
  await p.waitForSelector('text=Сè уште нема аларми.');
  await p.click('a:has-text("Увези аларми")');
  await p.waitForURL(/\/alarms\/import$/);
  await p.setInputFiles('#alm-file', fx('fusionsolar-alarms.csv'));
  await p.waitForSelector('text=FusionSolar');
  await p.waitForSelector('text=4 редови');
  assert.ok(await p.isVisible('text=1 со грешка'));
  assert.ok(await p.isVisible('text=2026-12-01 09:00'), 'local plant time shown');
  await p.click('button:has-text("Увези 4 аларми")');
  await p.waitForSelector('text=Увозот заврши');
  const line = await p.textContent('section[role="status"] p');
  assert.match(line, /Нови: 4 · дефекти: 1 · поврзани со постоечки дефект: 1 · за преглед: 2/);
  assert.ok(await p.isVisible('text=1 аларми се од уред'));

  // Same file again: nothing new.
  await p.click('button:has-text("Увези уште еден")');
  await p.setInputFiles('#alm-file', fx('fusionsolar-alarms.csv'));
  await p.click('button:has-text("Увези 4 аларми")');
  await p.waitForSelector('text=Увозот заврши');
  assert.match(await p.textContent('section[role="status"] p'), /Нови: 0 .* дупликати: 4/);

  // The critical alarm became one fault, dated when the alarm occurred.
  await p.goto(`${org}/faults`);
  assert.equal(await p.locator('li:has-text("Grid loss")').count(), 1);

  // Review list: unknown device waits; link it, raise a fault from the fan alarm, dismiss the linked one.
  await p.goto(`${org}/alarms`);
  assert.equal(await p.locator('#alarms > li').count(), 2);
  const unk = p.locator('#alarms > li:has-text("High string input voltage")');
  assert.ok(await unk.locator('text=Непознат уред').isVisible());
  await unk.locator('summary:has-text("Поврзи со уред")').click();
  const inv1 = await unk.locator('select[name="positionId"] option', { hasText: 'AL01-INV01' }).getAttribute('value');
  await unk.locator('select[name="positionId"]').selectOption(inv1);
  await unk.locator('form button:has-text("Поврзи со уред")').click();
  await p.waitForSelector('text=Алармот е поврзан со уредот.');
  await p.locator('#alarms > li:has-text("External fan abnormal") button:has-text("Направи дефект")').click();
  await p.waitForSelector('text=Дефектот е направен.');
  const hs = p.locator('#alarms > li:has-text("High string input voltage")');
  await hs.locator('summary:has-text("Отфрли")').click();
  await hs.locator('input[name="reason"]').fill('Тест на мрежата');
  await hs.locator('form button:has-text("Отфрли")').click();
  await p.waitForSelector('text=Алармот е отфрлен.');
  assert.equal(await p.locator('#alarms > li').count(), 0);
  await p.goto(`${org}/alarms?v=all`);
  assert.equal(await p.locator('#alarms > li').count(), 4);
  assert.equal(await p.locator('#alarms > li:has-text("Отфрлен")').count(), 1);

  // Settings: only critical alarms become faults.
  await p.goto(`${org}/settings`);
  await p.uncheck('input[name="levels"][value="major"]');
  await p.click('form:has(input[name="levels"]) button[type="submit"]');
  await p.waitForURL(/ook=updated/);
  assert.equal(await p.isChecked('input[name="levels"][value="major"]'), false);
  assert.equal(await p.isChecked('input[name="levels"][value="critical"]'), true);
  assert.deepEqual(o.errors, []);
});
