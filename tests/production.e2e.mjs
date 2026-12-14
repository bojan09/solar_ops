// End-to-end: production import (FusionSolar-style daily report), chart and table, manual day, re-import replaces;
// deadlines (add, window, done, show done); yield table in Settings; owner dashboard tiles.
// Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3115; const BASE = `http://localhost:${PORT}`;
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

// Calendar days in Skopje relative to today.
const skopjeToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Skopje' }).format(new Date());
const dayOffset = (n) => new Date(Date.parse(`${skopjeToday}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

test('production, deadlines, yield table and dashboard', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prod-'));
  const report = join(dir, 'plant-report.csv');
  writeFileSync(report, [
    'Plant report (daily)',
    'Statistical Period,Plant Name,Global Irradiation(kWh/m2),PV Yield(kWh),Total Yield(kWh)',
    `${dayOffset(-2)},PR01,3.1,100,9000`, `${dayOffset(-1)},PR01,3.2,200,9200`, `${skopjeToday},PR01,1.0,300,9500`,
    'Total,,,600,',
  ].join('\n'));

  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Производство ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'PR01'); await p.fill('#f-name', 'Производство'); await p.fill('#f-dc_kwp', '100');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\/plants\/[0-9a-f-]{36}\?created=1$/);

  // Empty production, then import: 3 days, the totals row skipped.
  await p.goto(`${org}/production`);
  await p.waitForSelector('text=Сè уште нема податоци за производство.');
  await p.click('a:has-text("Увези производство")');
  await p.waitForURL(/\/production\/import/);
  await p.setInputFiles('#pi-file', report);
  await p.waitForSelector('text=3 дена');
  assert.ok(await p.isVisible('text=1 се прескокнуваат'));
  assert.equal(await p.inputValue('#pi-unit'), 'kwh');
  await p.click('button:has-text("Увези 3 дена")');
  await p.waitForSelector('text=Увозот заврши');
  assert.match(await p.textContent('section[role="status"] p'), /Нови денови: 3 · заменети: 0/);

  // Last 30 days: 600 kWh for PR01; chart with a hover tooltip; table view.
  await p.goto(`${org}/production?period=last30`);
  const row = p.locator('tr:has(a:has-text("PR01"))');
  assert.match(await row.textContent(), /600/);
  assert.match(await row.textContent(), /3 \/ 30/);
  const chart = p.locator('svg[role="img"]');
  assert.ok(await chart.isVisible());
  await p.locator('svg[role="img"] rect[tabindex="0"]').last().hover();
  await p.waitForSelector('[role="status"]:has-text("300 kWh")');

  // Manual day, then re-import replaces the three days.
  await p.click('summary:has-text("Внеси ден")');
  await p.fill('#pd-day', dayOffset(-3)); await p.fill('#pd-kwh', '50');
  await p.click('form:has(#pd-kwh) button[type="submit"]');
  await p.waitForURL(/pk=saved/);
  assert.match(await p.locator('tr:has(a:has-text("PR01"))').textContent(), /650/);
  await p.goto(`${org}/production/import`);
  await p.setInputFiles('#pi-file', report);
  await p.click('button:has-text("Увези 3 дена")');
  await p.waitForSelector('text=Увозот заврши');
  assert.match(await p.textContent('section[role="status"] p'), /Нови денови: 0 · заменети: 3/);

  // Deadlines: add an insurance due in 10 days → "within 30 days"; mark done; it shows under done.
  await p.goto(`${org}/deadlines`);
  await p.waitForSelector('text=Нема рокови.');
  await p.selectOption('#dl-kind', 'insurance');
  await p.fill('#dl-title', 'Осигурување PR01'); await p.fill('#dl-due', dayOffset(10));
  await p.click('form:has(#dl-title) button[type="submit"]');
  await p.waitForURL(/dk=created/);
  assert.ok(await p.isVisible('section:has(h2:has-text("Во 30 дена")) li:has-text("Осигурување PR01")'));
  assert.ok(await p.isVisible('text=уште 10 дена'));

  // Dashboard: production tile and the upcoming deadlines list.
  await p.goto(org);
  const prodTile = p.locator('a:has-text("Производство овој месец")');
  assert.ok(await prodTile.isVisible());
  assert.ok(await p.isVisible('section[aria-labelledby="dl-h"] li:has-text("Осигурување PR01") >> text=за 10 дена'));

  await p.goto(`${org}/deadlines`);
  await p.click('li:has-text("Осигурување PR01") button:has-text("Завршено")');
  await p.waitForURL(/dk=updated/);
  await p.waitForSelector('text=Нема рокови.');
  await p.click('a:has-text("Прикажи завршени")');
  await p.waitForSelector('section:has(h2:has-text("Завршени")) li:has-text("Осигурување PR01")');

  // Yield table: change December, saved; a bad value is refused.
  await p.goto(`${org}/settings`);
  await p.fill('#y11', '1,5');
  await p.click('form:has(#y11) button[type="submit"]');
  await p.waitForURL(/ook=updated/);
  assert.equal(await p.inputValue('#y11'), '1,5');
  await p.fill('#y0', '40');
  await p.click('form:has(#y0) button[type="submit"]');
  await p.waitForURL(/oe=yield_table/);
  assert.deepEqual(o.errors, []);
});
