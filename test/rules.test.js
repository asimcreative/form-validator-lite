import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rules, isEmail, isUrl, toNumber, parseDate, toPattern, toAsciiDigits, format, humanize, isEmpty } from '../src/index.js';
import { cleanLabel, addToken, removeToken, isRtlLocale } from '../src/utils.js';

const check = (name, value, params = [], ctx = {}) => rules[name].validate(value, params, ctx);

test('required rejects empty strings, whitespace, false and empty arrays', () => {
  for (const v of ['', '   ', '\n', null, undefined, false, []]) assert.equal(check('required', v), false, JSON.stringify(v));
  for (const v of ['a', '0', ' x ', ['one']]) assert.equal(check('required', v), true, JSON.stringify(v));
});

test('email accepts common addresses and rejects broken ones', () => {
  for (const v of ['ali@example.com', 'ali.khan+orders@mail.example.com.pk', "o'brien@example.co.uk", 'a_b-c@sub-domain.example.org'])
    assert.equal(isEmail(v), true, v);
  for (const v of ['ali', 'ali@', '@example.com', 'ali@example', 'ali@@example.com', 'ali@example.c', '.ali@example.com', 'ali.@example.com', 'a..b@example.com', 'ali @example.com', 'ali@-example.com', 'ali@example..com'])
    assert.equal(isEmail(v), false, v);
  assert.equal(isEmail('a'.repeat(250) + '@x.pk'), false, 'too long');
});

test('email name part is limited to 64 characters', () => {
  assert.equal(isEmail('a'.repeat(64) + '@example.com'), true);
  assert.equal(isEmail('a'.repeat(65) + '@example.com'), false);
  assert.equal(check('email', 'a'.repeat(65) + '@example.com'), false);
});

test('url needs http(s) and a dotted host unless protocols are given', () => {
  assert.equal(isUrl('https://www.asimsaleem.dev'), true);
  assert.equal(isUrl('http://localhost:3000/path'), true);
  assert.equal(isUrl('http://[::1]/'), true);
  assert.equal(isUrl('example.com'), false);
  assert.equal(isUrl('https://example'), false);
  assert.equal(isUrl('ftp://example.com'), false);
  assert.equal(isUrl('javascript:alert(1)'), false);
  assert.equal(check('url', 'ftp://example.com', ['ftp']), true);
});

test('number, integer and digits understand Urdu digits and thousands separators', () => {
  assert.equal(toNumber('1,250.50'), 1250.5);
  assert.equal(toNumber('۱۲۵'), 125);
  assert.ok(Number.isNaN(toNumber('12a')));
  assert.ok(Number.isNaN(toNumber('')));
  assert.equal(check('number', '-3.5'), true);
  assert.equal(check('number', '.5'), true);
  assert.equal(check('number', '1e3'), true);
  assert.equal(check('number', 'abc'), false);
  assert.equal(check('integer', '42'), true);
  assert.equal(check('integer', '-7'), true);
  assert.equal(check('integer', '4.2'), false);
  assert.equal(check('digits', '0300'), true);
  assert.equal(check('digits', '۰۳۰۰'), true);
  assert.equal(check('digits', '-3'), false);
});

test('alpha, alphanum and name accept Urdu letters', () => {
  assert.equal(check('alpha', 'Karachi'), true);
  assert.equal(check('alpha', 'کراچی'), true);
  assert.equal(check('alpha', 'Karachi1'), false);
  assert.equal(check('alpha', 'two words'), false);
  assert.equal(check('alphanum', 'Block7'), true);
  assert.equal(check('alphanum', 'بلاک۷'), true);
  assert.equal(check('alphanum', 'a-b'), false);
  assert.equal(check('name', 'Muhammad Asim Saleem'), true);
  assert.equal(check('name', "D'Souza-Khan Jr."), true);
  assert.equal(check('name', 'محمد عاصم سلیم'), true);
  assert.equal(check('name', 'Ali123'), false);
  assert.equal(check('name', '-Ali'), false);
});

