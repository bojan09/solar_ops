// End-to-end: Academy. A technician takes their role's path: later modules are locked, the test waits until the
// lessons are read, a failed test shows what was wrong, a passed one opens the next module; after the whole path a
// certificate is issued and printable. The Owner sees the team's progress and assigns/unassigns a path (the member is
// notified). Other roles' paths are refused. English text.
// Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as, isNotFound } from './helpers.mjs';

const PORT = 3129; const BASE = `http://localhost:${PORT}`;
const local = (u) => u.replace(/^https?:\/\/[^/]+/, BASE);
// The right options per module of the technician path (the database grades; the browser never receives them).
const RIGHT = { 'tech-1-basics': [1, 0, 2, 1], 'tech-2-work': [0, 2, 1, 0], 'tech-3-field': [1, 2, 0, 1] };
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

async function readModule(t, org, moduleId) {
  await t.goto(local(`${org}/academy/technician`));
  await t.click(`a[href*="/lesson/${moduleId}."]`);
  // Mark each lesson read; each leads to the next lesson, the last one to the module's test.
  for (;;) {
    const before = t.url();
    await t.click('button:has-text("Означи како прочитано")');
    await t.waitForURL((u) => u.href !== before);
    if (/\/test\//.test(t.url())) return;
  }
}

async function answer(t, picks) {
  for (const [i, j] of picks.entries()) await t.check(`input[name="q${i}"][value="${j}"]`);
  await t.click('button:has-text("Предај")');
  await t.waitForURL(/\?s=/);
}

test('academy: path, lessons, tests, certificate, team and assignments', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Академија ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();

  // Owner: the sidebar link, all three paths, the team section.
  await p.click('aside a[href$="/academy"]');
  await p.waitForURL(/\/academy$/);
  assert.ok(await p.isVisible('h1:has-text("Академија")'));
  assert.equal(await p.locator('main ul >> a[href*="/academy/"]').count() >= 3, true, 'owner sees every path');

  // Technician joins.
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test'); const t = tc.page;
  await t.goto(local(link)); await t.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');

  // Technician: only their path; module 2 locked; other roles' paths refused.
  await t.goto(local(`${org}/academy`));
  assert.equal(await t.locator('a[href$="/academy/owner"], a[href*="/academy/owner/"]').count(), 0, 'no owner path');
  await t.goto(local(`${org}/academy/technician`));
  assert.equal(await t.locator('a[href*="/lesson/tech-2-work."]').count(), 0, 'module 2 locked');
  assert.ok(await isNotFound(t, await t.goto(local(`${org}/academy/owner`))));
  assert.ok(await isNotFound(t, await t.goto(local(`${org}/academy/owner/lesson/owner-1-setup.getting-started`))));

  // Test before the lessons → refused with a message.
  await t.goto(local(`${org}/academy/technician/test/tech-1-basics`));
  assert.ok(await t.isVisible('text=Прво прочитајте ги сите лекции од модулот.'));

  // Module 1: read, fail, then pass.
  await readModule(t, org, 'tech-1-basics');
  await t.goto(local(`${org}/academy/technician/test/tech-1-basics`));
  await answer(t, [1, 1, 0, 0]);
  assert.ok(await t.isVisible('text=Не положивте: 1 од 4 точни.'));
  await t.click('a:has-text("Обиди се повторно")');
  await t.waitForURL(/test\/tech-1-basics$/);
  await answer(t, RIGHT['tech-1-basics']);
  assert.ok(await t.isVisible('text=Положивте: 4 од 4 точни.'));
  await t.goto(local(`${org}/academy/technician`));
  assert.ok(await t.locator('a[href*="/lesson/tech-2-work."]').count() > 0, 'module 2 open');
  assert.ok(!(await t.isVisible('button:has-text("Земи сертификат")')), 'no certificate yet');

  // Modules 2 and 3 → certificate.
  for (const m of ['tech-2-work', 'tech-3-field']) {
    await readModule(t, org, m);
    await t.goto(local(`${org}/academy/technician/test/${m}`));
    await answer(t, RIGHT[m]);
    assert.ok(await t.isVisible('text=Положивте: 4 од 4 точни.'), m);
  }
  await t.goto(local(`${org}/academy/technician`));
  await t.click('button:has-text("Земи сертификат")');
  await t.waitForURL(/\/academy\/certificate\/[0-9a-f-]{36}$/);
  assert.ok(await t.isVisible('h1:has-text("Сертификат за завршена обука")'));
  const number = (await t.locator('dd.font-mono').textContent()).trim();
  assert.match(number, /^SO-\d{4}-\d{6}$/);
  assert.ok(await t.isVisible('button:has-text("Печати / PDF")'));
  const certUrl = t.url();

  // Owner: team progress shows the certificate; assign the viewer path with a due date, then remove it.
  await p.goto(`${org}/academy`);
  assert.ok(await p.isVisible(`#team >> text=${number}`));
  await p.selectOption('#as-path', 'viewer');
  await p.fill('#as-due', '2030-01-31');
  await p.click('#team button:has-text("Додели")');
  await p.waitForURL(/ok=assigned/);
  assert.ok(await p.isVisible('text=Патеката е доделена; членот доби известување.'));
  // The owner can open the technician's certificate too.
  await p.goto(local(certUrl));
  assert.ok(await p.isVisible(`text=${number}`));

  // Technician: the assigned path appears, with the notification.
  await t.goto(local(`${org}/academy`));
  assert.ok(await t.isVisible('a[href*="/academy/viewer/"] >> text=Доделена'));
  await t.goto(local(`${org}/notifications`));
  assert.ok(await t.isVisible('main >> text=/Нова обука|New training/'));
  await t.goto(local(`${org}/academy/viewer`));
  assert.ok(await t.locator('a[href*="/lesson/viewer-1-basics."]').count() > 0, 'assigned path is open');

  await p.goto(`${org}/academy`);
  await p.click('#team form button[title="Отстрани"]');
  await p.waitForURL(/ok=unassigned/);
  assert.ok(await isNotFound(t, await t.goto(local(`${org}/academy/viewer`))), 'unassigned path is closed again');

  // English.
  const te = await as(browser, 'e2e-tech@solarops.test', { lang: 'en' });
  await te.page.goto(local(`${org}/academy`));
  assert.ok(await te.page.isVisible('h1:has-text("Academy")'));
  assert.ok(await te.page.isVisible('text=Completed'));
  assert.deepEqual([...o.errors, ...tc.errors, ...te.errors], []);
});
