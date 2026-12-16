// Rule parsing, message lookup and the validation runner. No DOM here: the
// same functions validate a value in a form, in a test or on a Node server.

import { format, isEmpty, isThenable } from './utils.js';
import { messages } from './messages.js';
import { rules } from './rules.js';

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
export function parseRules(input) {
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
export function prepareRules(input) {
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
export function resolveMessage(rule, params = [], ctx = {}) {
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
export function runRules(value, list, ctx = {}, includeAsync = true) {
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
export function validateValue(value, ruleList, options = {}) {
  try {
    const list = prepareRules(ruleList);
    const ctx = { ...options.context, locale: options.locale || 'en', label: options.label || '', messages: options.messages };
    return Promise.resolve(runRules(value, list, ctx, true));
  } catch (error) {
    return Promise.reject(error);
  }
}

/** Like validateValue, but synchronous: async rules are skipped. */
export function validateValueSync(value, ruleList, options = {}) {
  const list = prepareRules(ruleList);
  const ctx = { ...options.context, locale: options.locale || 'en', label: options.label || '', messages: options.messages };
  return runRules(value, list, ctx, false);
}
