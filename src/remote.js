// The built-in async rule "remote:<url>". It sends a GET request with the
// field value and reads the JSON answer:
//   true / { "valid": true }                        valid
//   false / { "valid": false }                      invalid, default message
//   "Taken" / { "valid": false, "message": "..." }  invalid with this message
// Network errors and non-2xx responses let the value through: the server
// still validates on submit, and a flaky endpoint should not lock the form.

import { addRule } from './rules.js';

/** Builds the URL used by the remote rule: ?<field name>=<value>. */
export function remoteUrl(url, name, value) {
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
