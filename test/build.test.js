import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build, strip } from '../scripts/build.js';
import * as src from '../src/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const read = (file) => readFileSync(root + file, 'utf8').replace(/\r\n/g, '\n');

test('dist is in sync with src (run "npm run build" after editing src)', () => {
  const { files } = build();
  for (const [file, text] of Object.entries(files)) assert.equal(read('dist/' + file), text, `dist/${file} is out of date`);
});

test('src/index.js exports exactly what the bundle exports', () => {
  const { names } = build();
  assert.deepEqual(Object.keys(src).sort(), [...names].sort());
});

test('the UMD builds load with require() and match the ESM build', async () => {
  const esm = await import('../dist/form-validator-lite.mjs');
  for (const file of ['form-validator-lite.umd.js', 'form-validator-lite.min.js']) {
    const umd = require(`../dist/${file}`);
    assert.equal(umd.default, umd);
    assert.deepEqual(Object.keys(umd).filter((k) => k !== 'default').sort(), Object.keys(esm.default).sort(), file);
    assert.equal(umd.isMobilePk('0300 1234567'), true);
    assert.equal(umd.validateValueSync('', 'required', { locale: 'ur', label: 'نام' }).message, 'نام لازمی ہے۔');
    assert.deepEqual(umd.messages, src.messages);
  }
});

test('the UMD build sets a global in a plain script context', () => {
  const code = read('dist/form-validator-lite.min.js');
  const scope = {};
  new Function('self', 'globalThis', code).call(scope, scope, scope);
  assert.equal(typeof scope.formValidatorLite.createValidator, 'function');
});

test('every build carries the license banner', () => {
  for (const file of ['form-validator-lite.mjs', 'form-validator-lite.umd.js', 'form-validator-lite.min.mjs', 'form-validator-lite.min.js', 'form-validator-lite.css']) {
    assert.match(read('dist/' + file), /^\/\*! form-validator-lite v\d+\.\d+\.\d+ \| MIT License/);
  }
});

test('strip removes comments but keeps strings, templates and regex literals', () => {
  const code = [
    '/*! keep */',
    '// line comment',
    'const a = "http://x.pk"; /* block */',
    "const b = 'it\\'s // not a comment';",
    'const c = `a ${"}" + `in`} // b`;',
    'const d = /\\/\\/[a-z/]+/g.test(x) ? 1 / 2 : 3;',
    'return /a|b/.test(y);',
  ].join('\n');
  const out = strip(code);
  assert.ok(out.includes('/*! keep */'));
  assert.ok(!out.includes('line comment'));
  assert.ok(!out.includes('block'));
  assert.ok(out.includes('"http://x.pk"'));
  assert.ok(out.includes("'it\\'s // not a comment'"));
  assert.ok(out.includes('`a ${"}" + `in`} // b`'));
  assert.ok(out.includes('/\\/\\/[a-z/]+/g.test(x) ? 1 / 2 : 3'));
  assert.ok(out.includes('return /a|b/.test(y);'));
});

for (const dist of ['form-validator-lite.mjs', 'form-validator-lite.min.mjs']) {
  test(`the full test suite passes against dist/${dist}`, () => {
    const files = ['rules', 'pakistan', 'core', 'remote', 'dom'].map((f) => `test/${f}.test.js`);
    const env = { ...process.env, FVL_DIST: dist };
    delete env.NODE_TEST_CONTEXT;
    const run = spawnSync(process.execPath, ['--import', './test/helpers/use-dist.mjs', '--test', '--test-reporter=tap', ...files], {
      cwd: root,
      env,
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stdout.split('\n').filter((l) => /^not ok|error/.test(l)).join('\n') || run.stderr);
    assert.match(run.stdout, /# fail 0/);
  });
}

test('the type declarations name every export', () => {
  const dts = read('types/index.d.ts');
  for (const name of Object.keys(src)) {
    assert.match(dts, new RegExp(`export (?:declare )?(?:function|const|class) ${name}\\b`), name);
    assert.match(dts, new RegExp(`\\b${name}: typeof ${name};`), `default export lists ${name}`);
  }
});
