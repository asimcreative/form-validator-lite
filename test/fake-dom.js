// A very small DOM stand-in for the tests: just the parts form-validator-lite
// uses (attributes, a tree, simple selectors, bubbling events, focus, labels
// and form.elements). It keeps the package free of test dependencies.

export class FakeEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.defaultPrevented = false;
    this.target = null;
    Object.assign(this, init);
  }

  preventDefault() {
    this.defaultPrevented = true;
  }
}

class ClassList {
  constructor(el) {
    this.el = el;
  }

  get list() {
    return (this.el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
  }

  add(...names) {
    const list = this.list;
    for (const n of names) if (n && !list.includes(n)) list.push(n);
    this.el.setAttribute('class', list.join(' '));
  }

  remove(...names) {
    this.el.setAttribute('class', this.list.filter((n) => !names.includes(n)).join(' '));
  }

  contains(name) {
    return this.list.includes(name);
  }

  toggle(name, force) {
    const on = force === undefined ? !this.contains(name) : force;
    if (on) this.add(name);
    else this.remove(name);
    return on;
  }
}

const SIMPLE = /^([a-zA-Z]*)((?:#[\w-]+|\.[\w-]+|\[[^\]]+\])*)$/;
const PART = /#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="((?:\\.|[^"\\])*)")?\]/g;

function matches(el, selector) {
  const m = SIMPLE.exec(selector.trim());
  if (!m) throw new Error(`fake-dom: unsupported selector ${selector}`);
  if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
  for (const part of m[2].matchAll(PART)) {
    if (part[1] !== undefined && el.id !== part[1]) return false;
    if (part[2] !== undefined && !el.classList.contains(part[2])) return false;
    if (part[3] !== undefined) {
      if (!el.hasAttribute(part[3])) return false;
      if (part[4] !== undefined && el.getAttribute(part[3]) !== part[4].replace(/\\(.)/g, '$1')) return false;
    }
  }
  return true;
}

const FORM_CONTROLS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'FIELDSET', 'OUTPUT']);

export class FakeElement {
  constructor(doc, tagName) {
    this.ownerDocument = doc;
    this.tagName = tagName.toUpperCase();
    this.attrs = new Map();
    this.childNodes = [];
    this.parentNode = null;
    this.listeners = new Map();
    this.text = '';
    this.value = '';
    this.checked = false;
    this.selected = false;
    this.disabled = false;
    this.multiple = false;
    this.submitCount = 0;
    this.submitters = [];
  }

  getAttribute(name) {
    const key = name.toLowerCase();
    return this.attrs.has(key) ? this.attrs.get(key) : null;
  }

  setAttribute(name, value) {
    this.attrs.set(name.toLowerCase(), String(value));
  }

  hasAttribute(name) {
    return this.attrs.has(name.toLowerCase());
  }

  removeAttribute(name) {
    this.attrs.delete(name.toLowerCase());
  }

  get id() {
    return this.getAttribute('id') || '';
  }

  set id(v) {
    this.setAttribute('id', v);
  }

  get name() {
    return this.getAttribute('name') || '';
  }

  get type() {
    if (this.tagName === 'INPUT') return (this.getAttribute('type') || 'text').toLowerCase();
    if (this.tagName === 'SELECT') return this.multiple ? 'select-multiple' : 'select-one';
    if (this.tagName === 'TEXTAREA') return 'textarea';
    if (this.tagName === 'BUTTON') return (this.getAttribute('type') || 'submit').toLowerCase();
    return '';
  }

  get className() {
    return this.getAttribute('class') || '';
  }

  set className(v) {
    this.setAttribute('class', v);
  }

  get classList() {
    return new ClassList(this);
  }

  get hidden() {
    return this.hasAttribute('hidden');
  }

  set hidden(v) {
    if (v) this.setAttribute('hidden', '');
    else this.removeAttribute('hidden');
  }

  get textContent() {
    return this.text + this.childNodes.map((c) => c.textContent).join('');
  }

  set textContent(v) {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    this.text = String(v);
  }

  get children() {
    return this.childNodes;
  }

  get firstChild() {
    return this.childNodes[0] || null;
  }

  get nextSibling() {
    if (!this.parentNode) return null;
    const siblings = this.parentNode.childNodes;
    return siblings[siblings.indexOf(this) + 1] || null;
  }

