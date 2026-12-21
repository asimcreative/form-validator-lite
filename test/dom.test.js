import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createValidator, autoInit, FormValidator, addRule, removeRule } from '../src/index.js';
import { mount, fire, tick } from './fake-dom.js';

function signupForm(h, formAttrs = {}) {
  return h(
    'form',
    formAttrs,
    h('label', { for: 'name' }, 'Full name *'),
    h('input', { id: 'name', name: 'name', required: '', 'aria-describedby': 'name-hint' }),
    h('p', { id: 'name-hint' }, 'As on your CNIC'),
    h('label', { for: 'email' }, 'Email:'),
    h('input', { id: 'email', name: 'email', type: 'email' }),
    h('input', { id: 'nickname', name: 'nickname' }),
    h('input', { id: 'disabled', name: 'disabled', required: '', disabled: true }),
    h('button', { type: 'submit', id: 'go' }, 'Send')
  );
}

test('creates hidden error elements with ids and a live region for fields with rules', () => {
  const { form, $ } = mount((h) => signupForm(h));
  createValidator(form);
  assert.equal(form.hasAttribute('novalidate'), true);
  const nameError = $('#name-error');
  assert.ok(nameError, 'error element created');
  assert.equal(nameError.hidden, true);
  assert.equal(nameError.getAttribute('aria-live'), 'polite');
  assert.equal(nameError.className, 'fvl-error');
  assert.equal($('#name').nextSibling, nameError, 'placed right after the field');
  assert.ok($('#email-error'));
  assert.equal($('#nickname-error'), null, 'no rules, no error element');
  assert.equal($('#disabled-error'), null, 'disabled fields are skipped');
});

test('blur shows the error, input after that clears it, aria attributes follow', async () => {
  const { form, $ } = mount((h) => signupForm(h));
  createValidator(form);
  const name = $('#name');
  fire(name, 'input');
  await tick();
  assert.equal(name.hasAttribute('aria-invalid'), false, 'no error while typing before the first blur');

  fire(name, 'focusout');
  await tick();
  const error = $('#name-error');
  assert.equal(error.textContent, 'Full name is required.');
  assert.equal(error.hidden, false);
  assert.equal(name.getAttribute('aria-invalid'), 'true');
  assert.equal(name.getAttribute('aria-describedby'), 'name-hint name-error', 'keeps the existing hint id');
  assert.ok(name.classList.contains('is-invalid'));

  name.value = 'Asim';
  fire(name, 'input');
  await tick();
  assert.equal(error.textContent, '');
  assert.equal(error.hidden, true);
  assert.equal(name.hasAttribute('aria-invalid'), false);
  assert.equal(name.getAttribute('aria-describedby'), 'name-hint');
  assert.ok(name.classList.contains('is-valid'));
  assert.ok(!name.classList.contains('is-invalid'));
});

test('aria-describedby is removed again when it only held the error id', async () => {
  const { form, $ } = mount((h) => signupForm(h));
  const v = createValidator(form);
  const email = $('#email');
  email.value = 'nope';
  await v.validateField(email);
  assert.equal(email.getAttribute('aria-describedby'), 'email-error');
  email.value = 'ali@example.com';
  await v.validateField('email');
  assert.equal(email.hasAttribute('aria-describedby'), false);
});

test('trigger "input" validates while typing; trigger "submit" waits for the first submit', async () => {
  const a = mount((h) => signupForm(h));
  createValidator(a.form, { trigger: 'input' });
  a.$('#email').value = 'x';
  fire(a.$('#email'), 'input');
  await tick();
  assert.equal(a.$('#email').getAttribute('aria-invalid'), 'true');

  const b = mount((h) => signupForm(h, { 'data-trigger': 'submit' }));
  createValidator(b.form);
  fire(b.$('#name'), 'focusout');
  await tick();
  assert.equal(b.$('#name').hasAttribute('aria-invalid'), false);
  fire(b.form, 'submit');
  await tick();
  assert.equal(b.$('#name').getAttribute('aria-invalid'), 'true');
  b.$('#name').value = 'Ali';
  fire(b.$('#name'), 'input');
  await tick();
  assert.equal(b.$('#name').hasAttribute('aria-invalid'), false, 'live after the first submit');
});

