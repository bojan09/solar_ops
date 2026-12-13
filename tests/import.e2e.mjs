// End-to-end: spreadsheet import (phase 2c) — Macedonian CSV structure with a title line, FusionSolar-style .xlsx units,
// re-import creates nothing twice. Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3110; const BASE = `http://localhost:${PORT}`;
const fx = (n) => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('owner imports structure (CSV) and units (FusionSolar xlsx); re-import is idempotent', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test');
  const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Увоз ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/catalog`);
  await p.selectOption('#m-type', { label: 'Инвертор' });
  await p.fill('#m-man', 'Huawei'); await p.fill('#m-model', 'SUN2000-100KTL'); await p.fill('#m-ratedKw', '100'); await p.fill('#m-mppts', '10');
  await p.click('form:has(#m-man) button[type="submit"]');
  await p.waitForSelector('text=Huawei SUN2000-100KTL');
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'ST01'); await p.fill('#f-name', 'Штип');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\/plants\/[0-9a-f-]{36}\?created=1$/);
  const plantUrl = p.url().replace(/\?.*$/, '');

  // Structure from a semicolon CSV with a title line; one bad row is shown and skipped.
  await p.goto(`${plantUrl}/import`);
  await p.setInputFiles('#imp-file', fx('structure-mk.csv'));
  await p.waitForSelector('text=4 исправни');
  assert.ok(await p.isVisible('text=панели: цел број 1–200'));
  assert.equal(await p.inputValue('#map-inverter'), '1');
  await p.click('button:has-text("Увези 4 реда")');
  await p.waitForSelector('text=Увозот е завршен');
  assert.ok(await p.isVisible('text=Создадени позиции: 10, изменети: 0.'), 'block + 2 inverters + 3 MPPTs + 4 strings');
  // Same file again: nothing new.
  await p.click('button:has-text("Увези друга датотека")');
  await p.setInputFiles('#imp-file', fx('structure-mk.csv'));
  await p.click('button:has-text("Увези 4 реда")');
  await p.waitForSelector('text=Создадени позиции: 0, изменети: 0.');

  // Units from a FusionSolar-style xlsx: recognised, the logger row has an unknown model and is skipped.
  await p.click('button:has-text("Увези друга датотека")');
  await p.setInputFiles('#imp-file', fx('fusionsolar-devices.xlsx'));
  await p.waitForSelector('text=Препознаена е листа на уреди од FusionSolar.');
  await p.waitForSelector('text=2 исправни');
  assert.ok(await p.isVisible('text=моделот го нема во каталогот'));
  await p.click('button:has-text("Увези 2 реда")');
  await p.waitForSelector('text=Нови уреди: 2, веќе постоечки: 0, монтирани: 0.');

  // Plant shows the imported structure; the units are in the equipment list.
  await p.goto(plantUrl);
  assert.ok(await p.isVisible('text=ST01-A-INV02'));
  assert.ok(await p.isVisible('#structure >> text=88'), '4 strings × 22 panels');
  await p.goto(`${org}/equipment`);
  assert.ok(await p.isVisible('text=HV-F001'));
  assert.deepEqual(o.errors, []);
  await o.ctx.close();
});
