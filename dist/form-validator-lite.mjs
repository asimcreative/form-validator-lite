/*! form-validator-lite v1.1.0 | MIT License | (c) 2026 Muhammad Asim Saleem | https://github.com/asimcreative/form-validator-lite */
// --- src/utils.js

// Small helpers shared by the rules, the validation core and the DOM layer.
// Nothing in this file touches the DOM.

const URDU_DIGITS = /[۰-۹٠-٩]/g;

/**
 * Converts Urdu / Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII 0-9,
 * so "۰۳۰۰" validates the same as "0300".
 */
function toAsciiDigits(value) {
  return String(value).replace(URDU_DIGITS, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/** True for '', whitespace, null, undefined, false and empty arrays. */
function isEmpty(value) {
  if (value == null || value === false) return true;
  if (Array.isArray(value)) return value.length === 0;
  return String(value).trim() === '';
}

/**
 * Replaces {name} placeholders. Unknown placeholders are left as they are,
 * so a typo in a message is visible instead of silently disappearing.
 */
function format(template, vars = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) && vars[key] != null ? String(vars[key]) : match
  );
}

/** "first_name" or "firstName" to "First name", used when a field has no label. */
function humanize(name) {
  const text = String(name || '')
    .replace(/\[\]$/, '')
    .replace(/[\[\]]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .trim()
    .toLowerCase();
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

/** Cleans label text: drops the "*" of required markers and a trailing colon. */
function cleanLabel(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/[*:：]+\s*$/u, '')
    .replace(/\s*\*\s*/g, ' ')
    .trim();
}

/** Adds an id to a space separated token list such as aria-describedby. */
function addToken(list, token) {
  const tokens = String(list || '').split(/\s+/).filter(Boolean);
  if (!tokens.includes(token)) tokens.push(token);
  return tokens.join(' ');
}

/** Removes an id from a space separated token list. */
function removeToken(list, token) {
  return String(list || '')
    .split(/\s+/)
    .filter((t) => t && t !== token)
    .join(' ');
}

/** True if the value is a thenable (a Promise or a Promise-like object). */
function isThenable(value) {
  return value != null && typeof value.then === 'function';
}

const RTL_LOCALES = /^(ur|ar|fa|ps|sd|ug|he|yi|dv|ckb)(-|$)/i;

/** True for right-to-left locales such as "ur", "ur-PK", "ar" and "fa". */
function isRtlLocale(locale) {
  return RTL_LOCALES.test(String(locale || ''));
}

// --- src/messages.js

// Error messages by locale. Placeholders: {field} is the field label, and each
// rule adds its own (see the `vars` of the rule in rules.js), for example {min}.

const messages = {
  en: {
    field: 'This field',
    invalid: '{field} is not valid.',
    required: '{field} is required.',
    email: 'Enter a valid email address.',
    url: 'Enter a valid web address, starting with http:// or https://.',
    number: '{field} must be a number.',
    integer: '{field} must be a whole number.',
    digits: '{field} must contain digits only.',
    alpha: '{field} must contain letters only.',
    alphanum: '{field} must contain letters and digits only.',
    name: 'Enter a valid name using letters only.',
    min: '{field} must be {min} or more.',
    max: '{field} must be {max} or less.',
    between: '{field} must be between {min} and {max}.',
    minlength: '{field} must be at least {min} characters.',
    maxlength: '{field} must be {max} characters or fewer.',
    length: '{field} must be exactly {length} characters.',
    pattern: '{field} is not in the expected format.',
    match: '{field} does not match {other}.',
    different: '{field} must be different from {other}.',
    in: 'Choose one of: {values}.',
    notin: 'This value is not allowed.',
    date: 'Enter a valid date.',
    before: '{field} must be before {date}.',
    after: '{field} must be after {date}.',
    'mobile-pk': 'Enter a valid Pakistani mobile number, like 0300 0000000.',
    'phone-pk': 'Enter a valid Pakistani phone number with area code.',
    cnic: 'Enter a valid 13 digit CNIC, like 12345-1234567-1.',
    'postal-pk': 'Enter a valid 5 digit postal code.',
    'iban-pk': 'Enter a valid Pakistani IBAN, like PK36SCBL0000001123456702.',
    remote: 'This value is not available.',
    pending: 'Checking…',
    today: 'today',
    summary: 'Please fix the following:',
  },

  // Urdu. Numbers in placeholders stay in Western digits, as they are usually
  // written on Pakistani forms.
  ur: {
    field: 'یہ خانہ',
    invalid: '{field} درست نہیں ہے۔',
    required: '{field} لازمی ہے۔',
    email: 'درست ای میل ایڈریس درج کریں۔',
    url: 'درست ویب ایڈریس درج کریں جو http:// یا https:// سے شروع ہو۔',
    number: '{field} میں صرف عدد درج کریں۔',
    integer: '{field} میں صرف مکمل عدد درج کریں۔',
    digits: '{field} میں صرف ہندسے درج کریں۔',
    alpha: '{field} میں صرف حروف درج کریں۔',
    alphanum: '{field} میں صرف حروف اور ہندسے درج کریں۔',
    name: 'درست نام درج کریں، صرف حروف استعمال کریں۔',
    min: '{field} کم از کم {min} ہونا چاہیے۔',
    max: '{field} زیادہ سے زیادہ {max} ہونا چاہیے۔',
    between: '{field} {min} اور {max} کے درمیان ہونا چاہیے۔',
    minlength: '{field} کم از کم {min} حروف کا ہونا چاہیے۔',
    maxlength: '{field} زیادہ سے زیادہ {max} حروف کا ہو سکتا ہے۔',
    length: '{field} بالکل {length} حروف کا ہونا چاہیے۔',
    pattern: '{field} درست فارمیٹ میں نہیں ہے۔',
    match: '{field} اور {other} ایک جیسے نہیں ہیں۔',
    different: '{field} اور {other} مختلف ہونے چاہییں۔',
    in: 'ان میں سے ایک منتخب کریں: {values}۔',
    notin: 'یہ اندراج قابلِ قبول نہیں ہے۔',
    date: 'درست تاریخ درج کریں۔',
    before: '{field} {date} سے پہلے کی ہونی چاہیے۔',
    after: '{field} {date} کے بعد کی ہونی چاہیے۔',
    'mobile-pk': 'درست پاکستانی موبائل نمبر درج کریں، جیسے 0300 0000000۔',
    'phone-pk': 'ایریا کوڈ کے ساتھ درست پاکستانی فون نمبر درج کریں۔',
    cnic: 'تیرہ ہندسوں کا درست شناختی کارڈ نمبر درج کریں، جیسے 12345-1234567-1۔',
    'postal-pk': 'پانچ ہندسوں کا درست پوسٹل کوڈ درج کریں۔',
    'iban-pk': 'درست پاکستانی IBAN نمبر درج کریں۔',
    remote: 'یہ اندراج دستیاب نہیں ہے۔',
    pending: 'جانچ جاری ہے…',
    today: 'آج',
    summary: 'براہِ کرم درج ذیل غلطیاں درست کریں:',
  },
};

/**
 * Adds a locale or merges messages into an existing one.
 *   addLocale('ur', { required: '{field} لازمی ہے۔' })
 */
function addLocale(locale, dict) {
  const key = String(locale);
  messages[key] = Object.assign(messages[key] || {}, dict);
  return messages[key];
}

// --- src/rules.js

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


const rules = Object.create(null);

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
function addRule(name, validate, options = {}) {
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
function removeRule(name) {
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
function toNumber(value) {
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
function parseDate(value) {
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
function isEmail(value) {
  const text = String(value).trim();
  return text.length <= 254 && text.lastIndexOf('@') <= 64 && EMAIL.test(text);
}

/** http(s) URL with a dotted host name or localhost. */
function isUrl(value, protocols = ['http', 'https']) {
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
function toPattern(source) {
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

// --- src/pakistan.js

// Pakistan specific rules: mobile and landline numbers, CNIC, postal codes and
// IBANs. Each check is also exported as a plain function.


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
function normalizeMobilePk(value) {
  const national = toNational(compact(value));
  return /^03\d{9}$/.test(national) ? national : null;
}

/** True for a valid Pakistani mobile number in any common format. */
function isMobilePk(value) {
  return normalizeMobilePk(value) !== null;
}

/**
 * Formats a mobile number as "0300-1234567" (style "local", the default) or
 * "+92 300 1234567" (style "international"). Returns null for invalid input.
 */
function formatMobilePk(value, style = 'local') {
  const n = normalizeMobilePk(value);
  if (!n) return null;
  return style === 'international' ? `+92 ${n.slice(1, 4)} ${n.slice(4)}` : `${n.slice(0, 4)}-${n.slice(4)}`;
}

/**
 * True for a Pakistani landline (with area code, like 021 34567890 or
 * 042-35761234), a UAN (111-123-456) or a mobile number.
 */
function isPhonePk(value) {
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
function formatCnic(value) {
  const text = toAsciiDigits(value).trim();
  const match = /^(\d{5})[-\s]?(\d{7})[-\s]?(\d)$/.exec(text);
  if (!match || match[1][0] === '0') return null;
  // Mixed separators like "12345-1234567 1" are rejected.
  const seps = text.replace(/\d/g, '');
  if (seps && seps !== '--' && seps !== '  ') return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** True for a well formed 13 digit CNIC. */
function isCnic(value) {
  return formatCnic(value) !== null;
}

/** True for a 5 digit Pakistan Post code such as 75500 or 54000. */
function isPostalPk(value) {
  return /^[1-9]\d{4}$/.test(toAsciiDigits(value).trim());
}

/**
 * True for a Pakistani IBAN: PK, 2 check digits, a 4 letter bank code and a
 * 16 character account number, with a valid ISO 13616 (mod 97) checksum.
 */
function isIbanPk(value) {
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

// --- src/remote.js

// The built-in async rule "remote:<url>". It sends a GET request with the
// field value and reads the JSON answer:
//   true / { "valid": true }                        valid
//   false / { "valid": false }                      invalid, default message
//   "Taken" / { "valid": false, "message": "..." }  invalid with this message
// Network errors and non-2xx responses let the value through: the server
// still validates on submit, and a flaky endpoint should not lock the form.


/** Builds the URL used by the remote rule: ?<field name>=<value>. */
function remoteUrl(url, name, value) {
  const base = typeof location !== 'undefined' && location.href ? location.href : 'http://localhost/';
  const target = new URL(url, base);
  target.searchParams.set(name || 'value', Array.isArray(value) ? value.join(',') : String(value));
  return target.toString();
}

addRule(
  'remote',
  async (value, [url], ctx = {}) => {
    if (typeof fetch !== 'function' || !url) return true;
    let response;
    try {
      response = await fetch(remoteUrl(url, ctx.name, value), {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        signal: ctx.signal || undefined,
      });
    } catch (error) {
      if (error && error.name === 'AbortError') throw error;
      return true;
    }
    if (!response.ok) return true;
    let data;
    try {
      data = await response.json();
    } catch {
      return true;
    }
    if (typeof data === 'boolean' || typeof data === 'string') return data;
    if (data && typeof data === 'object' && 'valid' in data) return { valid: !!data.valid, message: data.message };
    return true;
  },
  { async: true, raw: true }
);

// --- src/core.js

// Rule parsing, message lookup and the validation runner. No DOM here: the
// same functions validate a value in a form, in a test or on a Node server.


/**
 * Parses a rule string into a list of { name, params }.
 *
 *   parseRules('required|minlength:3|in:a,b,c')
 *   // [{ name: 'required', params: [] }, { name: 'minlength', params: ['3'] },
 *   //  { name: 'in', params: ['a', 'b', 'c'] }]
 *
 * Use "\|" for a literal pipe inside a pattern: "pattern:^(a\|b)$".
 * Arrays of strings or of { name, params } objects are accepted too.
 */
function parseRules(input) {
  if (input == null || input === '') return [];
  if (Array.isArray(input)) {
    return input.flatMap((item) =>
      typeof item === 'string'
        ? parseRules(item)
        : item && item.name
          ? [{ name: String(item.name).toLowerCase(), params: (item.params || []).map(String) }]
          : []
    );
  }
  const text = String(input);
  const parts = [];
  let current = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && text[i + 1] === '|') {
      current += '|';
      i++;
    } else if (ch === '|') {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);

  const list = [];
  for (const part of parts) {
    const raw = part.trim();
    if (!raw) continue;
    const colon = raw.indexOf(':');
    const name = (colon < 0 ? raw : raw.slice(0, colon)).trim().toLowerCase();
    const arg = colon < 0 ? null : raw.slice(colon + 1);
    let params = [];
    if (arg !== null) {
      const def = rules[name];
      params = def && def.raw ? [arg.trim()] : arg.split(',').map((p) => p.trim());
    }
    list.push({ name, params });
  }
  return list;
}

/**
 * Returns the rules ready to run: duplicates removed (the last one wins),
 * "required" first, then sync rules, then async rules. Unknown rule names
 * throw, so typos are caught early.
 */
function prepareRules(input) {
  const byName = new Map();
  for (const rule of parseRules(input)) {
    const def = rules[rule.name];
    if (!def) throw new Error(`form-validator-lite: unknown rule "${rule.name}"`);
    byName.set(rule.name, { ...rule, def });
  }
  const order = (r) => (r.def.empty ? 0 : r.def.async ? 2 : 1);
  return [...byName.values()].sort((a, b) => order(a) - order(b));
}

/**
 * Finds the message for a failed rule. Lookup order:
 *   1. ctx.customMessage(rule), for per-field data-msg-* attributes
 *   2. ctx.messages[locale][rule], then ctx.messages[rule] (options.messages)
 *   3. the locale's built-in message, then English
 *   4. the locale's "invalid" message
 */
function resolveMessage(rule, params = [], ctx = {}) {
  const locale = ctx.locale || 'en';
  const base = String(locale).split('-')[0];
  const def = rules[rule];
  const fallbackLabel =
    (messages[locale] && messages[locale].field) || (messages[base] && messages[base].field) || messages.en.field;
  const vars = Object.assign(
    { field: ctx.label || fallbackLabel, value: ctx.value == null ? '' : String(ctx.value) },
    params.reduce((acc, p, i) => ((acc[i] = p), acc), {}),
    def && def.vars ? def.vars(params, ctx) : {}
  );
  const custom = typeof ctx.customMessage === 'function' ? ctx.customMessage(rule) : null;
  const extra = ctx.messages || {};
  const candidates = [
    custom,
    extra[locale] && extra[locale][rule],
    extra[base] && extra[base][rule],
    typeof extra[rule] === 'string' ? extra[rule] : null,
    messages[locale] && messages[locale][rule],
    messages[base] && messages[base][rule],
    messages.en[rule],
    messages[locale] && messages[locale].invalid,
    messages[base] && messages[base].invalid,
    messages.en.invalid,
  ];
  const template = candidates.find((t) => typeof t === 'string' && t !== '');
  return format(template, vars);
}

// Only `true` (or { valid: true }) passes. Anything else, including a missing
// return value, fails, so a rule that forgets to return never lets bad data in.
function outcome(out, entry, value, ctx) {
  if (out === true) return null;
  if (out && typeof out === 'object' && 'valid' in out) {
    if (out.valid) return null;
    out = out.message || false;
  }
  if (out === true) return null;
  const message =
    typeof out === 'string' && out !== '' ? out : resolveMessage(entry.name, entry.params, { ...ctx, value });
  return { valid: false, rule: entry.name, params: entry.params, message };
}

/**
 * Runs prepared rules. Returns a result object straight away when every rule
 * that ran was synchronous, or a Promise when an async rule was reached.
 * With `includeAsync` false, async rules are skipped.
 */
function runRules(value, list, ctx = {}, includeAsync = true) {
  const empty = isEmpty(value);
  const step = (start) => {
    for (let i = start; i < list.length; i++) {
      const entry = list[i];
      if (empty && !entry.def.empty) continue;
      if (entry.def.async && !includeAsync) continue;
      const out = entry.def.validate(value, entry.params, ctx);
      if (isThenable(out)) {
        return Promise.resolve(out).then((resolved) => outcome(resolved, entry, value, ctx) || step(i + 1));
      }
      const failed = outcome(out, entry, value, ctx);
      if (failed) return failed;
    }
    return { valid: true };
  };
  return step(0);
}

/**
 * Validates a value against a rule string, without any form.
 *
 *   await validateValue('0300 1234567', 'required|mobile-pk')
 *   // { valid: true }
 *   await validateValue('', 'required', { label: 'Name', locale: 'ur' })
 *   // { valid: false, rule: 'required', params: [], message: 'Name لازمی ہے۔' }
 *
 * Options: locale, label, messages and context (extra fields for ctx, such as
 * valueOf for match/different).
 */
function validateValue(value, ruleList, options = {}) {
  try {
    const list = prepareRules(ruleList);
    const ctx = { ...options.context, locale: options.locale || 'en', label: options.label || '', messages: options.messages };
    return Promise.resolve(runRules(value, list, ctx, true));
  } catch (error) {
    return Promise.reject(error);
  }
}

/** Like validateValue, but synchronous: async rules are skipped. */
function validateValueSync(value, ruleList, options = {}) {
  const list = prepareRules(ruleList);
  const ctx = { ...options.context, locale: options.locale || 'en', label: options.label || '', messages: options.messages };
  return runRules(value, list, ctx, false);
}

// --- src/dom.js

// The form layer: reads rules from attributes, validates on blur, input and
// submit, and keeps the error text, aria-invalid and aria-describedby in step.


const DEFAULTS = {
  locale: null,
  trigger: 'blur',
  debounce: 300,
  focusInvalid: true,
  summary: null,
  errorClass: 'fvl-error',
  invalidClass: 'is-invalid',
  validClass: 'is-valid',
  pendingClass: 'is-pending',
  messages: null,
  onSubmit: null,
  onInvalid: null,
  onFieldValidated: null,
};

const FIELD_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
const SKIP_TYPES = new Set(['submit', 'reset', 'button', 'image']);

let instances = 0;
let idCounter = 0;

function report(error) {
  if (typeof console !== 'undefined') console.error('form-validator-lite:', error);
}

function typeOf(field) {
  return String(field.type || field.getAttribute('type') || '').toLowerCase();
}

function isGroupField(field) {
  const type = typeOf(field);
  return type === 'checkbox' || type === 'radio';
}

function attrValue(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function insertAfter(ref, el) {
  ref.parentNode.insertBefore(el, ref.nextSibling);
}

function readFormOptions(form) {
  const out = {};
  const get = (name) => (form.hasAttribute(name) ? form.getAttribute(name) : null);
  if (get('data-locale')) out.locale = get('data-locale');
  if (get('data-trigger')) out.trigger = get('data-trigger');
  if (get('data-debounce') !== null && get('data-debounce') !== '') out.debounce = Number(get('data-debounce'));
  if (get('data-summary') !== null) out.summary = get('data-summary') || true;
  return out;
}

/**
 * Validates one form. Usually made with createValidator(form, options) or
 * autoInit() for every <form data-validate>.
 */
class FormValidator {
  constructor(form, options = {}) {
    if (typeof form === 'string' && typeof document !== 'undefined') form = document.querySelector(form);
    if (!form || typeof form.addEventListener !== 'function') {
      throw new TypeError('form-validator-lite: a form element is required');
    }
    if (form.__formValidator) form.__formValidator.destroy();

    this.form = form;
    this.options = { ...DEFAULTS, ...readFormOptions(form), ...options };
    this.id = ++instances;
    this.state = new Map();
    this.submitted = false;
    this.validating = false;
    this._bypass = false;
    this._summary = null;
    this._createdSummary = false;
    this._hadNovalidate = form.hasAttribute('novalidate');

    form.setAttribute('novalidate', '');
    this._onSubmit = this._onSubmit.bind(this);
    this._onFocusOut = this._onFocusOut.bind(this);
    this._onInput = this._onInput.bind(this);
    this._onChange = this._onChange.bind(this);
    this._onReset = this._onReset.bind(this);
    form.addEventListener('submit', this._onSubmit);
    form.addEventListener('focusout', this._onFocusOut);
    form.addEventListener('input', this._onInput);
    form.addEventListener('change', this._onChange);
    form.addEventListener('reset', this._onReset);
    form.__formValidator = this;

    // Error elements exist from the start, so their live region is already in
    // the page when the first message is written into it.
    for (const field of this.fields()) this._errorElement(field);
  }

  /** The active locale: options.locale, then the form's lang, then "en". */
  get locale() {
    const wanted = this.options.locale || this._langOf(this.form) || 'en';
    if (messages[wanted]) return wanted;
    const base = String(wanted).split('-')[0].toLowerCase();
    return messages[base] ? base : 'en';
  }

  _langOf(el) {
    const host = el && typeof el.closest === 'function' ? el.closest('[lang]') : null;
    return host ? host.getAttribute('lang') : null;
  }

  // ---------------------------------------------------------------- fields

  _isField(el) {
    if (!el || !FIELD_TAGS.has(String(el.tagName).toUpperCase())) return false;
    if (el.disabled || el.hasAttribute('data-novalidate')) return false;
    const type = typeOf(el);
    if (SKIP_TYPES.has(type)) return false;
    if (type === 'hidden' && !el.hasAttribute('data-rules')) return false;
    return true;
  }

  _members(field) {
    if (!isGroupField(field) || !field.name) return [field];
    const type = typeOf(field);
    return Array.from(this.form.elements || []).filter((el) => el.name === field.name && typeOf(el) === type);
  }

  _key(field) {
    if (isGroupField(field) && field.name) return `group:${field.name}`;
    return `field:${this._ensureId(field)}`;
  }

  _ensureId(field) {
    if (!field.id) {
      const slug = String(field.name || 'field').replace(/[^\w-]+/g, '-');
      field.setAttribute('id', `fvl${this.id}-${slug}-${++idCounter}`);
    }
    return field.id;
  }

  _state(key) {
    let st = this.state.get(key);
    if (!st) {
      st = { touched: false, token: 0, timer: null, controller: null, result: null, cache: null, promise: null, errorEl: null, createdError: false };
      this.state.set(key, st);
    }
    return st;
  }

  /** The fields that have rules; one entry per checkbox or radio group. */
  fields() {
    const out = [];
    const groups = new Set();
    for (const el of Array.from(this.form.elements || [])) {
      if (!this._isField(el)) continue;
      if (isGroupField(el) && el.name) {
        const key = typeOf(el) + ':' + el.name;
        if (groups.has(key)) continue;
        groups.add(key);
      }
      if (this._hasRules(el)) out.push(el);
    }
    return out;
  }

  /** Finds a field by name, id or "#id". */
  findField(ref) {
    if (ref && typeof ref === 'object') return ref;
    const text = String(ref || '');
    const id = text.startsWith('#') ? text.slice(1) : null;
    for (const el of Array.from(this.form.elements || [])) {
      if (id !== null ? el.id === id : el.name === text || el.id === text) return el;
    }
    return null;
  }

  /**
   * The rules of a field: native attributes (required, type=email|url|number,
   * min, max, minlength, maxlength, pattern) plus data-rules. A rule in
   * data-rules replaces the native one with the same name.
   */
  rulesFor(field) {
    const members = this._members(field);
    const list = [];
    const type = typeOf(field);
    const attr = (name) => (field.hasAttribute(name) ? field.getAttribute(name) : null);
    if (members.some((m) => m.hasAttribute('required'))) list.push('required');
    if (type === 'email' || type === 'url' || type === 'number') list.push(type);
    for (const name of ['min', 'max', 'minlength', 'maxlength']) {
      const v = attr(name);
      if (v !== null && v.trim() !== '' && !(name === 'maxlength' && Number(v) < 0)) list.push({ name, params: [v.trim()] });
    }
    const pattern = attr('pattern');
    if (pattern) list.push({ name: 'pattern', params: [pattern] });
    const holder = members.find((m) => m.hasAttribute('data-rules'));
    if (holder) list.push(...parseRules(holder.getAttribute('data-rules')));
    return prepareRules(list);
  }

  /** The value a rule sees: a string, or an array for groups and multiple selects. */
  valueOf(field) {
    field = this.findField(field);
    if (!field) return undefined;
    const type = typeOf(field);
    if (isGroupField(field)) {
      const members = this._members(field);
      if (type === 'radio') {
        const checked = members.find((m) => m.checked);
        return checked ? String(checked.value) : '';
      }
      if (members.length === 1) return field.checked ? String(field.value || 'on') : '';
      return members.filter((m) => m.checked).map((m) => String(m.value));
    }
    if (String(field.tagName).toUpperCase() === 'SELECT' && field.multiple) {
      return Array.from(field.options || []).filter((o) => o.selected).map((o) => String(o.value));
    }
    const value = field.value == null ? '' : String(field.value);
    if (type === 'email' && field.multiple) return value.split(',').map((v) => v.trim()).filter(Boolean);
    return value;
  }

  /** The label used in messages: data-label-<locale>, data-label, <legend>, <label>, aria-label, name. */
  labelOf(field) {
    field = this.findField(field);
    if (!field) return '';
    const locale = this.locale;
    const base = locale.split('-')[0];
    for (const name of [`data-label-${locale.toLowerCase()}`, `data-label-${base}`, 'data-label']) {
      if (field.hasAttribute(name)) return field.getAttribute(name);
    }
    if (isGroupField(field) && this._members(field).length > 1) {
      const fieldset = typeof field.closest === 'function' ? field.closest('fieldset') : null;
      const legend = fieldset && fieldset.querySelector('legend');
      if (legend && legend.textContent.trim()) return cleanLabel(legend.textContent);
    }
    const label = field.labels && field.labels[0];
    if (label && label.textContent.trim()) return cleanLabel(label.textContent);
    if (field.hasAttribute('aria-label')) return cleanLabel(field.getAttribute('aria-label'));
    return humanize(field.name || field.id);
  }

  _ctx(field, value) {
    const locale = this.locale;
    const base = locale.split('-')[0];
    return {
      field,
      form: this.form,
      validator: this,
      name: field.name || field.id || '',
      label: this.labelOf(field),
      locale,
      value,
      messages: this.options.messages,
      valueOf: (ref) => (this.findField(ref) ? this.valueOf(ref) : undefined),
      labelOf: (ref) => (this.findField(ref) ? this.labelOf(ref) : String(ref)),
      customMessage: (rule) => {
        for (const name of [`data-msg-${rule}-${locale.toLowerCase()}`, `data-msg-${rule}-${base}`, `data-msg-${rule}`, 'data-msg']) {
          if (field.hasAttribute(name)) return field.getAttribute(name);
        }
        return null;
      },
      signal: null,
    };
  }

  // ------------------------------------------------------------ validation

  /**
   * Validates one field (element, name or "#id") and updates its error.
   * Resolves to { valid } or { valid: false, rule, params, message }.
   */
  validateField(fieldRef, opts = {}) {
    const field = this.findField(fieldRef);
    if (!field || !this._isField(field)) return Promise.resolve({ valid: true });
    const st = this._state(this._key(field));
    const promise = this._run(field, st, opts);
    st.promise = promise;
    return promise;
  }

  async _run(field, st, opts) {
    const token = ++st.token;
    if (st.controller) {
      st.controller.abort();
      st.controller = null;
    }
    if (st.timer) {
      clearTimeout(st.timer.id);
      st.timer.resolve();
      st.timer = null;
    }

    let list;
    try {
      list = this.rulesFor(field);
    } catch (error) {
      report(error);
      return { valid: true };
    }
    const value = this.valueOf(field);
    const ctx = this._ctx(field, value);
    let result;
    try {
      result = runRules(value, list, ctx, false);
    } catch (error) {
      report(error);
      result = { valid: true };
    }

    const asyncRules = list.filter((r) => r.def.async);
    if (result.valid && asyncRules.length && opts.async !== false && !isEmpty(value)) {
      // Cached per value, not per locale: switching the language must not
      // call the server again, so a cached message is translated here.
      const cacheKey = JSON.stringify([value, asyncRules.map((r) => [r.name, r.params])]);
      if (st.cache && st.cache.key === cacheKey) {
        result = st.cache.result;
        if (!result.valid && !st.cache.custom) result = { ...result, message: resolveMessage(result.rule, result.params, ctx) };
      } else {
        this._render(field, null, true);
        const wait = opts.debounce || 0;
        if (wait > 0) {
          await new Promise((resolve) => {
            st.timer = { id: setTimeout(resolve, wait), resolve };
          });
          st.timer = null;
          if (token !== st.token) return st.promise;
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        st.controller = controller;
        ctx.signal = controller ? controller.signal : null;
        try {
          result = await runRules(value, asyncRules, ctx, true);
        } catch (error) {
          if (token !== st.token) return st.promise;
          report(error);
          result = { valid: true };
        }
        if (token !== st.token) return st.promise;
        st.controller = null;
        const custom = !result.valid && result.message !== resolveMessage(result.rule, result.params, ctx);
        st.cache = { key: cacheKey, result, custom };
      }
    }

    st.result = result;
    this._render(field, result, false);
    if (typeof this.options.onFieldValidated === 'function') this.options.onFieldValidated(field, result, this);
    return result;
  }

  /**
   * Validates every field and updates the summary.
   * Resolves to { valid, errors: [{ field, name, rule, message }] }.
   */
  async validate() {
    const fields = this.fields();
    const results = await Promise.all(
      fields.map((field) => {
        this._state(this._key(field)).touched = true;
        return this.validateField(field);
      })
    );
    const errors = [];
    results.forEach((result, i) => {
      if (result && !result.valid) {
        const field = fields[i];
        errors.push({ field, name: field.name || field.id, rule: result.rule, message: result.message });
      }
    });
    this._renderSummary(errors);
    return { valid: errors.length === 0, errors };
  }

  /** The current errors, without validating again. */
  get errors() {
    const out = [];
    for (const field of this.fields()) {
      const st = this.state.get(this._key(field));
      if (st && st.result && !st.result.valid) {
        out.push({ field, name: field.name || field.id, rule: st.result.rule, message: st.result.message });
      }
    }
    return out;
  }

  // -------------------------------------------------------------- rendering

  _errorElement(field) {
    const st = this._state(this._key(field));
    if (st.errorEl) return st.errorEl;
    const id = this._ensureId(field);
    let el = null;
    if (field.name) el = this.form.querySelector(`[data-error-for="${attrValue(field.name)}"]`);
    if (!el) el = this.form.querySelector(`[data-error-for="#${attrValue(id)}"]`);
    if (el) {
      st.createdError = false;
    } else {
      const doc = this.form.ownerDocument || document;
      el = doc.createElement('div');
      el.className = this.options.errorClass;
      this._placeError(field, el);
      st.createdError = true;
    }
    if (!el.id) el.setAttribute('id', `${id}-error`);
    if (!el.hasAttribute('aria-live')) el.setAttribute('aria-live', 'polite');
    if (!String(el.textContent || '').trim()) el.hidden = true;
    st.errorEl = el;
    return el;
  }

  _placeError(field, el) {
    const members = this._members(field);
    if (members.length > 1) {
      const fieldset = typeof field.closest === 'function' ? field.closest('fieldset') : null;
      if (fieldset && fieldset !== this.form && this.form.contains(fieldset)) {
        fieldset.appendChild(el);
        return;
      }
    }
    const last = members[members.length - 1];
    const parent = last.parentNode;
    const anchor = parent && String(parent.tagName).toUpperCase() === 'LABEL' ? parent : last;
    insertAfter(anchor, el);
  }

  _render(field, result, pending) {
    const o = this.options;
    const members = this._members(field);
    const el = this._errorElement(field);
    const locale = this.locale;
    el.setAttribute('lang', locale);
    el.setAttribute('dir', isRtlLocale(locale) ? 'rtl' : 'ltr');

    if (pending) {
      el.textContent = resolveMessage('pending', [], { locale, messages: o.messages });
      el.hidden = false;
      el.classList.add('fvl-pending');
      for (const m of members) {
        m.setAttribute('aria-busy', 'true');
        m.classList.add(o.pendingClass);
      }
      return;
    }

    el.classList.remove('fvl-pending');
    const invalid = !!result && !result.valid;
    const showValid = !!result && result.valid && !isEmpty(this.valueOf(field));
    el.textContent = invalid ? result.message : '';
    el.hidden = !invalid;
    for (const m of members) {
      m.removeAttribute('aria-busy');
      m.classList.remove(o.pendingClass);
      const described = invalid ? addToken(m.getAttribute('aria-describedby'), el.id) : removeToken(m.getAttribute('aria-describedby'), el.id);
      if (described) m.setAttribute('aria-describedby', described);
      else m.removeAttribute('aria-describedby');
      if (invalid) {
        m.setAttribute('aria-invalid', 'true');
        m.classList.add(o.invalidClass);
        m.classList.remove(o.validClass);
      } else {
        m.removeAttribute('aria-invalid');
        m.classList.remove(o.invalidClass);
        if (showValid && o.validClass) m.classList.add(o.validClass);
        else m.classList.remove(o.validClass);
      }
    }
  }

  _clearField(field) {
    const st = this.state.get(this._key(field));
    if (!st || !st.errorEl) return;
    this._render(field, null, false);
  }

  _summaryElement(create) {
    const s = this.options.summary;
    if (!s) return null;
    if (this._summary) return this._summary;
    let el = null;
    if (typeof s === 'object') el = s;
    else if (typeof s === 'string') {
      el = this.form.querySelector(s);
      const doc = this.form.ownerDocument;
      if (!el && s.startsWith('#') && doc && doc.getElementById) el = doc.getElementById(s.slice(1));
    }
    if (!el && create) {
      const doc = this.form.ownerDocument || document;
      el = doc.createElement('div');
      this.form.insertBefore(el, this.form.firstChild);
      this._createdSummary = true;
    }
    if (el) {
      el.classList.add('fvl-summary');
      el.setAttribute('tabindex', '-1');
      if (!el.id) el.setAttribute('id', `fvl${this.id}-summary`);
      this._summary = el;
    }
    return el;
  }

  _renderSummary(errors) {
    const el = this._summaryElement(errors.length > 0);
    if (!el) return;
    el.textContent = '';
    if (!errors.length) {
      el.hidden = true;
      return;
    }
    const doc = this.form.ownerDocument || document;
    const locale = this.locale;
    el.setAttribute('lang', locale);
    el.setAttribute('dir', isRtlLocale(locale) ? 'rtl' : 'ltr');
    const title = doc.createElement('p');
    title.className = 'fvl-summary-title';
    title.setAttribute('id', `${el.id}-title`);
    title.textContent = resolveMessage('summary', [], { locale, messages: this.options.messages });
    el.setAttribute('aria-labelledby', title.id);
    const list = doc.createElement('ul');
    for (const error of errors) {
      const item = doc.createElement('li');
      const link = doc.createElement('a');
      link.setAttribute('href', `#${error.field.id}`);
      link.textContent = error.message;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        error.field.focus();
      });
      item.appendChild(link);
      list.appendChild(item);
    }
    el.appendChild(title);
    el.appendChild(list);
    el.hidden = false;
  }

  _focusInvalid(errors) {
    if (!this.options.focusInvalid || !errors.length) return;
    const summary = this._summaryElement(false);
    if (summary && !summary.hidden) summary.focus();
    else errors[0].field.focus();
  }

  // ----------------------------------------------------------------- events

  _fieldFromEvent(event) {
    const target = event.target;
    if (!this._isField(target)) return null;
    const members = this._members(target);
    return members[0] || target;
  }

  _hasRules(field) {
    try {
      return this.rulesFor(field).length > 0;
    } catch (error) {
      report(error);
      return false;
    }
  }

  _shouldValidateLive(st) {
    return this.options.trigger === 'input' || st.touched || this.submitted;
  }

  _onFocusOut(event) {
    const field = this._fieldFromEvent(event);
    if (!field || !this._hasRules(field)) return;
    const next = event.relatedTarget;
    if (next && isGroupField(field) && this._members(field).includes(next)) return;
    if (this.options.trigger === 'submit' && !this.submitted) return;
    const st = this._state(this._key(field));
    st.touched = true;
    this.validateField(field).then(() => this._revalidateDependents(field));
  }

  _onInput(event) {
    const field = this._fieldFromEvent(event);
    if (!field || isGroupField(field) || String(field.tagName).toUpperCase() === 'SELECT') return;
    if (!this._hasRules(field)) return;
    const st = this._state(this._key(field));
    if (!this._shouldValidateLive(st)) return;
    this.validateField(field, { debounce: this.options.debounce }).then(() => this._revalidateDependents(field));
  }

  _onChange(event) {
    const field = this._fieldFromEvent(event);
    if (!field) return;
    const type = typeOf(field);
    const choice = isGroupField(field) || type === 'file' || String(field.tagName).toUpperCase() === 'SELECT';
    if (!choice || !this._hasRules(field)) return;
    const st = this._state(this._key(field));
    if (this.options.trigger !== 'submit' || this.submitted) st.touched = true;
    if (!this._shouldValidateLive(st)) return;
    this.validateField(field).then(() => this._revalidateDependents(field));
  }

  _revalidateDependents(field) {
    const refs = new Set([field.name, field.id, `#${field.id}`].filter(Boolean));
    for (const other of this.fields()) {
      if (other === field) continue;
      const st = this.state.get(this._key(other));
      if (!st || !st.touched) continue;
      let list;
      try {
        list = this.rulesFor(other);
      } catch {
        continue;
      }
      if (list.some((r) => (r.name === 'match' || r.name === 'different') && refs.has(r.params[0]))) {
        this.validateField(other);
      }
    }
  }

  _onSubmit(event) {
    if (this._bypass) return;
    event.preventDefault();
    if (this.validating) return;
    this.submitted = true;
    this.validating = true;
    this.form.setAttribute('aria-busy', 'true');
    const submitter = event.submitter || null;
    return this.validate().then(
      (outcome) => {
        this.validating = false;
        this.form.removeAttribute('aria-busy');
        if (!outcome.valid) {
          this._focusInvalid(outcome.errors);
          if (typeof this.options.onInvalid === 'function') this.options.onInvalid(outcome.errors, this);
          return outcome;
        }
        if (typeof this.options.onSubmit === 'function') {
          this.options.onSubmit(event, this);
          return outcome;
        }
        this._submitNatively(submitter);
        return outcome;
      },
      (error) => {
        this.validating = false;
        this.form.removeAttribute('aria-busy');
        report(error);
      }
    );
  }

  _submitNatively(submitter) {
    this._bypass = true;
    try {
      if (typeof this.form.requestSubmit === 'function') {
        try {
          this.form.requestSubmit(submitter || undefined);
        } catch {
          this.form.requestSubmit();
        }
      } else {
        this.form.submit();
      }
    } finally {
      this._bypass = false;
    }
  }

  _onReset() {
    this.reset();
  }

  // ------------------------------------------------------------- public API

  /** Switches the message language and re-renders visible errors. */
  setLocale(locale) {
    this.options.locale = locale;
    const pending = [];
    for (const field of this.fields()) {
      const st = this.state.get(this._key(field));
      if (st && st.result) pending.push(this.validateField(field));
    }
    return Promise.all(pending).then(() => {
      if (this._summary && !this._summary.hidden) this._renderSummary(this.errors);
    });
  }

  /** Clears every error and state; the form looks untouched again. */
  reset() {
    this.submitted = false;
    for (const field of this.fields()) this._clearField(field);
    for (const st of this.state.values()) {
      st.token++;
      if (st.timer) {
        clearTimeout(st.timer.id);
        st.timer.resolve();
      }
      if (st.controller) st.controller.abort();
      Object.assign(st, { touched: false, timer: null, controller: null, result: null, cache: null, promise: null });
    }
    if (this._summary) {
      this._summary.textContent = '';
      this._summary.hidden = true;
    }
  }

  /** Removes the listeners and the elements this validator added. */
  destroy() {
    this.reset();
    const form = this.form;
    form.removeEventListener('submit', this._onSubmit);
    form.removeEventListener('focusout', this._onFocusOut);
    form.removeEventListener('input', this._onInput);
    form.removeEventListener('change', this._onChange);
    form.removeEventListener('reset', this._onReset);
    for (const st of this.state.values()) {
      if (st.createdError && st.errorEl && st.errorEl.parentNode) st.errorEl.parentNode.removeChild(st.errorEl);
    }
    if (this._createdSummary && this._summary && this._summary.parentNode) this._summary.parentNode.removeChild(this._summary);
    this.state.clear();
    this._summary = null;
    if (!this._hadNovalidate) form.removeAttribute('novalidate');
    if (form.__formValidator === this) delete form.__formValidator;
  }
}

/** Creates a validator for one form (an element or a CSS selector). */
function createValidator(form, options) {
  return new FormValidator(form, options);
}

/** Creates validators for every <form data-validate> inside root. */
function autoInit(root, options) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope) return [];
  return Array.from(scope.querySelectorAll('form[data-validate]')).map((form) => new FormValidator(form, options));
}

export {
  toAsciiDigits,
  isEmpty,
  format,
  humanize,
  messages,
  addLocale,
  rules,
  addRule,
  removeRule,
  toNumber,
  parseDate,
  isEmail,
  isUrl,
  toPattern,
  normalizeMobilePk,
  isMobilePk,
  formatMobilePk,
  isPhonePk,
  formatCnic,
  isCnic,
  isPostalPk,
  isIbanPk,
  parseRules,
  prepareRules,
  resolveMessage,
  runRules,
  validateValue,
  validateValueSync,
  remoteUrl,
  FormValidator,
  createValidator,
  autoInit,
};

export default {
  toAsciiDigits,
  isEmpty,
  format,
  humanize,
  messages,
  addLocale,
  rules,
  addRule,
  removeRule,
  toNumber,
  parseDate,
  isEmail,
  isUrl,
  toPattern,
  normalizeMobilePk,
  isMobilePk,
  formatMobilePk,
  isPhonePk,
  formatCnic,
  isCnic,
  isPostalPk,
  isIbanPk,
  parseRules,
  prepareRules,
  resolveMessage,
  runRules,
  validateValue,
  validateValueSync,
  remoteUrl,
  FormValidator,
  createValidator,
  autoInit,
};
