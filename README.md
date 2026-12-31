# form-validator-lite: HTML form validation in JavaScript with data attributes

form-validator-lite is a free, open-source JavaScript form validation library for websites that turns rules written in data attributes into accessible error messages. It is built by [Muhammad Asim Saleem](https://www.asimsaleem.dev), has no dependencies and includes Pakistani mobile, CNIC, postal code and IBAN rules with English and Urdu messages.

Dependency-free **HTML form validation with data attributes** for any website. Write rules like `data-rules="required|email"` in your markup and get accessible error messages (`aria-invalid`, `aria-describedby`, live regions), async rules such as username checks, built-in **Pakistani mobile number, CNIC, postal code and IBAN validation**, and error messages in **English and Urdu**.

[![CI](https://github.com/asimcreative/form-validator-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/form-validator-lite/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/@asimcreative/form-validator-lite.svg)](https://www.npmjs.com/package/@asimcreative/form-validator-lite) [![dependencies](https://img.shields.io/badge/dependencies-0-2f9e44.svg)](package.json) [![size](https://img.shields.io/badge/min%2Bgzip-about%2012%20kB-2f9e44.svg)](#size) [![types](https://img.shields.io/badge/types-included-3178c6.svg)](types/index.d.ts) [![a11y](https://img.shields.io/badge/a11y-aria--invalid%20%2B%20describedby-6741d9.svg)](#accessibility) [![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Live demo:** https://asimcreative.github.io/form-validator-lite/

**Install:** `npm install @asimcreative/form-validator-lite`

[![form-validator-lite demo: a workshop booking form with an error summary and a Pakistani checkout form with inline error messages under each field](docs/screenshot.png)](https://asimcreative.github.io/form-validator-lite/)

```html
<form data-validate>
  <label for="mobile">Mobile number</label>
  <input id="mobile" name="mobile" data-rules="required|mobile-pk">

  <label for="cnic">CNIC</label>
  <input id="cnic" name="cnic" data-rules="required|cnic">

  <button>Place order</button>
</form>

<script type="module">
  import { autoInit } from '@asimcreative/form-validator-lite';
  autoInit();
</script>
```

## Features

- **Declarative**: rules live in `data-rules`, separated by `|`, with params after `:`
- **Reads native attributes**: `required`, `type="email|url|number"`, `min`, `max`, `minlength`, `maxlength`, `pattern`
- **29 built-in rules**, including `match`, `between`, `in`, `date`, `before:today` and a whole-value `pattern`
- **Pakistan ready**: `mobile-pk` (0300 0000000, +92 300 0000000, 92..., 0092...), `phone-pk`, `cnic`, `postal-pk`, `iban-pk` with checksum, Urdu digits (۰-۹) accepted everywhere
- **Async rules** with debounce, a "Checking…" state, `aria-busy`, cancelled stale requests and cached answers; `remote:/api/check` for server checks
- **Accessible**: `aria-invalid`, errors linked with `aria-describedby` (your hint ids are kept), polite live regions, focus moves to the first error or the error summary
- **Error summary** with links to each field (optional)
- **English and Urdu messages** built in; Urdu errors get `lang="ur"` and `dir="rtl"`; add any language with `addLocale()`
- **Per-field messages** with `data-msg-<rule>` and `data-msg-<rule>-ur`, labels with `data-label` and `data-label-ur`
- Validate on blur (default), while typing, or only after the first submit
- Works without a form too: `validateValue('0300 1234567', 'mobile-pk')`, in the browser or Node
- No dependencies, ESM + UMD + minified builds, TypeScript declarations, optional CSS

## Install

```bash
npm install @asimcreative/form-validator-lite
```

The import name is the package name, `@asimcreative/form-validator-lite`.

```js
import { createValidator, autoInit, validateValue } from '@asimcreative/form-validator-lite';
```

CommonJS works too: `const { createValidator } = require('@asimcreative/form-validator-lite');`

### Script tag

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/asimcreative/form-validator-lite@v1.1.1/dist/form-validator-lite.css">
<script src="https://cdn.jsdelivr.net/gh/asimcreative/form-validator-lite@v1.1.1/dist/form-validator-lite.min.js"></script>
<script>
  formValidatorLite.autoInit();
</script>
```

You can also copy `dist/form-validator-lite.min.js` (or `.min.mjs`) into your project.

## Usage

### 1. Mark up the form

```html
<form id="signup" data-summary>
  <label for="name">Full name</label>
  <input id="name" name="name" required data-rules="name|minlength:3">

  <label for="email">Email</label>
  <input id="email" name="email" type="email" required>

  <label for="password">Password</label>
  <input id="password" name="password" type="password" required minlength="8">

  <label for="password2">Confirm password</label>
  <input id="password2" name="password2" type="password" data-rules="required|match:password">

  <label><input type="checkbox" name="terms" required> I accept the terms</label>

  <button>Create account</button>
</form>
```

### 2. Start the validator

```js
import { createValidator } from '@asimcreative/form-validator-lite';

const validator = createValidator('#signup', {
  locale: 'en',            // or 'ur'; default: the form's lang attribute
  trigger: 'blur',         // 'blur' | 'input' | 'submit'
  summary: true,           // error summary at the top of the form
  onSubmit(event, v) {     // optional: replaces the normal submit when valid
    fetch('/signup', { method: 'POST', body: new FormData(v.form) });
  },
});
```

Or add `data-validate` to the form and call `autoInit()` once. Without `onSubmit`, a valid form submits normally (the clicked submit button is kept).

### 3. Optional styles

Import `dist/form-validator-lite.css` (or `@asimcreative/form-validator-lite/css`), or style these classes yourself:

| Class | On |
| --- | --- |
| `.fvl-error` | the error text element |
| `.fvl-pending` | the error element while an async rule runs |
| `.is-invalid`, `.is-valid`, `.is-pending` | the field |
| `.fvl-summary`, `.fvl-summary-title` | the error summary |

## Rules reference

Combine rules with `|`: `data-rules="required|minlength:3|maxlength:20"`. Empty values skip every rule except `required`, so optional fields are only checked when filled in.

| Rule | Passes when | Example |
| --- | --- | --- |
| `required` | not empty; a ticked checkbox, a picked radio or option | `required` |
| `email` | a valid email address | `email` |
| `url` | an http(s) URL; list schemes to allow others | `url`, `url:https,ftp` |
| `number` | a number (`1,250.50`, `-3`, `۱۲۵`) | `number` |
| `integer` | a whole number | `integer` |
| `digits` | digits only | `digits` |
| `alpha` | letters only (Urdu included) | `alpha` |
| `alphanum` | letters and digits | `alphanum` |
| `name` | a person's name: letters, spaces, `.`, `'`, `-` | `name` |
| `min:n` / `max:n` | number at least / at most n; dates, times, `datetime-local` and week values compare as dates | `min:18`, `max:2026-12-31` |
| `between:a,b` | number or date in range (inclusive) | `between:1,10` |
| `minlength:n` / `maxlength:n` | at least / at most n characters, or n ticked boxes | `minlength:2` |
| `length:n` | exactly n characters | `length:11` |
| `pattern:regex` | the whole value matches; `/re/flags` also works | `pattern:[A-Z]{3}-\d{3}` |
| `match:field` | same value as another field (name, id or `#id`) | `match:password` |
| `different:field` | different from another field | `different:old_password` |
| `in:a,b,c` / `notin:a,b,c` | one of / none of the values | `in:Karachi,Lahore` |
| `date` | a real date: `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY` | `date` |
| `before:date` / `after:date` | earlier / later than a date or `today` | `before:today` |
| `mobile-pk` | Pakistani mobile: `03001234567`, `0300-1234567`, `+92 300 1234567`, `923001234567`, `0092...` | `mobile-pk` |
| `phone-pk` | landline with area code (`021 34567890`), UAN (`111-123-456`) or mobile | `phone-pk` |
| `cnic` | CNIC/NICOP: `12345-1234567-1` or 13 digits | `cnic` |
| `postal-pk` | 5 digit postal code | `postal-pk` |
| `iban-pk` | Pakistani IBAN with a valid mod 97 checksum | `iban-pk` |
| `remote:url` | your server says the value is fine (see below) | `remote:/api/username` |

Inside `pattern`, write `\|` for a literal pipe, since `|` separates rules. A `pattern` attribute on the input needs no escaping.

### Data attributes

| Attribute | On | Purpose |
| --- | --- | --- |
| `data-validate` | form | picked up by `autoInit()` |
| `data-locale="ur"` | form | message language |
| `data-trigger="input"` | form | `blur`, `input` or `submit` |
| `data-debounce="500"` | form | delay for async rules while typing |
| `data-summary` | form | show an error summary (empty, or a selector like `#errors`) |
| `data-rules` | field | the rules |
| `data-label`, `data-label-ur` | field | the name used in messages (default: the `<label>`, `<legend>`, `aria-label` or name) |
| `data-msg-<rule>`, `data-msg-<rule>-ur` | field | custom message for one rule |
| `data-msg` | field | custom message for any failed rule |
| `data-error-for="name"` | any element | where to show that field's error |
| `data-novalidate` | field | skip this field |

Messages can use `{field}` and the rule's params: `{min}`, `{max}`, `{length}`, `{other}`, `{values}`, `{date}`, plus `{value}`, `{0}`, `{1}`.

## Async rules

```js
import { addRule } from '@asimcreative/form-validator-lite';

addRule(
  'username-free',
  async (value, params, ctx) => {
    const res = await fetch(`/api/username-free?u=${encodeURIComponent(value)}`, { signal: ctx.signal });
    return (await res.json()).free;
  },
  {
    async: true,
    message: {
      en: 'That username is taken.',
      ur: 'یہ صارف نام پہلے سے لیا جا چکا ہے۔',
    },
  }
);
```

```html
<input name="username" data-rules="required|minlength:3|username-free">
```

- Async rules run only after every sync rule passes, so the server never sees obviously bad input.
- While typing they wait for `debounce` ms (300 by default). Meanwhile the field has `aria-busy="true"` and `.is-pending`, and the error element shows "Checking…".
- A newer value aborts the older request through `ctx.signal`, and older answers are ignored.
- Answers are cached per value, so submitting or switching the language does not ask again.

### The `remote` rule

No JavaScript needed: `data-rules="remote:/api/username"` sends `GET /api/username?<field name>=<value>` and accepts `true`, `false`, a message string, or `{ "valid": false, "message": "..." }`. Network errors and non-2xx answers let the value through, because your server validates again on submit anyway.

The value travels in the query string, so it can end up in server, proxy and CDN access logs. Use `remote` for things like usernames or email addresses, not for passwords, CNICs or other sensitive values; for those, write your own async rule that sends a `POST` request (see [Custom rules](#custom-rules)).

## Custom rules

A rule gets the value (a string, or an array for checkbox groups and multiple selects), the params and a context. Return `true` to pass; `false`, a message string or `{ valid: false, message }` to fail.

```js
addRule('even', (value) => Number(value) % 2 === 0, {
  message: { en: '{field} must be an even number.', ur: '{field} جفت عدد ہونا چاہیے۔' },
});

addRule('not-same-as-name', (value, params, ctx) =>
  value.toLowerCase() !== String(ctx.valueOf('name')).toLowerCase() || 'Please do not use your name.'
);
```

Options: `message`, `async`, `raw` (keep commas in the param), `empty` (also run on empty values), `vars` (extra placeholders).

## Urdu and other languages

The language comes from `options.locale`, then `data-locale`, then the nearest `lang` attribute (`lang="ur"` or `ur-PK`), then English.

```html
<form lang="ur" dir="rtl" data-validate>
  <label for="n">نام</label>
  <input id="n" name="name" data-rules="required|name">
</form>
<!-- Error: "نام لازمی ہے۔" -->
```

Switch at runtime with `validator.setLocale('ur')`: visible errors are translated in place. Add or override messages:

```js
import { addLocale } from '@asimcreative/form-validator-lite';

addLocale('ur', { required: 'براہِ کرم {field} درج کریں۔' });
addLocale('ar', { required: '{field} مطلوب.', field: 'هذا الحقل' });
```

Or per validator: `createValidator(form, { messages: { en: { required: 'Please fill in {field}.' } } })`.

## Validate values without a form

```js
import { validateValue, validateValueSync, isMobilePk, formatCnic, formatMobilePk } from '@asimcreative/form-validator-lite';

await validateValue('0300 1234567', 'required|mobile-pk');
// { valid: true }

validateValueSync('ab', 'minlength:3', { label: 'نام', locale: 'ur' });
// { valid: false, rule: 'minlength', params: ['3'], message: 'نام کم از کم 3 حروف کا ہونا چاہیے۔' }

isMobilePk('+92 300 1234567');           // true
formatMobilePk('923001234567');          // '0300-1234567'
formatCnic('4210112345671');             // '42101-1234567-1'
```

This works in Node too, for example to run the same rules on the server.

## API

| Export | Description |
| --- | --- |
| `createValidator(form, options)` | validator for one form (element or selector) |
| `autoInit(root?, options?)` | validators for every `form[data-validate]` |
| `FormValidator` | the class behind `createValidator` |
| `validateValue(value, rules, options)` | Promise of a result, no DOM needed |
| `validateValueSync(value, rules, options)` | same, skipping async rules |
| `addRule(name, fn, options)`, `removeRule(name)` | register rules |
| `addLocale(locale, messages)`, `messages` | message dictionaries |
| `parseRules(text)`, `prepareRules(text)`, `runRules(...)`, `resolveMessage(...)` | building blocks |
| `isEmail`, `isUrl`, `parseDate`, `toNumber`, `toAsciiDigits` | helpers |
| `isMobilePk`, `normalizeMobilePk`, `formatMobilePk`, `isPhonePk`, `isCnic`, `formatCnic`, `isPostalPk`, `isIbanPk` | Pakistani checks |

**Validator methods:** `validate()` resolves to `{ valid, errors }`; `validateField(fieldOrName)`; `setLocale(locale)`; `reset()`; `destroy()`; `errors`; `fields()`; `valueOf(field)`; `labelOf(field)`.

**Options:** `locale`, `trigger`, `debounce`, `focusInvalid`, `summary`, `messages`, `errorClass`, `invalidClass`, `validClass`, `pendingClass`, `onSubmit(event, validator)`, `onInvalid(errors, validator)`, `onFieldValidated(field, result, validator)`.

Full types are in [`types/index.d.ts`](types/index.d.ts).

## Accessibility

- The validator sets `novalidate` on the form, so the browser's own bubbles do not appear twice.
- Every field with rules gets an error element (a polite live region) when the validator starts, so the first message is announced.
- Invalid fields get `aria-invalid="true"` and the error id is added to `aria-describedby` next to any hint ids you already had; both are removed again when the field is fixed.
- Checkbox and radio groups share one error, placed inside their `<fieldset>`, and every option is marked.
- On a blocked submit, focus moves to the error summary (when enabled) or to the first invalid field. Summary links move focus to the field.
- Async checks set `aria-busy` on the field and on the form during submit.
- Errors carry `lang` and `dir`, so Urdu text reads right to left even on an English page.

## Size

About 12 kB min+gzip (`dist/form-validator-lite.min.js`), with the English and Urdu messages included. The CSS is under 1 kB.

## FAQ

### Is form-validator-lite free?

Yes. It is open source under the MIT licence, so you can use it in personal and commercial projects for free.

### How do I validate a form with data attributes?

Write the rules on each field, for example `data-rules="required|email"`, add `data-validate` to the form and call `autoInit()`. Native attributes such as `required`, `minlength` and `pattern` are read too. See [Usage](#usage) for the full steps.

### Does it work with Laravel, WordPress or plain PHP forms?

Yes. It only reads the HTML, so any server side works. Keep validating on the server too; client-side validation is for a better experience, not for security.

### Which Pakistani mobile numbers are accepted?

After removing spaces, dashes, brackets and dots, and the `+92`, `0092` or `92` prefix, the number must be `03` followed by 9 digits: `0300 1234567`, `0300-1234567`, `+92 300 1234567`, `92 300 1234567` and `0092 300 1234567`, also with Urdu digits. A trunk zero in brackets after the country code, as in `+92 (0)300 1234567`, is dropped. The "`03` and 9 digits" rule is the same as in [pakistan-validators](https://github.com/asimcreative/pakistan-validators) and [laravel-pakistan-rules](https://github.com/asimcreative/laravel-pakistan-rules). It is a format check: it does not know which `03XX` prefixes are currently assigned to an operator. `formatMobilePk()` turns any valid number into `0300-1234567`.

### Is the CNIC checked against NADRA?

No. `cnic` checks the format (5-7-1 digits, or 13 digits) and that it does not start with 0. Real verification needs a server-side service.

### Can the error messages be in Urdu?

Yes. English and Urdu messages are built in, Urdu errors get `lang="ur"` and `dir="rtl"`, and you can add any other language with `addLocale()` (see [Urdu and other languages](#urdu-and-other-languages)).

### Can I show errors in my own element?

Add `data-error-for="fieldname"` to any element in the form and the error goes there.

### Do I need the CSS?

No. Errors work without it; the file just gives a sensible default look and is easy to theme with CSS variables.

### How do I run the tests?

`npm test` runs the suite with Node's built-in test runner, against the source and against the bundled builds. `npm run build` rebuilds `dist/`. There are no dependencies to install.

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem

Built by [Asim Saleem](https://www.asimsaleem.dev)