test('native attributes become rules and data-rules adds or replaces them', () => {
  const { form, $ } = mount((h) =>
    h(
      'form',
      {},
      h('input', { name: 'a', type: 'email', required: '', minlength: '5', maxlength: '40' }),
      h('input', { name: 'b', type: 'number', min: '1', max: '10' }),
      h('input', { name: 'c', pattern: '[A-Z]{3}', 'data-rules': 'minlength:2' }),
      h('input', { name: 'd', type: 'url', 'data-rules': 'required|url:https' }),
      h('input', { name: 'e', type: 'hidden', value: '' }),
      h('input', { name: 'f', type: 'hidden', 'data-rules': 'required' })
    )
  );
  const v = createValidator(form);
  const names = (n) => v.rulesFor(form.querySelector(`[name="${n}"]`)).map((r) => `${r.name}${r.params.length ? ':' + r.params.join(',') : ''}`);
  assert.deepEqual(names('a'), ['required', 'email', 'minlength:5', 'maxlength:40']);
  assert.deepEqual(names('b'), ['number', 'min:1', 'max:10']);
  assert.deepEqual(names('c'), ['pattern:[A-Z]{3}', 'minlength:2']);
  assert.deepEqual(names('d'), ['required', 'url:https']);
  assert.deepEqual(v.fields().map((f) => f.name), ['a', 'b', 'c', 'd', 'f'], 'hidden inputs only with data-rules');
  assert.ok($('[name="a"]'));
});

test('submit with errors is blocked, the first invalid field gets focus', async () => {
  const { doc, form, $ } = mount((h) => signupForm(h));
  const seen = [];
  createValidator(form, { onInvalid: (errors) => seen.push(errors) });
  $('#email').value = 'bad@';
  const event = fire(form, 'submit');
  assert.equal(event.defaultPrevented, true);
  await tick();
  assert.equal(doc.activeElement, $('#name'));
  assert.equal(form.submitCount, 0);
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0].map((e) => [e.name, e.rule]), [['name', 'required'], ['email', 'email']]);
  assert.equal(form.hasAttribute('aria-busy'), false);
});

test('a valid form is submitted natively with the same submit button', async () => {
  const { form, $ } = mount((h) => signupForm(h));
  createValidator(form);
  $('#name').value = 'Asim';
  fire(form, 'submit', { submitter: $('#go') });
  await tick();
  assert.equal(form.submitCount, 1);
  assert.equal(form.submitters[0], $('#go'));
});

test('onSubmit replaces the native submit', async () => {
  const { form, $ } = mount((h) => signupForm(h));
  const calls = [];
  const v = createValidator(form, { onSubmit: (event, validator) => calls.push([event.type, validator]) });
  $('#name').value = 'Asim';
  fire(form, 'submit');
  await tick();
  assert.equal(form.submitCount, 0);
  assert.deepEqual(calls, [['submit', v]]);
});

test('labels come from data-label, <label>, aria-label or the name', () => {
  const { form, $ } = mount((h) =>
    h(
      'form',
      { lang: 'en' },
      h('label', {}, 'Phone number ', h('input', { id: 'p', name: 'phone', required: '' })),
      h('input', { id: 'c', name: 'cnic_number', required: '', 'data-label': 'CNIC', 'data-label-ur': 'شناختی کارڈ نمبر' }),
      h('input', { id: 'a', name: 'x', required: '', 'aria-label': 'Search' }),
      h('input', { id: 'n', name: 'postal_code', required: '' })
    )
  );
  const v = createValidator(form);
  assert.equal(v.labelOf('phone'), 'Phone number');
  assert.equal(v.labelOf('#c'), 'CNIC');
  assert.equal(v.labelOf($('#a')), 'Search');
  assert.equal(v.labelOf('postal_code'), 'Postal code');
  assert.equal(v.labelOf('missing'), '');
  v.options.locale = 'ur';
  assert.equal(v.labelOf('#c'), 'شناختی کارڈ نمبر');
  assert.equal($('#p').parentNode.nextSibling, $('#p-error'), 'error goes after a wrapping label');
});