  appendChild(child) {
    return this.insertBefore(child, null);
  }

  insertBefore(child, ref) {
    if (child.parentNode) child.parentNode.removeChild(child);
    const index = ref ? this.childNodes.indexOf(ref) : -1;
    if (index < 0) this.childNodes.push(child);
    else this.childNodes.splice(index, 0, child);
    child.parentNode = this;
    return child;
  }

  removeChild(child) {
    const index = this.childNodes.indexOf(child);
    if (index >= 0) this.childNodes.splice(index, 1);
    child.parentNode = null;
    return child;
  }

  contains(el) {
    for (let n = el; n; n = n.parentNode) if (n === this) return true;
    return false;
  }

  matches(selector) {
    return selector.split(',').some((s) => matches(this, s));
  }

  closest(selector) {
    for (let n = this; n && n instanceof FakeElement; n = n.parentNode) if (n.matches(selector)) return n;
    return null;
  }

  *descendants() {
    for (const c of this.childNodes) {
      yield c;
      yield* c.descendants();
    }
  }

  querySelector(selector) {
    for (const el of this.descendants()) if (el.matches(selector)) return el;
    return null;
  }

  querySelectorAll(selector) {
    return [...this.descendants()].filter((el) => el.matches(selector));
  }

  get elements() {
    return [...this.descendants()].filter((el) => FORM_CONTROLS.has(el.tagName));
  }

  get options() {
    return [...this.descendants()].filter((el) => el.tagName === 'OPTION');
  }

  get labels() {
    const root = this.ownerDocument.body;
    const out = [];
    for (let n = this.parentNode; n; n = n.parentNode) if (n.tagName === 'LABEL') out.push(n);
    if (this.id) out.push(...root.querySelectorAll(`label[for="${this.id}"]`));
    return out;
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  removeEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    this.listeners.set(type, list.filter((f) => f !== fn));
  }

  listenerCount(type) {
    return (this.listeners.get(type) || []).length;
  }

  dispatchEvent(event) {
    event.target = event.target || this;
    for (let n = this; n; n = n.parentNode) {
      for (const fn of [...(n.listeners.get(event.type) || [])]) fn.call(n, event);
    }
    return !event.defaultPrevented;
  }

  focus() {
    this.ownerDocument.activeElement = this;
  }

  requestSubmit(submitter) {
    const event = new FakeEvent('submit', { submitter: submitter || null });
    this.dispatchEvent(event);
    if (!event.defaultPrevented) {
      this.submitCount++;
      this.submitters.push(submitter || null);
    }
  }
}

export class FakeDocument {
  constructor() {
    this.body = new FakeElement(this, 'body');
    this.activeElement = this.body;
  }

  createElement(tag) {
    return new FakeElement(this, tag);
  }

  getElementById(id) {
    return this.body.querySelector(`#${id}`);
  }

  querySelector(selector) {
    return this.body.querySelector(selector);
  }

  querySelectorAll(selector) {
    return this.body.querySelectorAll(selector);
  }
}

/**
 * Builds elements: h('input', { name: 'email', type: 'email', required: '' }).
 * value, checked, selected, disabled and multiple are set as properties,
 * strings are text, everything else is an attribute.
 */
export function makeBuilder(doc) {
  return function h(tag, attrs = {}, ...children) {
    const el = doc.createElement(tag);
    for (const [key, val] of Object.entries(attrs || {})) {
      if (['value', 'checked', 'selected', 'disabled', 'multiple'].includes(key)) el[key] = val;
      else el.setAttribute(key, val);
    }
    for (const child of children.flat()) {
      if (child == null) continue;
      if (typeof child === 'string') el.text += child;
      else el.appendChild(child);
    }
    return el;
  };
}

/** Builds a form with h() inside a fresh document and attaches it to body. */
export function mount(build) {
  const doc = new FakeDocument();
  const h = makeBuilder(doc);
  const form = build(h);
  doc.body.appendChild(form);
  return { doc, h, form, $: (selector) => doc.querySelector(selector) };
}

/** Sends an event that bubbles like the real one. */
export function fire(el, type, init = {}) {
  const event = new FakeEvent(type, init);
  el.dispatchEvent(event);
  return event;
}

/** Waits for pending promises and timers. */
export function tick(ms = 0) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
