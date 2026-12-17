// Demo page wiring. The library itself is loaded from dist/, exactly as a
// site would load it.
import { createValidator, addRule } from '../dist/form-validator-lite.mjs';

// ---------------------------------------------------------------- theme

const root = document.documentElement;
const themeButton = document.getElementById('theme-toggle');

function currentTheme() {
  const set = root.getAttribute('data-theme');
  if (set) return set;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function syncThemeButton() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  themeButton.setAttribute('aria-label', `Switch to ${next} theme`);
}

themeButton.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  try {
    localStorage.setItem('fvl-theme', next);
  } catch {
    // Private mode: the choice just is not remembered.
  }
  syncThemeButton();
});
syncThemeButton();

// ---------------------------------------------------------- async rule

// Stands in for a server call such as GET /api/coupon?code=...
const COUPONS = ['EID10', 'STUDENT'];
addRule(
  'coupon-valid',
  (value, params, ctx) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(COUPONS.includes(String(value).trim().toUpperCase())), 700);
      if (ctx.signal) ctx.signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    }),
  {
    async: true,
    message: {
      en: 'That coupon code is not valid.',
      ur: 'یہ کوپن کوڈ درست نہیں ہے۔',
    },
  }
);

// ---------------------------------------------------------------- forms

const SUCCESS = {
  en: 'All good! In a real site the form would be sent now.',
  ur: 'سب درست ہے! اصل ویب سائٹ پر فارم اب بھیج دیا جاتا۔',
};

function showResult(form, locale) {
  const out = form.querySelector('.result');
  out.textContent = SUCCESS[locale] || SUCCESS.en;
  out.setAttribute('lang', locale);
  out.setAttribute('dir', locale === 'ur' ? 'rtl' : 'ltr');
  out.hidden = false;
}

function clearResult(form) {
  const out = form.querySelector('.result');
  out.textContent = '';
  out.hidden = true;
}

const options = (form) => ({
  onSubmit: (event, validator) => showResult(form, validator.locale),
  onInvalid: () => clearResult(form),
});

const booking = createValidator(document.getElementById('booking'), options(document.getElementById('booking')));
const checkout = createValidator(document.getElementById('checkout'), options(document.getElementById('checkout')));
createValidator(document.getElementById('urdu'), options(document.getElementById('urdu')));

for (const form of document.querySelectorAll('.demo-form')) {
  clearResult(form);
  form.addEventListener('input', () => clearResult(form));
}

// ------------------------------------------------------ message language

const langButtons = document.querySelectorAll('[data-lang]');
for (const button of langButtons) {
  button.addEventListener('click', () => {
    const locale = button.getAttribute('data-lang');
    for (const b of langButtons) b.setAttribute('aria-pressed', String(b === button));
    booking.setLocale(locale);
    checkout.setLocale(locale);
    for (const form of [booking.form, checkout.form]) {
      const out = form.querySelector('.result');
      if (!out.hidden) showResult(form, locale);
    }
  });
}
