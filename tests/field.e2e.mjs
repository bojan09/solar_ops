// End-to-end: photos on a fault (owner + technician, delete), typed-code lookup and camera QR scan (fake camera video
// showing a unit's QR code → the unit opens). Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, startServer, as, sessionCookies, settle } from './helpers.mjs';

const PORT = 3113; const BASE = `http://localhost:${PORT}`;
const fx = (n) => fileURLToPath(new URL(`./fixtures/${n}`, import.meta.url));
const local = (u) => u.replace(/^https?:\/\/[^/]+/, BASE);
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

test('photos on a fault, code lookup and camera QR scan', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Терен ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/catalog`);
  await p.selectOption('#m-type', { label: 'Инвертор' });
  await p.fill('#m-man', 'Huawei'); await p.fill('#m-model', 'SUN2000-50'); await p.fill('#m-ratedKw', '50'); await p.fill('#m-mppts', '4');
  await p.click('form:has(#m-man) button[type="submit"]');
  await p.waitForSelector('text=Huawei SUN2000-50');
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'TR01'); await p.fill('#f-name', 'Терен');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\?created=1$/);
  await p.goto(`${org}/equipment`);
  await p.fill('#u-serial', 'QR-TEST-001');
  await p.click('form:has(#u-serial) button[type="submit"]');
  await p.waitForURL(/\/equipment\/[0-9a-f-]{36}\?ok=created$/);
  const unitUrl = p.url().replace(/\?.*$/, '');
  assert.ok(await p.isVisible('[aria-label="QR код"] svg'));

  // Owner reports a fault and attaches a photo; it shows as a thumbnail from the private bucket.
  await p.goto(`${org}/faults?report=1`);
  await p.fill('#rf-title', 'Скршен панел на ред 3');
  await p.click('form:has(#rf-title) button[type="submit"]');
  await p.waitForURL(/\/faults\/[0-9a-f-]{36}\?ook=reported$/);
  const faultUrl = p.url().replace(/\?.*$/, '');
  await p.setInputFiles('input[type="file"][id^="up-"]', fx('panel-photo.jpg'));
  await p.waitForSelector('section[aria-labelledby^="att-"] img');
  await p.waitForFunction(() => { const img = document.querySelector('section[aria-labelledby^="att-"] img'); return img && img.complete && img.naturalWidth > 0; }, null, { timeout: 15000 });

  // Technician joins, adds a second photo; owner deletes one.
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test'); const t = tc.page;
  await t.goto(local(link)); await t.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');
  await t.goto(local(faultUrl));
  await t.setInputFiles('input[type="file"][id^="up-"]', fx('panel-photo.jpg'));
  await t.waitForFunction(() => document.querySelectorAll('section[aria-labelledby^="att-"] img').length === 2);
  await p.goto(faultUrl);
  await p.locator('section[aria-labelledby^="att-"] li').first().hover();
  await p.locator('section[aria-labelledby^="att-"] li form button').first().click();
  await p.waitForFunction(() => document.querySelectorAll('section[aria-labelledby^="att-"] img').length === 1);

  // Typed serial → unit.
  await t.goto(local(`${org}/scan`));
  await t.fill('#sc-code', 'qr-test-001');
  await t.click('form:has(#sc-code) button[type="submit"]');
  await t.waitForURL(new RegExp(`${unitUrl.split('/').pop()}$`));

  // Camera: a fake camera shows the unit's QR code; scanning opens the unit.
  const dir = mkdtempSync(join(tmpdir(), 'qr-'));
  const video = join(dir, 'qr.y4m');
  execFileSync('node', [fx('make-qr-video.mjs'), local(unitUrl), video]);
  const cam = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] });
  const ctx = await cam.newContext({ permissions: ['camera'] });
  await ctx.addCookies([...(await sessionCookies('e2e-tech@solarops.test')), { name: 'lang', value: 'mk', domain: 'localhost', path: '/' }]);
  try {
    const s = settle(await ctx.newPage());
    await s.goto(local(`${org}/scan`));
    await s.click('button:has-text("Вклучи камера")');
    await s.waitForURL(new RegExp(`/equipment/${unitUrl.split('/').pop()}$`), { timeout: 20000 });
  } finally { await cam.close(); }

  for (const x of [o, tc]) { assert.deepEqual(x.errors, []); await x.ctx.close(); }
});
