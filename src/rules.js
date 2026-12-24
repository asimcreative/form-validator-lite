// The rule registry and the general purpose built-in rules.
//
// A rule is a function (value, params, ctx) that returns:
//   true                       valid
//   false                      invalid, use the rule's message
//   'text'                     invalid, use this text as the message
//   { valid, message }         either of the above as an object
//   a Promise of any of these  for async rules (mark them with async: true)
//
// `value` is a string, or an array for checkbox groups and multiple selects.
// `params` are the strings after the colon: "between:1,10" gives ['1', '10'].
// `ctx` carries the field, its label, the locale and helpers such as
// ctx.valueOf('password') to read another field.

import { toAsciiDigits, isEmpty } from './utils.js';
import { messages } from './messages.js';

export const rules = Object.create(null);

/**
 * Registers a rule (or replaces a built-in one).
 *
 *   addRule('even', (value) => Number(value) % 2 === 0, {
 *     message: { en: '{field} must be even.', ur: '{field} جفت عدد ہونا چاہیے۔' },
 *   });
 *
 * Options:
 *   message  string or { locale: text }
 *   async    true if the rule returns a Promise (it then runs after the sync rules)
 *   raw      keep everything after the colon as one param (used by pattern and remote)
 *   empty    also run when the value is empty (only "required" style rules need it)
 *   vars     (params, ctx) => extra placeholders for the message
 */
export function addRule(name, validate, options = {}) {
  if (typeof name !== 'string' || !name) throw new TypeError('Rule name must be a non-empty string');
  if (typeof validate !== 'function') throw new TypeError(`Rule "${name}" needs a validate function`);
  const key = name.toLowerCase();
  rules[key] = {
    name: key,
    validate,
    async: !!options.async,
    raw: !!options.raw,
    empty: !!options.empty,
    vars: options.vars,
  };
  const { message } = options;
  if (typeof message === 'string') {
    messages.en = messages.en || {};
    messages.en[key] = message;
  } else if (message && typeof message === 'object') {
    for (const [locale, text] of Object.entries(message)) {
      messages[locale] = messages[locale] || {};
      messages[locale][key] = text;
    }
  }
  return rules[key];
}

/** Removes a rule and its messages in every locale. */
export function removeRule(name) {
  const key = String(name).toLowerCase();
  delete rules[key];
  for (const dict of Object.values(messages)) delete dict[key];
}

// ---------------------------------------------------------------------------
// Helpers used by several rules