test('min, max and between compare numbers', () => {
  assert.equal(check('min', '18', ['18']), true);
  assert.equal(check('min', '17', ['18']), false);
  assert.equal(check('min', '1,000', ['500']), true);
  assert.equal(check('max', '100', ['99.5']), false);
  assert.equal(check('max', '۵۰', ['60']), true);
  assert.equal(check('min', 'abc', ['1']), false);
  assert.equal(check('between', '5', ['1', '10']), true);
  assert.equal(check('between', '10', ['1', '10']), true);
  assert.equal(check('between', '11', ['1', '10']), false);
});

test('min and max compare dates, months and times when both sides are dates', () => {
  assert.equal(check('min', '2026-12-16', ['2026-12-01']), true);
  assert.equal(check('min', '2026-11-30', ['2026-12-01']), false);
  assert.equal(check('max', '16/12/2026', ['2026-12-31']), true);
  assert.equal(check('min', '09:30', ['09:00']), true);
  assert.equal(check('max', '18:01', ['18:00']), false);
  assert.equal(check('min', '2026-05', ['2026-06']), false);
});

test('min and max compare datetime-local and week values, with or without seconds', () => {
  const min = '2026-12-24T09:00';
  assert.equal(check('min', '2026-12-24T09:00', [min]), true);
  assert.equal(check('min', '2026-12-24T08:59', [min]), false);
  assert.equal(check('min', '2027-01-01T00:00', [min]), true);
  assert.equal(check('max', '2026-12-24T18:00:30', ['2026-12-24T18:00']), false);
  assert.equal(check('between', '2026-12-24T10:00', ['2026-12-24 09:00', '2026-12-24 18:00']), true);
  // Seconds are optional on either side.
  assert.equal(check('min', '09:00', ['09:00:00']), true);
  assert.equal(check('max', '09:00:00', ['09:00']), true);
  // A plain date bound covers the whole day.
  assert.equal(check('max', '2026-12-31T23:30', ['2026-12-31']), true);
  assert.equal(check('max', '2027-01-01T00:00', ['2026-12-31']), false);
  assert.equal(check('min', '2026-W52', ['2026-W51']), true);
  assert.equal(check('min', '2026-W50', ['2026-W51']), false);
  // A time cannot be compared with a date.
  assert.equal(check('min', '09:00', ['2026-12-24T09:00']), false);
});

test('length rules count characters, or items for arrays', () => {
  assert.equal(check('minlength', 'abc', ['3']), true);
  assert.equal(check('minlength', 'ab', ['3']), false);
  assert.equal(check('maxlength', 'abcd', ['3']), false);
  assert.equal(check('length', '12345', ['5']), true);
  assert.equal(check('length', 'سلام', ['4']), true, 'counts Urdu letters, not bytes');
  assert.equal(check('minlength', ['a', 'b'], ['2']), true);
  assert.equal(check('maxlength', ['a', 'b', 'c'], ['2']), false);
});

test('pattern is anchored like the HTML attribute and supports /literal/flags', () => {
  assert.equal(check('pattern', 'ABC-123', ['[A-Z]{3}-\\d{3}']), true);
  assert.equal(check('pattern', 'xABC-123', ['[A-Z]{3}-\\d{3}']), false);
  assert.equal(check('pattern', 'abc-123', ['/^[a-z]{3}-\\d+$/i']), true);
  assert.equal(check('pattern', 'a|b', ['a\\|b']), true);
  assert.ok(toPattern('[a-z]+') instanceof RegExp);
  assert.equal(toPattern('[a-z]+'), toPattern('[a-z]+'), 'patterns are cached');
});

test('an invalid pattern warns and lets the value through', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(check('pattern', 'anything', ['([']), true);
  assert.equal(warn.mock.callCount(), 1);
});

