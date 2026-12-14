// Shared e2e helpers: real Supabase project, real `next start`, password sessions for the e2e-* test accounts.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServerClient } from '@supabase/ssr';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://uvcirzqgxiurotiqwneq.supabase.co';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_4ti33GlAQtm_eZC4dCrqtg_RDZlrT6M';

export async function startServer(port) {
  const server = spawn('npx', ['next', 'start', '-p', String(port)], { cwd: process.cwd(), env: { ...process.env, NODE_USE_ENV_PROXY: '1' }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  await new Promise((ok, fail) => { const t = setTimeout(() => fail(new Error('server did not start')), 60000); server.stdout.on('data', (d) => { if (/Ready|started|Local:/.test(String(d))) { clearTimeout(t); ok(); } }); });
  return { stop: () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone */ } } };
}

export async function sessionCookies(email) {
  const jar = new Map();
  const sb = createServerClient(URL_, KEY, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (cs) => cs.forEach(({ name, value }) => jar.set(name, value)) } });
  const { error } = await sb.auth.signInWithPassword({ email, password: process.env.E2E_PW });
  if (error) throw new Error(`sign-in ${email}: ${error.message}`);
  return [...jar].map(([name, value]) => ({ name, value, domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' }));
}

// Company pages stream in behind a loading skeleton ([aria-busy="true"]): after the URL changes, wait for the real
// content before checking it.
export function settle(page) {
  const waitForURL = page.waitForURL.bind(page);
  page.waitForURL = async (...args) => { const r = await waitForURL(...args); await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]')); return r; };
  const goto = page.goto.bind(page);
  page.goto = async (...args) => { const r = await goto(...args); await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]')); return r; };
  return page;
}

// A refused or missing page: a real 404 when the company layout refuses (non-members), or the not-found screen
// streamed with status 200 when a page inside the company refuses (role-gated pages render behind the loading
// skeleton, so the status is already sent). Either way none of the page's content is rendered.
export async function isNotFound(page, response) {
  if (response?.status() === 404) return true;
  return page.locator('h1:has-text("404")').isVisible();
}

export async function as(browser, email, { lang = 'mk', viewport = { width: 1280, height: 900 } } = {}) {
  const ctx = await browser.newContext({ viewport });
  // Map tiles come from an outside server; answer them with an empty image so tests do not depend on it.
  await ctx.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }));
  await ctx.addCookies([...(await sessionCookies(email)), { name: 'lang', value: lang, domain: 'localhost', path: '/' }]);
  const page = settle(await ctx.newPage());
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page, errors };
}
