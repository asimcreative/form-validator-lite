import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRules,
  prepareRules,
  resolveMessage,
  runRules,
  validateValue,
  validateValueSync,
  addRule,
  removeRule,
  addLocale,
  messages,
} from '../src/index.js';

test('parseRules splits names and params', () => {
  assert.deepEqual(parseRules('required|minlength:3|in:a, b ,c'), [
    { name: 'required', params: [] },
    { name: 'minlength', params: ['3'] },
    { name: 'in', params: ['a', 'b', 'c'] },
  ]);
  assert.deepEqual(parseRules(' Required | EMAIL '), [
    { name: 'required', params: [] },
    { name: 'email', params: [] },
  ]);
  assert.deepEqual(parseRules(''), []);
  assert.deepEqual(parseRules(null), []);
  assert.deepEqual(parseRules('||required||'), [{ name: 'required', params: [] }]);
});

test('pattern keeps commas and colons, and \\| is a literal pipe', () => {
  assert.deepEqual(parseRules('pattern:^\\d{3,5}:x$|required'), [
    { name: 'pattern', params: ['^\\d{3,5}:x$'] },
    { name: 'required', params: [] },
  ]);
  assert.deepEqual(parseRules('pattern:^(yes\\|no)$'), [{ name: 'pattern', params: ['^(yes|no)$'] }]);
});

test('parseRules accepts arrays of strings and objects', () => {
  assert.deepEqual(parseRules(['required', 'min:2|max:5', { name: 'Between', params: [1, 9] }, null]), [
    { name: 'required', params: [] },
    { name: 'min', params: ['2'] },
    { name: 'max', params: ['5'] },
    { name: 'between', params: ['1', '9'] },
  ]);
});

test('prepareRules orders required, then sync, then async, and dedupes', () => {
  addRule('slow-check', async () => true, { async: true });
  const names = prepareRules('slow-check|email|minlength:2|required|minlength:5').map((r) => r.name);
  assert.deepEqual(names, ['required', 'email', 'minlength', 'slow-check']);
  assert.deepEqual(prepareRules('minlength:2|minlength:5').map((r) => r.params), [['5']]);
  removeRule('slow-check');
});

test('unknown rules throw a helpful error', () => {
  assert.throws(() => prepareRules('required|emial'), /unknown rule "emial"/);
  return assert.rejects(validateValue('x', 'nope'), /unknown rule "nope"/);
});

test('empty values skip every rule except required', async () => {
  assert.deepEqual(await validateValue('', 'email|minlength:5|mobile-pk'), { valid: true });
  const result = await validateValue('  ', 'required|email');
  assert.equal(result.rule, 'required');
});

test('the first failing rule wins and carries an interpolated message', async () => {
  const r = await validateValue('ab', 'required|minlength:3|email', { label: 'Username' });
  assert.deepEqual(r, { valid: false, rule: 'minlength', params: ['3'], message: 'Username must be at least 3 characters.' });
  const b = validateValueSync('50', 'between:1,10', { label: 'Quantity' });
  assert.equal(b.message, 'Quantity must be between 1 and 10.');
  const i = validateValueSync('Multan', 'in:Karachi,Lahore');
  assert.equal(i.message, 'Choose one of: Karachi, Lahore.');
});

test('a missing label falls back to "This field"', () => {
  assert.equal(validateValueSync('', 'required').message, 'This field is required.');
});

test('match uses the other field label from ctx.labelOf', () => {
  const r = validateValueSync('a', 'match:password', {
    label: 'Confirm password',
    context: { valueOf: () => 'b', labelOf: () => 'Password' },
  });
  assert.equal(r.message, 'Confirm password does not match Password.');
});

test('before and after show "today" in the active locale', () => {
  assert.equal(validateValueSync('2999-01-01', 'before:today', { label: 'Date' }).message, 'Date must be before today.');
  assert.match(validateValueSync('2999-01-01', 'before:today', { label: 'تاریخ', locale: 'ur' }).message, /آج/);
});

test('rules may return a message string or a { valid, message } object', async () => {
  addRule('no-spaces', (v) => (/\s/.test(v) ? 'No spaces, please.' : true));
  addRule('even', (v) => ({ valid: Number(v) % 2 === 0 }), { message: '{field} must be even.' });
  addRule('odd', (v) => ({ valid: Number(v) % 2 === 1, message: 'Odd only!' }));
  addRule('forgets-return', () => {});
  assert.equal((await validateValue('a b', 'no-spaces')).message, 'No spaces, please.');
  assert.equal((await validateValue('3', 'even', { label: 'Count' })).message, 'Count must be even.');
  assert.equal((await validateValue('4', 'even')).valid, true);
  assert.equal((await validateValue('4', 'odd')).message, 'Odd only!');
  assert.equal((await validateValue('x', 'forgets-return')).valid, false, 'no return value fails');
  for (const name of ['no-spaces', 'even', 'odd', 'forgets-return']) removeRule(name);
});

