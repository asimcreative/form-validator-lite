# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## 1.1.2 - 2026-12-31

Published from GitHub Actions with npm provenance, so npm shows where and how this version was built.

## 1.1.1 - 2026-12-31

Published to npm as `@asimcreative/form-validator-lite`.

### Fixed

- `email` and `isEmail` now reject addresses whose name part (before the @) is longer than 64 characters, the limit in RFC 5321. Before, only the total length of 254 was checked.

## 1.1.0 - 2026-12-21

### Added

- `mobile-pk`, `phone-pk` and the helpers behind them accept a trunk zero in brackets after the country code, such as `+92 (0)300 1234567` and `+92 (0)21 34567890`. Before, these were rejected. Without brackets (`+92 0300 1234567`) the number is still rejected.

### Fixed

- `min`, `max` and `between` now work with `datetime-local` and `week` values. A native `min` or `max` on such an input was read as a rule but never matched, so every value was rejected and the form could not be submitted. Times with and without seconds (`09:00` and `09:00:00`) now also compare as equal.
- `match` and `different` now compare checkbox groups and multiple selects correctly. The field's own array value was turned into `"a,b"` while the other field's was joined differently, so `match` always failed and `different` always passed for two lists.

### Changed

- Demo page: the sign-up demo is now a workshop booking form (confirm email with `match`, number of seats with `integer|between`, workshop date with `after:today` and an async coupon check), so the live page has no password fields. The README examples are unchanged.

## 1.0.1 - 2026-12-16

### Fixed

- `mobile-pk` (and `isMobilePk`, `normalizeMobilePk`, `formatMobilePk`) now uses the same rule as pakistan-validators and laravel-pakistan-rules: `03` followed by 9 digits. Before, only `030` to `036` were accepted, so a number such as `0370 1234567` was accepted by those two packages but rejected here.
- README: install instructions use `npm install github:asimcreative/form-validator-lite`, because the package is not on npm yet. The npm badge is removed and the script-tag snippet loads the committed `dist/` files from jsDelivr's GitHub CDN.

### Changed

- README, `package.json` and the demo page no longer call the library "tiny" (it is about 12 kB min+gzip).
- README: the `remote` rule section now says the value is sent in the query string and can appear in access logs.

## 1.0.0 - 2026-12-16

First release.

### Added

- Declarative validation with `data-rules="rule|rule:param"` plus the native `required`, `type`, `min`, `max`, `minlength`, `maxlength` and `pattern` attributes.
- 29 built-in rules, including `match`, `different`, `between`, `in`, `notin`, `date`, `before` and `after` (with `today`).
- Pakistan rules: `mobile-pk`, `phone-pk`, `cnic`, `postal-pk` and `iban-pk`, plus helpers such as `formatMobilePk()` and `formatCnic()`. Urdu digits are accepted by every numeric rule.
- Async rules with debounce, pending state (`aria-busy`, "Checking…"), aborted stale requests and a per-value cache; the `remote:<url>` rule for server checks.
- Accessible errors: `aria-invalid`, `aria-describedby` that keeps existing ids, polite live regions, focus on the first error, optional error summary with links.
- English and Urdu messages, `addLocale()`, `setLocale()`, per-field `data-msg-*` and `data-label-*` attributes, RTL-aware error elements.
- `createValidator()`, `autoInit()`, `validateValue()` and `validateValueSync()` for use with or without a form.
- ESM, UMD and minified builds made by a dependency-free build script, optional CSS, TypeScript declarations and a demo page.
