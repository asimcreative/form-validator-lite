import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rules,
  normalizeMobilePk,
  isMobilePk,
  formatMobilePk,
  isPhonePk,
  formatCnic,
  isCnic,
  isPostalPk,
  isIbanPk,
} from '../src/index.js';

test('Pakistani mobile numbers in every common format', () => {
  const valid = [
    '03001234567',
    '0300-1234567',
    '0300 1234567',
    '0300 123 4567',
    '+923001234567',
    '+92 300 1234567',
    '+92-300-1234567',
    '923001234567',
    '00923001234567',
    '0092 300 1234567',
    '(0300) 1234567',
    '0312-3456789',
    '0333 0000000',
    '0345 1112223',
    '0355 1234567',
    '۰۳۰۰۱۲۳۴۵۶۷',
  ];
  for (const v of valid) assert.equal(isMobilePk(v), true, v);
});

test('rejects numbers that are not Pakistani mobiles', () => {
  const invalid = [
    '',
    '0300123456',
    '030012345678',
    '0400 1234567',
    '3001234567',
    '+93 300 1234567',
    '021 34567890',
    'abc',
    '0300-12345a7',
    '+92 0300 1234567',
  ];
  for (const v of invalid) assert.equal(isMobilePk(v), false, v);
});

test('mobile-pk uses the same rule as pakistan-validators: 03 and 9 more digits', () => {
  // pakistan-validators (and laravel-pakistan-rules) accept any 03XX prefix
  // after +92 / 0092 / 92 / 0, so a form and its back end agree.
  for (const v of ['0370 1234567', '0399-1234567', '+92 380 1234567', '00923901234567']) {
    assert.equal(isMobilePk(v), true, v);
  }
  assert.equal(normalizeMobilePk('+92 370 1234567'), '03701234567');
  for (const v of ['0200 1234567', '03701234567 8', '+92 0370 1234567', '3701234567']) {
    assert.equal(isMobilePk(v), false, v);
  }
});

test('a trunk zero in brackets after the country code is accepted', () => {
  for (const v of ['+92 (0)300 1234567', '+92(0)300-1234567', '0092 (0)300 1234567', '92 (0) 300 1234567', '+۹۲ (۰)۳۰۰ ۱۲۳۴۵۶۷']) {
    assert.equal(normalizeMobilePk(v), '03001234567', v);
  }
  assert.equal(isPhonePk('+92 (0)21 34567890'), true);
  // Without brackets, or without a country code, the extra 0 is a mistake.
  for (const v of ['+92 0300 1234567', '(0)0300 1234567', '+92 (0)0300 1234567']) {
    assert.equal(isMobilePk(v), false, v);
  }
});

test('normalizes and formats mobile numbers', () => {
  assert.equal(normalizeMobilePk('+92 300 1234567'), '03001234567');
  assert.equal(normalizeMobilePk('nope'), null);
  assert.equal(formatMobilePk('923001234567'), '0300-1234567');
  assert.equal(formatMobilePk('0300 1234567', 'international'), '+92 300 1234567');
  assert.equal(formatMobilePk('123'), null);
});

test('landline, UAN and mobile numbers pass phone-pk', () => {
  for (const v of ['021 34567890', '042-35761234', '051 2345678', '+92 21 34567890', '0992 123456', '111-123-456', '0300 1234567'])
    assert.equal(rules['phone-pk'].validate(v, []), true, v);
  for (const v of ['12345', '21 34567890', '0021 3456', 'call me'])
    assert.equal(rules['phone-pk'].validate(v, []), false, v);
  assert.equal(isPhonePk('051-2345678'), true);
});

test('CNIC accepts dashed, plain and spaced forms', () => {
  assert.equal(isCnic('12345-1234567-1'), true);
  assert.equal(isCnic('1234512345671'), true);
  assert.equal(isCnic('12345 1234567 1'), true);
  assert.equal(isCnic('۱۲۳۴۵-۱۲۳۴۵۶۷-۱'), true);
  assert.equal(formatCnic('4210112345671'), '42101-1234567-1');
});

test('CNIC rejects wrong lengths, mixed separators and a leading zero', () => {
  for (const v of ['12345-123456-1', '12345-12345678-1', '123451234567', '12345-1234567 1', '12345--1234567-1', '02345-1234567-1', 'ABCDE-1234567-1', '12345_1234567_1'])
    assert.equal(isCnic(v), false, v);
  assert.equal(formatCnic('bad'), null);
});

test('postal codes are five digits', () => {
  assert.equal(isPostalPk('75500'), true);
  assert.equal(isPostalPk('54000'), true);
  assert.equal(isPostalPk('۷۴۲۰۰'), true);
  assert.equal(isPostalPk('7550'), false);
  assert.equal(isPostalPk('05500'), false);
  assert.equal(isPostalPk('755001'), false);
});

test('IBAN checks the structure and the mod 97 checksum', () => {
  assert.equal(isIbanPk('PK36SCBL0000001123456702'), true);
  assert.equal(isIbanPk('pk36 scbl 0000 0011 2345 6702'), true);
  assert.equal(isIbanPk('PK36SCBL0000001123456703'), false, 'wrong checksum');
  assert.equal(isIbanPk('PK36SCBL000000112345670'), false, 'too short');
  assert.equal(isIbanPk('GB82WEST12345698765432'), false, 'other country');
  assert.equal(isIbanPk('PK3612340000001123456702'), false, 'bank code must be letters');
});

test('the Pakistani rules check every item of an array', () => {
  assert.equal(rules['mobile-pk'].validate(['03001234567', '+92 321 1234567'], []), true);
  assert.equal(rules['mobile-pk'].validate(['03001234567', '123'], []), false);
  assert.equal(rules.cnic.validate('12345-1234567-1', []), true);
  assert.equal(rules['postal-pk'].validate('75500', []), true);
  assert.equal(rules['iban-pk'].validate('PK36SCBL0000001123456702', []), true);
});