test('checkbox groups and radios: one error in the fieldset, aria on every option', async () => {
  const { form, $ } = mount((h) =>
    h(
      'form',
      {},
      h(
        'fieldset',
        {},
        h('legend', {}, 'Interests'),
        h('input', { type: 'checkbox', name: 'tags', value: 'php', id: 't1', 'data-rules': 'required|minlength:2' }),
        h('input', { type: 'checkbox', name: 'tags', value: 'js', id: 't2' }),
        h('input', { type: 'checkbox', name: 'tags', value: 'css', id: 't3' })
      ),
      h('input', { type: 'radio', name: 'city', value: 'khi', id: 'r1', required: '' }),
      h('input', { type: 'radio', name: 'city', value: 'lhe', id: 'r2' }),
      h('input', { type: 'checkbox', name: 'terms', id: 'terms', required: '' })
    )
  );
  const v = createValidator(form);
  assert.deepEqual(v.fields().map((f) => f.id), ['t1', 'r1', 'terms']);
  const fieldset = form.querySelector('fieldset');
  assert.equal(fieldset.childNodes.at(-1).id, 't1-error', 'appended inside the fieldset');
  assert.equal($('#r2').nextSibling.id, 'r1-error', 'after the last radio without a fieldset');

  $('#t2').checked = true;
  const r1 = await v.validateField('tags');
  assert.equal(r1.message, 'Interests must be at least 2 characters.');
  for (const id of ['t1', 't2', 't3']) {
    assert.equal($('#' + id).getAttribute('aria-invalid'), 'true', id);
    assert.equal($('#' + id).getAttribute('aria-describedby'), 't1-error', id);
  }
  $('#t3').checked = true;
  assert.deepEqual(v.valueOf('tags'), ['js', 'css']);
  assert.equal((await v.validateField('tags')).valid, true);

  assert.equal(v.valueOf('city'), '');
  $('#r2').checked = true;
  assert.equal(v.valueOf('city'), 'lhe');
  assert.equal(v.valueOf('terms'), '');
  $('#terms').checked = true;
  assert.equal(v.valueOf('terms'), 'on');
});

test('change validates checkboxes, radios and selects; moving between radios does not', async () => {
  const { form, $ } = mount((h) =>
    h(
      'form',
      {},
      h('input', { type: 'radio', name: 'size', value: 's', id: 's1', required: '' }),
      h('input', { type: 'radio', name: 'size', value: 'm', id: 's2' }),
      h('select', { name: 'city', id: 'city', required: '' }, h('option', { value: '' }, 'Choose'), h('option', { value: 'khi' }, 'Karachi'))
    )
  );
  createValidator(form);
  fire($('#s1'), 'focusout', { relatedTarget: $('#s2') });
  await tick();
  assert.equal($('#s1').hasAttribute('aria-invalid'), false);
  fire($('#s2'), 'focusout', { relatedTarget: null });
  await tick();
  assert.equal($('#s1').getAttribute('aria-invalid'), 'true');
  $('#s2').checked = true;
  fire($('#s2'), 'change');
  await tick();
  assert.equal($('#s1').hasAttribute('aria-invalid'), false);

  fire($('#city'), 'change');
  await tick();
  assert.equal($('#city').getAttribute('aria-invalid'), 'true');
  $('#city').value = 'khi';
  fire($('#city'), 'change');
  await tick();
  assert.equal($('#city').hasAttribute('aria-invalid'), false);
});

test('multiple selects and multiple emails give arrays', async () => {
  const { form, $ } = mount((h) =>
    h(
      'form',
      {},
      h('select', { name: 's', id: 's', multiple: true, 'data-rules': 'required|maxlength:1' }, h('option', { value: 'a', selected: true }), h('option', { value: 'b', selected: true })),
      h('input', { name: 'cc', id: 'cc', type: 'email', multiple: true, value: 'a@example.com, b@example' })
    )
  );
  const v = createValidator(form);
  assert.deepEqual(v.valueOf('s'), ['a', 'b']);
  assert.equal((await v.validateField('s')).rule, 'maxlength');
  assert.deepEqual(v.valueOf('cc'), ['a@example.com', 'b@example']);
  assert.equal((await v.validateField('cc')).rule, 'email');
  $('#cc').value = 'a@example.com,b@example.com';
  assert.equal((await v.validateField('cc')).valid, true);
});

