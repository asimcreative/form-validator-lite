// The form layer: reads rules from attributes, validates on blur, input and
// submit, and keeps the error text, aria-invalid and aria-describedby in step.

import { isEmpty, cleanLabel, humanize, addToken, removeToken, isRtlLocale } from './utils.js';
import { messages } from './messages.js';
import { parseRules, prepareRules, runRules, resolveMessage } from './core.js';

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
let generatedIds = 0;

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
export class FormValidator {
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
      field.setAttribute('id', `fvl${this.id}-${slug}-${++generatedIds}`);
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
export function createValidator(form, options) {
  return new FormValidator(form, options);
}

/** Creates validators for every <form data-validate> inside root. */
export function autoInit(root, options) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope) return [];
  return Array.from(scope.querySelectorAll('form[data-validate]')).map((form) => new FormValidator(form, options));
}
