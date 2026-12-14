// End-to-end: plants (phase 2a). Needs `npm run build` and E2E_PW (see tests/helpers.mjs and tenancy.e2e.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as, isNotFound } from './helpers.mjs';

const PORT = 3108; const BASE = `http://localhost:${PORT}`;
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('owner creates, maps, edits and deletes a plant; technician reads only', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test');
  await o.page.goto(`${BASE}/app?new=1`);
  await o.page.fill('#name', 'E2E Централи ДООЕЛ');
  await o.page.click('form:has(#name) button[type="submit"]');
  await o.page.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = o.page.url();

  // Empty state → new plant with pasted coordinates.
  await o.page.click('a[href$="/plants"]:visible');
  await o.page.waitForSelector('text=Додадете ја првата централа');
  await o.page.click('main a[href$="/plants/new"] >> nth=0');
  await o.page.fill('#f-code', 'sk01');
  await o.page.fill('#f-name', 'Скопје – Илинден');
  await o.page.fill('#f-city', 'Скопје');
  await o.page.fill('#loc-paste', 'https://www.google.com/maps/@41.994,21.566,15z');
  await o.page.click('button:has-text("Користи")');
  await o.page.waitForSelector('text=41.994000, 21.566000');
  await o.page.fill('#f-dc_kwp', '2400,5');
  await o.page.click('button[type="submit"]:has-text("Зачувај")');
  await o.page.waitForURL(/\/plants\/[0-9a-f-]{36}\?created=1$/);
  const plantUrl = o.page.url().replace(/\?.*$/, '');
  assert.ok(await o.page.isVisible('h1:has-text("Скопје – Илинден")'));
  assert.ok(await o.page.isVisible('text=2.400,5 kWp'));
  await o.page.waitForSelector('.so-pin-label:has-text("SK01")');

  // Duplicate code is refused, typed values are kept.
  await o.page.goto(`${org}/plants/new`);
  await o.page.fill('#f-code', 'SK01');
  await o.page.fill('#f-name', 'Дупликат');
  await o.page.click('button[type="submit"]:has-text("Зачувај")');
  await o.page.waitForSelector('text=Веќе постои централа со овој код.');
  assert.equal(await o.page.inputValue('#f-name'), 'Дупликат');

  // List and map views.
  await o.page.goto(`${org}/plants`);
  assert.ok(await o.page.isVisible('a:has-text("Скопје – Илинден")'));
  await o.page.goto(`${org}/plants?view=map`);
  await o.page.waitForSelector('.so-pin-label:has-text("SK01")');

  // Edit.
  await o.page.goto(`${plantUrl}/edit`);
  await o.page.selectOption('#f-status', 'limited');
  await o.page.click('button[type="submit"]:has-text("Зачувај")');
  await o.page.waitForURL(/\?saved=1$/);
  assert.ok(await o.page.isVisible('.badge:has-text("Ограничено")'));

  // Technician joins and can only read.
  await o.page.goto(`${org}/team`);
  await o.page.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await o.page.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test');
  await tc.page.goto(link.replace(/^https?:\/\/[^/]+/, BASE));
  await tc.page.click('button:has-text("Прифати ја поканата")');
  await o.page.goto(`${org}/team`);
  await o.page.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await o.page.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');
  await tc.page.goto(plantUrl.replace(/^https?:\/\/[^/]+/, BASE));
  assert.ok(await tc.page.isVisible('h1:has-text("Скопје – Илинден")'));
  assert.equal(await tc.page.locator('a:has-text("Уреди")').count(), 0);
  assert.ok(await isNotFound(tc.page, await tc.page.goto(`${plantUrl}/edit`.replace(/^https?:\/\/[^/]+/, BASE))));
  assert.ok(!(await tc.page.isVisible('#f-code')), 'technician gets no edit form');
  assert.ok(await isNotFound(tc.page, await tc.page.goto(`${org}/plants/new`.replace(/^https?:\/\/[^/]+/, BASE))));
  assert.ok(!(await tc.page.isVisible('#f-code')), 'technician gets no new-plant form');

  // Delete needs the code.
  await o.page.goto(`${plantUrl}#delete`);
  await o.page.click('#delete summary');
  await o.page.fill('#delete input[name="confirm"]', 'XX');
  await o.page.click('#delete button[type="submit"]');
  await o.page.waitForSelector('text=Кодот не се совпаѓа.');
  await o.page.fill('#delete input[name="confirm"]', 'sk01');
  await o.page.click('#delete button[type="submit"]');
  await o.page.waitForURL(/\/plants\?deleted=1$/);

  for (const x of [o, tc]) { assert.deepEqual(x.errors, []); await x.ctx.close(); }
});