test('match re-checks the confirmation when the password changes', async () => {
  const { form, $ } = mount((h) =>
    h(
      'form',
      {},
      h('input', { name: 'password', id: 'pw', type: 'password', required: '' }),
      h('input', { name: 'password2', id: 'pw2', type: 'password', 'data-rules': 'required|match:password', 'data-label': 'Confirm password' })
    )
  );
  const v = createValidator(form);
  $('#pw').value = 'secret1';
  $('#pw2').value = 'secret1';
  fire($('#pw2'), 'focusout');
  await tick();
  assert.equal($('#pw2').hasAttribute('aria-invalid'), false);
  $('#pw').value = 'secret2';
  fire($('#pw'), 'focusout');
  await tick();
  await tick();
  assert.equal($('#pw2').getAttribute('aria-invalid'), 'true');
  assert.equal($('#pw2-error').textContent, 'Confirm password does not match Password.');
  assert.equal(v.errors.length, 1);
});

test('async rules: pending state, debounce, stale answers and cache', async () => {
  const calls = [];
  addRule(
    'free-name',
    (value) => {
      calls.push(value);
      return new Promise((resolve) => setTimeout(() => resolve(!value.startsWith('asim')), 20));
    },
    { async: true, message: { en: '{field} is taken.', ur: '{field} پہلے سے لیا جا چکا ہے۔' } }
  );
  const { form, $ } = mount((h) =>
    h('form', {}, h('input', { name: 'username', id: 'u', 'data-rules': 'required|minlength:3|free-name' }))
  );
  const v = createValidator(form, { trigger: 'input', debounce: 30 });
  const u = $('#u');

  u.value = 'as';
  fire(u, 'input');
  await tick();
  assert.equal($('#u-error').textContent, 'Username must be at least 3 characters.', 'sync rules answer at once');

  for (const text of ['asi', 'asim']) {
    u.value = text;
    fire(u, 'input');
  }
  await tick();
  assert.equal(u.getAttribute('aria-busy'), 'true');
  assert.ok(u.classList.contains('is-pending'));
  assert.equal($('#u-error').textContent, 'Checking…');
  // Wait for the answer itself: a fixed delay is too short on a busy machine.
  const deadline = Date.now() + 5000;
  while (u.hasAttribute('aria-busy') && Date.now() < deadline) await tick(10);
  assert.deepEqual(calls, ['asim'], 'debounced to the last value');
  assert.equal(u.hasAttribute('aria-busy'), false);
  assert.equal($('#u-error').textContent, 'Username is taken.');
  assert.equal(u.getAttribute('aria-invalid'), 'true');

  // A newer value wins over a slower, older request.
  u.value = 'asimx';
  const older = v.validateField(u, {});
  u.value = 'ali_k';
  const newer = v.validateField(u, {});
  const [a, b] = await Promise.all([older, newer]);
  assert.deepEqual(a, b);
  assert.equal(b.valid, true);
  assert.equal(u.hasAttribute('aria-invalid'), false);

  // Submitting again with the same value uses the cached answer.
  const before = calls.length;
  await v.validate();
  assert.equal(calls.length, before);

  // Switching the language translates the cached answer without a new call.
  u.value = 'asimz';
  await v.validateField(u);
  assert.equal($('#u-error').textContent, 'Username is taken.');
  const count = calls.length;
  await v.setLocale('ur');
  assert.equal(calls.length, count);
  assert.equal($('#u-error').textContent, 'Username پہلے سے لیا جا چکا ہے۔');
  removeRule('free-name');
});

