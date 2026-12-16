// End-to-end: practice company. From the Academy an Owner creates a practice company with demo data; it is marked
// everywhere (banner, company list badge), has no invitations, and does not take over the automatic company choice.
// Exercises tick off from what the person really does in it (report a fault, start, complete and close a work
// order); deleting it removes it. Viewers get no exercises.
// Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3133; const BASE = `http://localhost:${PORT}`;
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

const done = (p, title) => p.isVisible(`#practice li:has-text("${title}") svg[aria-label="Завршено"]`);

test('practice company: create, banner, exercises tick off, delete', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Вежба ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();

  await p.goto(`${org}/academy`);
  await p.click('#practice button:has-text("Направи вежбална компанија")');
  await p.waitForURL(/ok=practice/);
  assert.equal(await p.locator('#practice li').count(), 6);
  assert.equal(await done(p, 'Пријавете дефект'), false);

  // Into the practice company: banner, seeded data, no invitations.
  await p.click('#practice a:has-text("Отвори вежбална компанија")');
  await p.waitForSelector('[data-testid="practice-banner"]');
  const pr = p.url().replace(/\/$/, '');
  assert.notEqual(pr, org);
  await p.goto(`${pr}/faults`);
  assert.ok(await p.isVisible('text=Инверторот INV02 не покажува производство'));
  await p.goto(`${pr}/team`);
  assert.ok(await p.isVisible('text=Во вежбалната компанија нема покани'));
  assert.equal(await p.locator('form:has(input[name="kind"][value="link"])').count(), 0);

  // The company list marks it.
  await p.goto(`${BASE}/app?new=1`);
  assert.ok(await p.isVisible('a:has-text("Вежбална компанија") >> text=Вежба'));

  // Exercises: report a fault; start, complete and close the seeded work order.
  await p.goto(`${pr}/faults?report=1`);
  await p.fill('#rf-title', 'Олабавен конектор на стринг S01');
  await p.click('form:has(#rf-title) button[type="submit"]');
  await p.waitForURL(/\/faults\/[0-9a-f-]{36}\?ook=reported$/);
  await p.goto(`${pr}/work-orders?f=mine`);
  await p.click('a:has-text("Чистење на модулите на INV01")');
  await p.waitForURL(/\/work-orders\/[0-9a-f-]{36}/);
  await p.click('button:has-text("Започни")');
  await p.waitForSelector('.badge:has-text("Во тек")');
  await p.fill('#wo-done', 'Модулите на двата MPPT се измиени со чиста вода и проверени се за оштетувања.');
  await p.click('form:has(#wo-done) button[type="submit"]');
  await p.waitForSelector('.badge:has-text("Завршен")');
  await p.click('button:has-text("Затвори (проверено)")');
  await p.waitForSelector('.badge:has-text("Затворен")');

  // Back in the Academy: those exercises are ticked; the others are not. (The banner link goes through the company
  // choice, which lands in the Academy when there is one real company.)
  assert.equal(await p.getAttribute('[data-testid="practice-banner"] a', 'href'), '/app?academy=1');
  await p.goto(`${org}/academy`);
  for (const x of ['Пријавете дефект', 'Започнете налог', 'Завршете налог', 'Затворете завршен налог']) assert.ok(await done(p, x), x);
  for (const x of ['Додадете централа', 'Направете налог од дефект']) assert.equal(await done(p, x), false, x);

  // Delete it.
  await p.click('#practice button:has-text("Избриши ја вежбалната компанија")');
  await p.waitForURL(/ok=practice_deleted/);
  assert.ok(await p.isVisible('#practice button:has-text("Направи вежбална компанија")'));
  const gone = await p.goto(`${pr}/faults`);
  assert.equal(gone.status(), 404);
  assert.deepEqual(o.errors, []);
});
