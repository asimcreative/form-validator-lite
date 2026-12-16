// Small helpers shared by the rules, the validation core and the DOM layer.
// Nothing in this file touches the DOM.

const URDU_DIGITS = /[۰-۹٠-٩]/g;

/**
 * Converts Urdu / Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII 0-9,
 * so "۰۳۰۰" validates the same as "0300".
 */
export function toAsciiDigits(value) {
  return String(value).replace(URDU_DIGITS, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/** True for '', whitespace, null, undefined, false and empty arrays. */
export function isEmpty(value) {
  if (value == null || value === false) return true;
  if (Array.isArray(value)) return value.length === 0;
  return String(value).trim() === '';
}

/**
 * Replaces {name} placeholders. Unknown placeholders are left as they are,
 * so a typo in a message is visible instead of silently disappearing.
 */
export function format(template, vars = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) && vars[key] != null ? String(vars[key]) : match
  );
}

/** "first_name" or "firstName" to "First name", used when a field has no label. */
export function humanize(name) {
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
export function cleanLabel(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/[*:：]+\s*$/u, '')
    .replace(/\s*\*\s*/g, ' ')
    .trim();
}

/** Adds an id to a space separated token list such as aria-describedby. */
export function addToken(list, token) {
  const tokens = String(list || '').split(/\s+/).filter(Boolean);
  if (!tokens.includes(token)) tokens.push(token);
  return tokens.join(' ');
}

/** Removes an id from a space separated token list. */
export function removeToken(list, token) {
  return String(list || '')
    .split(/\s+/)
    .filter((t) => t && t !== token)
    .join(' ');
}

/** True if the value is a thenable (a Promise or a Promise-like object). */
export function isThenable(value) {
  return value != null && typeof value.then === 'function';
}

const RTL_LOCALES = /^(ur|ar|fa|ps|sd|ug|he|yi|dv|ckb)(-|$)/i;

/** True for right-to-left locales such as "ur", "ur-PK", "ar" and "fa". */
export function isRtlLocale(locale) {
  return RTL_LOCALES.test(String(locale || ''));
}
