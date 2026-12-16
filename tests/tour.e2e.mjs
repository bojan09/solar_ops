// End-to-end: guided tours. The overview offers its tour once; the tour lights up elements step by step (missing
// ones skipped), keyboard works (→, Esc), closing removes ?tour without a reload; a help article starts its screen's
// tour; a tour for another role does not start; the phone layout docks the dialog.
// Needs `npm run build` and E2E_PW; run tests/cleanup.sql first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, as } from './helpers.mjs';

const PORT = 3131; const BASE = `http://localhost:${PORT}`;
let server; let browser;
test.before(async () => { server = await startServer(PORT); browser = await chromium.launch(); });
test.after(async () => { await browser?.close(); server?.stop(); });

const dialog = '[data-testid="tour"] [role="dialog"]';

test('tours: offer, steps, keyboard, help entry, roles, phone', async () => {
  const o = await as(browser, 'e2e-owner@solarops.test'); const p = o.page;
  await p.goto(`${BASE}/app?new=1`);
  await p.fill('#name', 'E2E Тура ДООЕЛ');
  await p.click('form:has(#name) button[type="submit"]');
  await p.waitForURL(/\/app\/[0-9a-f-]{36}$/);
  const org = p.url();

  // The offer → the overview tour.
  await p.waitForSelector('[data-testid="tour-offer"]');
  await p.click('[data-testid="tour-offer"] button:has-text("Покажи ми")');
  await p.waitForSelector(`${dialog} h2:has-text("Добредојдовте во SolarOps")`);
  assert.equal(await p.isVisible('[data-testid="tour-offer"]'), false, 'offer hidden once used');
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector(`${dialog} h2:has-text("Мени")`);
  const steps = Number((await p.locator(`${dialog} p:has-text("Чекор")`).textContent()).match(/од (\d+)/)[1]);
  assert.ok(steps >= 4 && steps <= 9, `steps ${steps}`);
  for (let n = 2; n < steps; n += 1) await p.click(`${dialog} button:has-text("Следно")`);
  await p.click(`${dialog} button:has-text("Готово")`);
  await p.waitForSelector('[data-testid="tour"]', { state: 'detached' });
  assert.ok(!p.url().includes('tour='), 'parameter removed');
  await p.reload();
  await p.waitForSelector('h1');
  assert.equal(await p.isVisible('[data-testid="tour-offer"]'), false, 'offer remembered');

  // Esc closes.
  await p.goto(`${org}?tour=start`);
  await p.waitForSelector(dialog);
  await p.keyboard.press('Escape');
  await p.waitForSelector('[data-testid="tour"]', { state: 'detached' });

  // From a help article: its screen's tour; steps without an element (no plants yet) are skipped.
  await p.goto(`${org}/help/plants`);
  await p.click('a:has-text("Покажи ми на екранот")');
  await p.waitForURL(/\/plants\?tour=plants$/);
  await p.waitForSelector(`${dialog} h2:has-text("Нова централа")`);
  assert.ok(await p.isVisible(`${dialog} p:has-text("Чекор 1 од 1")`));
  await p.click(`${dialog} button:has-text("Готово")`);
  await p.waitForSelector('[data-testid="tour"]', { state: 'detached' });

  // Technician on a phone: the team tour (Owner only) does not start; the overview tour docks the dialog.
  await p.goto(`${org}/team`);
  await p.click('form:has(input[name="kind"][value="link"]) button[type="submit"]');
  const link = (await (await p.waitForSelector('[data-testid="invite-link"]')).textContent()).trim();
  const tc = await as(browser, 'e2e-tech@solarops.test', { viewport: { width: 390, height: 844 } }); const t = tc.page;
  await t.goto(link.replace(/^https?:\/\/[^/]+/, BASE)); await t.click('button:has-text("Прифати ја поканата")');
  await p.goto(`${org}/team`);
  await p.click('[data-testid="pending-list"] li:has-text("e2e-tech@solarops.test") button:has-text("Одобри")');
  await p.waitForSelector('[data-testid="member-list"] li:has-text("e2e-tech@solarops.test")');
  await t.goto(`${org.replace(/^https?:\/\/[^/]+/, BASE)}/faults?tour=team`);
  await t.waitForTimeout(800);
  assert.equal(await t.locator('[data-testid="tour"]').count(), 0, 'no tour for another screen or role');
  await t.goto(`${org.replace(/^https?:\/\/[^/]+/, BASE)}?tour=start`);
  await t.waitForSelector(dialog);
  await t.keyboard.press('ArrowRight');
  await t.waitForSelector(`${dialog} h2:has-text("Мени")`);
  const box = await t.locator(dialog).boundingBox();
  assert.ok(box.y < 200, 'dialog docked at the top, away from the bottom menu');
  assert.deepEqual([...o.errors, ...tc.errors], []);
});
