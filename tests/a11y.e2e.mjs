// Accessibility: axe-core (WCAG 2.1 A/AA rules) on every main page, desktop and phone, signed out and as Owner.
// Fails on "serious" and "critical" findings; "moderate"/"minor" ones are printed. Set A11Y_ALL=1 to fail on all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium, startServer, as } from './helpers.mjs';

const require = createRequire(import.meta.url);
const AXE = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PORT = 3115; const BASE = `http://localhost:${PORT}`;
const PHONE = { width: 390, height: 844 };
const DESK = { width: 1280, height: 900 };
// Desktop in both themes, phone in light.
const RUNS = [{ viewport: DESK, colorScheme: 'light' }, { viewport: DESK, colorScheme: 'dark' }, { viewport: PHONE, colorScheme: 'light' }];
let server; let browser;

test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

async function audit(page, url, label) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(AXE);
  const res = await page.evaluate(async () => {
    const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
  });
  return res.map((v) => ({ ...v, page: label }));
}

const fails = (vs) => vs.filter((v) => process.env.A11Y_ALL || v.impact === 'serious' || v.impact === 'critical');
const show = (vs) => vs.map((v) => `${v.page} · ${v.impact} · ${v.id}: ${v.help} → ${v.nodes.join(' | ')}`).join('\n');

test('axe: public pages, desktop and phone', async () => {
  const all = [];
  for (const { viewport, colorScheme } of RUNS) {
    // Reduced motion: scroll-reveal content is then at its final opacity, so contrast is measured as people read it.
    const ctx = await browser.newContext({ viewport, colorScheme, reducedMotion: 'reduce' }); const page = await ctx.newPage();
    for (const p of ['/', '/sign-in', '/sign-up', '/privacy', '/terms', '/offline']) all.push(...await audit(page, BASE + p, `${p} @${viewport.width} ${colorScheme}`));
    await ctx.close();
  }
  if (all.length) console.log(show(all));
  assert.equal(fails(all).length, 0, show(fails(all)));
});

test('axe: company pages as Owner, desktop and phone', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test');
  const p = o.page;
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Пристапност ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();
  await p.goto(`${org}/plants/new`);
  await p.fill('#f-code', 'AX01'); await p.fill('#f-name', 'Пристапна'); await p.fill('#f-dc_kwp', '500');
  await p.click('button[type="submit"]:has-text("Зачувај")');
  await p.waitForURL(/\/plants\/[0-9a-f-]{36}(\?|$)/);
  const plant = p.url().split('?')[0];
  for (const [k, v] of [['blocks', '0'], ['inverters', '1'], ['mppts', '0'], ['strings', '1'], ['modules', '10']]) await p.fill(`#g-${k}`, v);
  await p.fill('#g-kwp', '50');
  await p.click('button:has-text("Создај")');
  await p.waitForSelector('a:has-text("AX01-INV01")');

  const pages = ['', '/work-orders', '/field', '/faults', '/alarms', '/production', '/plants', '/plants?view=map', '/plants/new',
    plant.slice(org.length), `${plant.slice(org.length)}/edit`, '/equipment', '/contacts', '/deadlines', '/scan', '/team', '/settings',
    '/notifications', '/more', '/help', '/help/field-mode', '/help?q=QR',
    '/academy', '/academy/owner', '/academy/owner/lesson/owner-1-setup.getting-started', '/academy/owner/test/owner-1-setup'];
  const all = [];
  for (const { viewport, colorScheme } of RUNS) {
    await p.setViewportSize(viewport);
    await p.emulateMedia({ reducedMotion: 'reduce', colorScheme });
    const tag = `@${viewport.width} ${colorScheme}`;
    for (const path of pages) all.push(...await audit(p, org + path, `${path || '/'} ${tag}`));
    all.push(...await audit(p, `${BASE}/app/account`, `/app/account ${tag}`));
  }
  assert.deepEqual(o.errors, []);
  if (all.length) console.log(show(all));
  assert.equal(fails(all).length, 0, show(fails(all)));
  await o.ctx.close();
});
