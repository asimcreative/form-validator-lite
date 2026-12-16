# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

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