const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
// Values of time and datetime-local inputs; seconds and milliseconds are optional.
const CLOCK = /^(?:(\d{4}-\d{2}-\d{2})[T ])?(\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/;
const MONTH = /^\d{4}-\d{2}$/;
const WEEK = /^\d{4}-W\d{2}$/;

/** Parses "1,234.5" style input as a number; returns NaN when it is not one. */
export function toNumber(value) {
  const text = toAsciiDigits(value).trim().replace(/(\d),(?=\d)/g, '$1');
  return NUMBER.test(text) ? Number(text) : NaN;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Reads YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY or DD.MM.YYYY (the day-first order
 * used in Pakistan) and the keyword "today". Returns "YYYY-MM-DD" or null for
 * dates that do not exist, such as 31/02/2026.
 */
export function parseDate(value) {
  const text = toAsciiDigits(value).trim();
  if (text.toLowerCase() === 'today') return todayIso();
  let y, m, d;
  let match = ISO_DATE.exec(text);
  if (match) [, y, m, d] = match.map(Number);
  else if ((match = DMY_DATE.exec(text))) [, d, m, y] = match.map(Number);
  else return null;
  if (m < 1 || m > 12 || d < 1) return null;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d > days) return null;
  return `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
}

function order(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Splits "HH:MM[:SS]", with an optional date in front, into sortable parts. */
function parseClock(text) {
  const match = CLOCK.exec(text);
  if (!match) return null;
  const [, date = '', time, seconds = '00', ms = ''] = match;
  return { date, time: `${time}:${seconds}.${ms.padEnd(3, '0')}` };
}

/**
 * Compares a value with a bound. Dates, times, months and weeks are compared
 * as dates; everything else as numbers. A date with a time is compared with a
 * plain date by its day. Returns null when they cannot be compared.
 */
function compare(value, bound) {
  const a = toAsciiDigits(value).trim();
  const b = toAsciiDigits(bound).trim();
  const da = parseDate(a);
  const db = parseDate(b);
  if (da && db) return order(da, db);
  const ca = parseClock(a);
  const cb = parseClock(b);
  if (ca && cb && !ca.date === !cb.date) return order(ca.date + ca.time, cb.date + cb.time);
  if (ca && ca.date && db) return order(ca.date, db);
  if ((MONTH.test(a) && MONTH.test(b)) || (WEEK.test(a) && WEEK.test(b))) return order(a, b);
  const na = toNumber(a);
  const nb = toNumber(b);
  if (Number.isNaN(na) || Number.isNaN(nb)) return null;
  return order(na, nb);
}

function size(value) {
  return Array.isArray(value) ? value.length : Array.from(String(value)).length;
}

function every(value, test) {
  return Array.isArray(value) ? value.every((v) => test(String(v))) : test(String(value));
}

// ---------------------------------------------------------------------------
// Validators that are also useful on their own

const EMAIL =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,63}$/;

/** Practical email check: one @, a dotted domain, a letter-only TLD and a name part of at most 64 characters. */
export function isEmail(value) {
  const text = String(value).trim();
  return text.length <= 254 && text.lastIndexOf('@') <= 64 && EMAIL.test(text);
}

/** http(s) URL with a dotted host name or localhost. */
export function isUrl(value, protocols = ['http', 'https']) {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch {
    return false;
  }
  const scheme = url.protocol.slice(0, -1).toLowerCase();
  if (!protocols.map((p) => p.toLowerCase()).includes(scheme)) return false;
  const host = url.hostname;
  return host === 'localhost' || /^\[[0-9a-f:.]+\]$/i.test(host) || /^[^.\s]+(\.[^.\s]+)+$/.test(host);
}

// ---------------------------------------------------------------------------
// Built-in rules

addRule('required', (value) => !isEmpty(value), { empty: true });

addRule('email', (value) => every(value, isEmail));

addRule('url', (value, params) => every(value, (v) => isUrl(v, params.length ? params : undefined)));

addRule('number', (value) => every(value, (v) => !Number.isNaN(toNumber(v))));

addRule('integer', (value) => every(value, (v) => /^[+-]?\d+$/.test(toAsciiDigits(v).trim().replace(/(\d),(?=\d)/g, '$1'))));

addRule('digits', (value) => every(value, (v) => /^\d+$/.test(toAsciiDigits(v).trim())));

addRule('alpha', (value) => every(value, (v) => /^[\p{L}\p{M}]+$/u.test(v.trim())));

addRule('alphanum', (value) => every(value, (v) => /^[\p{L}\p{M}\p{Nd}]+$/u.test(v.trim())));

// Person names in English or Urdu: letters, spaces, dots, apostrophes and hyphens.
addRule('name', (value) => every(value, (v) => /^\p{L}[\p{L}\p{M}\s.'’-]*$/u.test(v.trim())));

addRule(
  'min',
  (value, [min]) => every(value, (v) => {
    const c = compare(v, min);
    return c !== null && c >= 0;
  }),
  { vars: ([min]) => ({ min }) }
);

addRule(
  'max',
  (value, [max]) => every(value, (v) => {
    const c = compare(v, max);
    return c !== null && c <= 0;
  }),
  { vars: ([max]) => ({ max }) }
);

addRule(
  'between',
  (value, [min, max]) => every(value, (v) => {
    const lo = compare(v, min);
    const hi = compare(v, max);
    return lo !== null && hi !== null && lo >= 0 && hi <= 0;
  }),
  { vars: ([min, max]) => ({ min, max }) }
);

// Length rules count characters for text, and checked items for checkbox
// groups and multiple selects ("minlength:2" = pick at least two).
addRule('minlength', (value, [min]) => size(value) >= Number(min), { vars: ([min]) => ({ min }) });

addRule('maxlength', (value, [max]) => size(value) <= Number(max), { vars: ([max]) => ({ max }) });

addRule('length', (value, [length]) => size(value) === Number(length), { vars: ([length]) => ({ length }) });

const patternCache = new Map();

/** Builds an anchored RegExp the way the HTML pattern attribute does. */
export function toPattern(source) {
  const text = String(source);
  if (patternCache.has(text)) return patternCache.get(text);
  let re = null;
  const literal = /^\/(.*)\/([dgimsuvy]*)$/s.exec(text);
  try {
    if (literal) re = new RegExp(literal[1], literal[2].replace(/[gy]/g, ''));
    else re = new RegExp(`^(?:${text})$`, 'u');
  } catch {
    try {
      re = new RegExp(`^(?:${text})$`);
    } catch {
      re = null;
    }
  }
  patternCache.set(text, re);
  return re;
}

// An invalid pattern never blocks the user: it is reported once in the console.
addRule(
  'pattern',
  (value, [source]) => {
    const re = toPattern(source);
    if (!re) {
      if (typeof console !== 'undefined') console.warn(`form-validator-lite: invalid pattern ${source}`);
      return true;
    }
    return every(value, (v) => re.test(v));
  },
  { raw: true }
);

function otherLabel([ref], ctx) {
  return { other: ctx && ctx.labelOf ? ctx.labelOf(ref) : ref };
}

// Both sides go through the same conversion, so checkbox groups and multiple
// selects (array values) can be compared with each other.
function comparable(v) {
  return Array.isArray(v) ? v.join('\u0000') : v == null ? '' : String(v);
}

function otherValue(ref, ctx) {
  if (!ctx || typeof ctx.valueOf !== 'function') return undefined;
  return comparable(ctx.valueOf(ref));
}

addRule(
  'match',
  (value, [ref], ctx) => {
    const other = otherValue(ref, ctx);
    return other !== undefined && comparable(value) === other;
  },
  { vars: otherLabel }
);

addRule(
  'different',
  (value, [ref], ctx) => {
    const other = otherValue(ref, ctx);
    return other === undefined || comparable(value) !== other;
  },
  { vars: otherLabel }
);

addRule('in', (value, params) => every(value, (v) => params.includes(v.trim())), {
  vars: (params) => ({ values: params.join(', ') }),
});

addRule('notin', (value, params) => every(value, (v) => !params.includes(v.trim())), {
  vars: (params) => ({ values: params.join(', ') }),
});

addRule('date', (value) => every(value, (v) => parseDate(v) !== null));

function dateVars([date], ctx) {
  const dict = (ctx && messages[ctx.locale]) || messages.en;
  const today = (dict && dict.today) || messages.en.today;
  return { date: String(date).trim().toLowerCase() === 'today' ? today : date };
}

addRule(
  'before',
  (value, [date]) => every(value, (v) => {
    const a = parseDate(v);
    const b = parseDate(date);
    return a !== null && b !== null && a < b;
  }),
  { vars: dateVars }
);

addRule(
  'after',
  (value, [date]) => every(value, (v) => {
    const a = parseDate(v);
    const b = parseDate(date);
    return a !== null && b !== null && a > b;
  }),
  { vars: dateVars }
);