test('a throwing async rule is reported and does not block the form', async (t) => {
  const errorLog = t.mock.method(console, 'error', () => {});
  addRule('explodes', async () => { throw new Error('boom'); }, { async: true });
  const { form, $ } = mount((h) => h('form', {}, h('input', { name: 'x', id: 'x', value: 'abc', 'data-rules': 'explodes' })));
  const v = createValidator(form);
  assert.deepEqual(await v.validateField('x'), { valid: true });
  assert.equal(errorLog.mock.callCount(), 1);
  assert.equal($('#x').hasAttribute('aria-invalid'), false);
  removeRule('explodes');
});

test('unknown rules in data-rules are reported, not thrown', (t) => {
  const errorLog = t.mock.method(console, 'error', () => {});
  const { form } = mount((h) => h('form', {}, h('input', { name: 'x', 'data-rules': 'requird' })));
  const v = createValidator(form);
  assert.deepEqual(v.fields(), []);
  assert.ok(errorLog.mock.callCount() >= 1);
  assert.match(String(errorLog.mock.calls[0].arguments[1]), /unknown rule "requird"/);
});

test('error summary lists every error with links and takes focus', async () => {
  const { doc, form, $ } = mount((h) => signupForm(h, { 'data-summary': '' }));
  const v = createValidator(form);
  $('#email').value = 'x';
  fire(form, 'submit');
  await tick();
  const summary = form.firstChild;
  assert.ok(summary.classList.contains('fvl-summary'));
  assert.equal(summary.getAttribute('tabindex'), '-1');
  assert.equal(doc.activeElement, summary);
  assert.equal(summary.querySelector('p').textContent, 'Please fix the following:');
  assert.equal(summary.getAttribute('aria-labelledby'), summary.querySelector('p').id);
  const links = summary.querySelectorAll('a');
  assert.deepEqual(links.map((a) => a.getAttribute('href')), ['#name', '#email']);
  assert.equal(links[1].textContent, 'Enter a valid email address.');
  const click = fire(links[1], 'click');
  assert.equal(click.defaultPrevented, true);
  assert.equal(doc.activeElement, $('#email'));

  $('#name').value = 'Asim';
  $('#email').value = 'asim@example.com';
  const result = await v.validate();
  assert.equal(result.valid, true);
  assert.equal(summary.hidden, true);
});

test('summary can use an existing element by selector', async () => {
  const { form, $ } = mount((h) => signupForm(h));
  form.insertBefore(form.ownerDocument.createElement('div'), form.firstChild).setAttribute('id', 'problems');
  const v = createValidator(form, { summary: '#problems' });
  await v.validate();
  assert.equal($('#problems').querySelectorAll('li').length, 1);
});

test('locale comes from the lang attribute and setLocale switches messages', async () => {
  const { doc, h, $ } = mount((h) => h('div', { lang: 'ur-PK' }));
  const form = h('form', {}, h('input', { name: 'mobile', id: 'm', 'data-rules': 'required|mobile-pk', 'data-label-ur': 'موبائل نمبر', 'data-label': 'Mobile' }));
  doc.body.firstChild.appendChild(form);
  const v = createValidator(form);
  assert.equal(v.locale, 'ur');
  await v.validateField('mobile');
  assert.equal($('#m-error').textContent, 'موبائل نمبر لازمی ہے۔');
  assert.equal($('#m-error').getAttribute('dir'), 'rtl');
  assert.equal($('#m-error').getAttribute('lang'), 'ur');
  await v.setLocale('en');
  assert.equal($('#m-error').textContent, 'Mobile is required.');
  assert.equal($('#m-error').getAttribute('dir'), 'ltr');
  v.options.locale = 'fr';
  assert.equal(v.locale, 'en', 'unknown locales fall back to English');
});

test('data-msg attributes override messages per rule and per locale', async () => {
  const { form, $ } = mount((h) =>
    h('form', {}, h('input', { name: 'cnic', id: 'c', 'data-rules': 'required|cnic', 'data-msg-required': 'We need your CNIC.', 'data-msg-required-ur': 'شناختی کارڈ نمبر درج کریں۔', 'data-msg': 'CNIC looks wrong.' }))
  );
  const v = createValidator(form);
  await v.validateField('cnic');
  assert.equal($('#c-error').textContent, 'We need your CNIC.');
  $('#c').value = '123';
  await v.validateField('cnic');
  assert.equal($('#c-error').textContent, 'CNIC looks wrong.');
  $('#c').value = '';
  await v.setLocale('ur');
  assert.equal($('#c-error').textContent, 'شناختی کارڈ نمبر درج کریں۔');
});