test('async rules run after sync ones and only when the sync ones pass', async () => {
  const seen = [];
  addRule(
    'username-free',
    async (value) => {
      seen.push(value);
      await new Promise((r) => setTimeout(r, 5));
      return value !== 'asim';
    },
    { async: true, message: { en: '{field} is taken.', ur: '{field} پہلے سے لیا جا چکا ہے۔' } }
  );
  assert.equal((await validateValue('a', 'username-free|minlength:3')).rule, 'minlength');
  assert.deepEqual(seen, [], 'async rule did not run');
  const taken = await validateValue('asim', 'minlength:3|username-free', { label: 'Username' });
  assert.equal(taken.message, 'Username is taken.');
  const takenUr = await validateValue('asim', 'username-free', { label: 'صارف نام', locale: 'ur' });
  assert.equal(takenUr.message, 'صارف نام پہلے سے لیا جا چکا ہے۔');
  assert.deepEqual(await validateValue('ali123', 'username-free'), { valid: true });
  removeRule('username-free');
});

test('runRules returns plain objects for sync rules and skips async ones on request', () => {
  addRule('later', () => Promise.resolve(false), { async: true });
  const list = prepareRules('required|later');
  const syncOnly = runRules('x', list, {}, false);
  assert.deepEqual(syncOnly, { valid: true });
  const full = runRules('x', list, {}, true);
  assert.equal(typeof full.then, 'function');
  removeRule('later');
  return full.then((r) => assert.equal(r.rule, 'later'));
});

test('validateValueSync skips async rules', () => {
  addRule('never', async () => false, { async: true });
  assert.deepEqual(validateValueSync('x', 'never'), { valid: true });
  removeRule('never');
});

test('message lookup order: custom, options.messages, locale, English, invalid', () => {
  const ctx = { locale: 'ur-PK', label: 'Email' };
  assert.equal(resolveMessage('required', [], { ...ctx, customMessage: () => 'Custom!' }), 'Custom!');
  assert.equal(resolveMessage('required', [], { ...ctx, messages: { ur: { required: 'لازمی: {field}' } } }), 'لازمی: Email');
  assert.equal(resolveMessage('required', [], { locale: 'en', label: 'Email', messages: { required: 'Fill {field}' } }), 'Fill Email');
  assert.equal(resolveMessage('required', [], ctx), 'Email لازمی ہے۔', 'ur-PK falls back to ur');
  addLocale('xx', { field: 'Feld' });
  assert.equal(resolveMessage('required', [], { locale: 'xx' }), 'Feld is required.', 'falls back to English');
  addRule('mystery', () => false);
  assert.equal(resolveMessage('mystery', [], { locale: 'en', label: 'Code' }), 'Code is not valid.');
  removeRule('mystery');
  delete messages.xx;
});

test('positional {0} {1} placeholders and {value} are available', () => {
  addRule('starts', (v, [p]) => String(v).startsWith(p), { message: '"{value}" must start with {0}.' });
  assert.equal(validateValueSync('xyz', 'starts:ab').message, '"xyz" must start with ab.');
  removeRule('starts');
});

test('addRule validates its arguments', () => {
  assert.throws(() => addRule('', () => true), TypeError);
  assert.throws(() => addRule('x', 'nope'), TypeError);
});

test('every built-in rule has an English message', () => {
  for (const name of ['required', 'email', 'url', 'number', 'integer', 'digits', 'alpha', 'alphanum', 'name', 'min', 'max', 'between', 'minlength', 'maxlength', 'length', 'pattern', 'match', 'different', 'in', 'notin', 'date', 'before', 'after', 'mobile-pk', 'phone-pk', 'cnic', 'postal-pk', 'iban-pk'])
    assert.equal(typeof messages.en[name], 'string', name);
});

test('Urdu has a message for every English key', () => {
  assert.deepEqual(Object.keys(messages.ur).sort(), Object.keys(messages.en).sort());
});

test('Urdu messages read naturally with the field label', () => {
  assert.equal(validateValueSync('', 'required', { locale: 'ur', label: 'نام' }).message, 'نام لازمی ہے۔');
  assert.equal(validateValueSync('', 'required', { locale: 'ur' }).message, 'یہ خانہ لازمی ہے۔');
  assert.equal(validateValueSync('ab', 'minlength:3', { locale: 'ur', label: 'پاس ورڈ' }).message, 'پاس ورڈ کم از کم 3 حروف کا ہونا چاہیے۔');
  assert.match(validateValueSync('123', 'mobile-pk', { locale: 'ur' }).message, /موبائل نمبر/);
});
