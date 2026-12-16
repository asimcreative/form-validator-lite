import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateValue, remoteUrl } from '../src/index.js';

function mockFetch(t, handler) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, init });
    return handler(url, init);
  });
  return calls;
}

const json = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });

test('remoteUrl adds the value under the field name', () => {
  assert.equal(remoteUrl('/api/check', 'username', 'asim'), 'http://localhost/api/check?username=asim');
  assert.equal(remoteUrl('https://example.com/u?x=1', '', 'a b'), 'https://example.com/u?x=1&value=a+b');
  assert.equal(remoteUrl('/c', 'tags', ['a', 'b']), 'http://localhost/c?tags=a%2Cb');
});

test('remote reads true, false, strings and { valid, message }', async (t) => {
  const answers = { free: true, taken: false, msg: 'Already registered', obj: { valid: false, message: 'Pick another' }, ok: { valid: true } };
  const calls = mockFetch(t, (url) => json(answers[new URL(url).searchParams.get('value')]));
  const run = (v) => validateValue(v, 'remote:https://example.com/check');
  assert.deepEqual(await run('free'), { valid: true });
  assert.equal((await run('taken')).message, 'This value is not available.');
  assert.equal((await run('msg')).message, 'Already registered');
  assert.equal((await run('obj')).message, 'Pick another');
  assert.deepEqual(await run('ok'), { valid: true });
  assert.equal(calls[0].init.headers.Accept, 'application/json');
});

test('remote keeps commas and colons in the URL', async (t) => {
  const calls = mockFetch(t, () => json(true));
  await validateValue('x', 'remote:https://example.com:8443/check?fields=a,b', { context: { name: 'code' } });
  assert.equal(calls[0].url, 'https://example.com:8443/check?fields=a%2Cb&code=x');
});

test('remote lets the value through on network errors and bad responses', async (t) => {
  let mode = 'throw';
  mockFetch(t, () => {
    if (mode === 'throw') throw new TypeError('offline');
    if (mode === '500') return json(null, 500);
    return { ok: true, json: async () => { throw new SyntaxError('not json'); } };
  });
  assert.deepEqual(await validateValue('x', 'remote:/u'), { valid: true });
  mode = '500';
  assert.deepEqual(await validateValue('x', 'remote:/u'), { valid: true });
  mode = 'html';
  assert.deepEqual(await validateValue('x', 'remote:/u'), { valid: true });
});

test('remote is skipped for empty values', async (t) => {
  const calls = mockFetch(t, () => json(false));
  assert.deepEqual(await validateValue('', 'remote:/u'), { valid: true });
  assert.equal(calls.length, 0);
});