test('options.messages override built-in texts', async () => {
  const { form, $ } = mount((h) => signupForm(h));
  const v = createValidator(form, { messages: { en: { required: 'Please fill in {field}.' }, summary: 'x' } });
  await v.validateField('name');
  assert.equal($('#name-error').textContent, 'Please fill in Full name.');
});

test('data-error-for points errors at your own element', async () => {
  const { form, $ } = mount((h) =>
    h('form', {}, h('div', { class: 'group' }, h('span', {}, '+92'), h('input', { name: 'phone', id: 'ph', 'data-rules': 'required' })), h('small', { 'data-error-for': 'phone', class: 'mine' }))
  );
  const v = createValidator(form);
  const own = form.querySelector('.mine');
  assert.equal(own.id, 'ph-error');
  await v.validateField('phone');
  assert.equal(own.textContent, 'Phone is required.');
  assert.equal($('#ph').getAttribute('aria-describedby'), 'ph-error');
  v.destroy();
  assert.ok(form.querySelector('.mine'), 'your element is kept on destroy');
});

test('reset and destroy clean up', async () => {
  const { form, $ } = mount((h) => signupForm(h, { 'data-summary': '' }));
  const v = createValidator(form);
  fire(form, 'submit');
  await tick();
  assert.equal($('#name').getAttribute('aria-invalid'), 'true');
  fire(form, 'reset');
  assert.equal($('#name').hasAttribute('aria-invalid'), false);
  assert.equal($('#name-error').hidden, true);
  assert.equal(v.submitted, false);
  assert.equal(form.firstChild.hidden, true, 'summary hidden');

  v.destroy();
  assert.equal($('#name-error'), null);
  assert.equal(form.querySelector('.fvl-summary'), null);
  assert.equal(form.hasAttribute('novalidate'), false);
  assert.equal(form.listenerCount('submit'), 0);
  assert.equal(fire(form, 'submit').defaultPrevented, false);
});

test('a second validator on the same form replaces the first; novalidate is kept if it was there', () => {
  const { form } = mount((h) => signupForm(h, { novalidate: '' }));
  const a = createValidator(form);
  const b = new FormValidator(form);
  assert.equal(form.listenerCount('submit'), 1);
  assert.equal(form.__formValidator, b);
  b.destroy();
  assert.equal(form.hasAttribute('novalidate'), true);
  assert.ok(a);
});

test('autoInit finds form[data-validate] and reads data options', () => {
  const { doc, h } = mount((h) => signupForm(h, { 'data-validate': '', 'data-locale': 'ur', 'data-trigger': 'input', 'data-debounce': '50' }));
  doc.body.appendChild(h('form', {}, h('input', { name: 'x', required: '' })));
  const list = autoInit(doc);
  assert.equal(list.length, 1);
  assert.equal(list[0].locale, 'ur');
  assert.equal(list[0].options.trigger, 'input');
  assert.equal(list[0].options.debounce, 50);
});

test('needs a form element', () => {
  assert.throws(() => createValidator(null), TypeError);
  assert.throws(() => createValidator({}), TypeError);
});

test('a second submit while validating is ignored', async () => {
  addRule('slow', () => new Promise((r) => setTimeout(() => r(true), 20)), { async: true });
  const { form, $ } = mount((h) => h('form', {}, h('input', { name: 'x', id: 'x', value: 'abc', 'data-rules': 'slow' })));
  createValidator(form);
  fire(form, 'submit');
  assert.equal(form.getAttribute('aria-busy'), 'true');
  const second = fire(form, 'submit');
  assert.equal(second.defaultPrevented, true);
  await tick(50);
  assert.equal(form.submitCount, 1);
  assert.ok($('#x'));
  removeRule('slow');
});
