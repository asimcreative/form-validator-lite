// Pakistan specific rules: mobile and landline numbers, CNIC, postal codes and
// IBANs. Each check is also exported as a plain function.

import { toAsciiDigits } from './utils.js';
import { addRule } from './rules.js';

// "+92 (0)300 1234567": the bracketed trunk zero is not dialled after a country
// code, so it is dropped there. Without brackets the extra 0 is a mistake.
function compact(value) {
  return toAsciiDigits(value)
    .replace(/[\s.-]/g, '')
    .replace(/^(\+92|0092|92)\(0\)/, '$1')
    .replace(/[()]/g, '');
}

function toNational(digits) {
  if (digits.startsWith('+92')) return '0' + digits.slice(3);
  if (digits.startsWith('0092')) return '0' + digits.slice(4);
  if (digits.startsWith('92') && digits.length >= 11) return '0' + digits.slice(2);
  return digits;
}

/**
 * Returns a Pakistani mobile number as "03XXXXXXXXX", or null if it is not one.
 * Accepts 03001234567, 0300-1234567, 0300 1234567, +92 300 1234567,
 * 92-300-1234567, 0092 300 1234567, +92 (0)300 1234567 and Urdu digits.
 *
 * The rule is the one pakistan-validators and laravel-pakistan-rules use:
 * "03" followed by 9 digits, after removing +92, 0092 or 92. It does not check
 * which operator prefixes are currently assigned.
 */
export function normalizeMobilePk(value) {
  const national = toNational(compact(value));
  return /^03\d{9}$/.test(national) ? national : null;
}

/** True for a valid Pakistani mobile number in any common format. */
export function isMobilePk(value) {
  return normalizeMobilePk(value) !== null;
}

/**
 * Formats a mobile number as "0300-1234567" (style "local", the default) or
 * "+92 300 1234567" (style "international"). Returns null for invalid input.
 */
export function formatMobilePk(value, style = 'local') {
  const n = normalizeMobilePk(value);
  if (!n) return null;
  return style === 'international' ? `+92 ${n.slice(1, 4)} ${n.slice(4)}` : `${n.slice(0, 4)}-${n.slice(4)}`;
}

/**
 * True for a Pakistani landline (with area code, like 021 34567890 or
 * 042-35761234), a UAN (111-123-456) or a mobile number.
 */
export function isPhonePk(value) {
  const digits = compact(value);
  if (!/^\+?\d+$/.test(digits)) return false;
  if (/^111\d{6}$/.test(digits)) return true;
  const national = toNational(digits);
  return /^0[1-9]\d{8,9}$/.test(national);
}

/**
 * Returns a CNIC (or NICOP) as "12345-1234567-1", or null. Accepts the dashed
 * form, 13 plain digits, spaces instead of dashes and Urdu digits.
 */
export function formatCnic(value) {
  const text = toAsciiDigits(value).trim();
  const match = /^(\d{5})[-\s]?(\d{7})[-\s]?(\d)$/.exec(text);
  if (!match || match[1][0] === '0') return null;
  // Mixed separators like "12345-1234567 1" are rejected.
  const seps = text.replace(/\d/g, '');
  if (seps && seps !== '--' && seps !== '  ') return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** True for a well formed 13 digit CNIC. */
export function isCnic(value) {
  return formatCnic(value) !== null;
}

/** True for a 5 digit Pakistan Post code such as 75500 or 54000. */
export function isPostalPk(value) {
  return /^[1-9]\d{4}$/.test(toAsciiDigits(value).trim());
}

/**
 * True for a Pakistani IBAN: PK, 2 check digits, a 4 letter bank code and a
 * 16 character account number, with a valid ISO 13616 (mod 97) checksum.
 */
export function isIbanPk(value) {
  const iban = String(value).replace(/[\s-]/g, '').toUpperCase();
  if (!/^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(iban)) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const ch of moved) {
    const n = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const digit of n) rest = (rest * 10 + Number(digit)) % 97;
  }
  return rest === 1;
}

const each = (test) => (value) => (Array.isArray(value) ? value.every((v) => test(v)) : test(value));

addRule('mobile-pk', each(isMobilePk));
addRule('phone-pk', each((v) => isPhonePk(v) || isMobilePk(v)));
addRule('cnic', each(isCnic));
addRule('postal-pk', each(isPostalPk));
addRule('iban-pk', each(isIbanPk));
