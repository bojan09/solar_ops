// Unit test (no server): node --experimental-strip-types --test tests/unit/*.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from '../../lib/safeNext.ts';

test('safeNext keeps same-site paths', () => {
  assert.equal(safeNext('/app/123/work-orders?f=mine#x'), '/app/123/work-orders?f=mine#x');
  assert.equal(safeNext('/join/abc'), '/join/abc');
});

test('safeNext refuses anything that can leave the site', () => {
  for (const bad of ['//evil.com', '/\\evil.com', '/\t/evil.com', '/\n/evil.com', '/\r/evil.com', '\t//evil.com', 'https://evil.com',
    'evil.com', '', '/%5C%5Cevil.com\\', 'javascript:alert(1)', '/\u0000/evil.com', null, undefined, 42]) {
    const out = safeNext(bad);
    assert.equal(out, '/app', `${JSON.stringify(bad)} → ${out}`);
    assert.equal(new URL(out, 'https://solar.example').host, 'solar.example');
  }
});

test('safeNext keeps encoded characters on this site', () => {
  const out = safeNext('/%2F%2Fevil.com');
  assert.equal(new URL(out, 'https://solar.example').host, 'solar.example');
});