test('match and different read the other field through ctx.valueOf', () => {
  const ctx = { valueOf: (ref) => ({ password: 'secret1', tags: ['a', 'b'] })[ref] };
  assert.equal(check('match', 'secret1', ['password'], ctx), true);
  assert.equal(check('match', 'secret2', ['password'], ctx), false);
  assert.equal(check('match', 'x', ['missing'], ctx), false, 'unknown field never matches');
  assert.equal(check('match', 'x', ['password']), false, 'no context never matches');
  assert.equal(check('different', 'secret2', ['password'], ctx), true);
  assert.equal(check('different', 'secret1', ['password'], ctx), false);
  assert.equal(check('different', 'x', ['missing'], ctx), true);
  // Checkbox groups and multiple selects give arrays on both sides.
  assert.equal(check('match', ['a', 'b'], ['tags'], ctx), true);
  assert.equal(check('match', ['a'], ['tags'], ctx), false);
  assert.equal(check('match', 'a,b', ['tags'], ctx), false, 'a string is not the same as a list');
  assert.equal(check('different', ['a', 'b'], ['tags'], ctx), false);
  assert.equal(check('different', ['b', 'a'], ['tags'], ctx), true);
});

test('in and notin check lists, including every item of an array', () => {
  assert.equal(check('in', 'Lahore', ['Karachi', 'Lahore']), true);
  assert.equal(check('in', 'Quetta', ['Karachi', 'Lahore']), false);
  assert.equal(check('in', ['Karachi', 'Lahore'], ['Karachi', 'Lahore']), true);
  assert.equal(check('in', ['Karachi', 'Quetta'], ['Karachi', 'Lahore']), false);
  assert.equal(check('notin', 'admin', ['admin', 'root']), false);
  assert.equal(check('notin', 'asim', ['admin', 'root']), true);
});

test('parseDate reads ISO and day-first dates and rejects impossible ones', () => {
  assert.equal(parseDate('2026-12-16'), '2026-12-16');
  assert.equal(parseDate('16/12/2026'), '2026-12-16');
  assert.equal(parseDate('1-2-2026'), '2026-02-01');
  assert.equal(parseDate('16.12.2026'), '2026-12-16');
  assert.equal(parseDate('۱۶/۱۲/۲۰۲۶'), '2026-12-16');
  assert.equal(parseDate('29/02/2028'), '2028-02-29');
  assert.equal(parseDate('29/02/2026'), null);
  assert.equal(parseDate('31/04/2026'), null);
  assert.equal(parseDate('2026-13-01'), null);
  assert.equal(parseDate('12/16'), null);
  assert.match(parseDate('today'), /^\d{4}-\d{2}-\d{2}$/);
});

test('date, before and after', () => {
  assert.equal(check('date', '2026-12-16'), true);
  assert.equal(check('date', '2026-02-30'), false);
  assert.equal(check('before', '2026-12-15', ['2026-12-16']), true);
  assert.equal(check('before', '2026-12-16', ['2026-12-16']), false);
  assert.equal(check('after', '17/12/2026', ['2026-12-16']), true);
  assert.equal(check('after', 'nope', ['2026-12-16']), false);
  assert.equal(check('before', '2000-01-01', ['today']), true);
  assert.equal(check('after', '2000-01-01', ['today']), false);
});

test('helpers', () => {
  assert.equal(toAsciiDigits('۰۱۲۳۴۵۶۷۸۹ ٠١٢٣٤٥٦٧٨٩'), '0123456789 0123456789');
  assert.equal(format('{field} needs {min}', { field: 'Age', min: 18 }), 'Age needs 18');
  assert.equal(format('{field} {unknown}', { field: 'A' }), 'A {unknown}');
  assert.equal(humanize('first_name'), 'First name');
  assert.equal(humanize('phoneNumber'), 'Phone number');
  assert.equal(humanize('interests[]'), 'Interests');
  assert.equal(humanize(''), '');
  assert.equal(cleanLabel('  Email address * '), 'Email address');
  assert.equal(cleanLabel('Name:'), 'Name');
  assert.equal(addToken('hint', 'err'), 'hint err');
  assert.equal(addToken('hint err', 'err'), 'hint err');
  assert.equal(addToken('', 'err'), 'err');
  assert.equal(removeToken('hint err', 'err'), 'hint');
  assert.equal(removeToken(null, 'err'), '');
  assert.equal(isRtlLocale('ur-PK'), true);
  assert.equal(isRtlLocale('en'), false);
  assert.equal(isEmpty([]), true);
  assert.equal(isEmpty(0), false);
});
