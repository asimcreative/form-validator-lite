// Error messages by locale. Placeholders: {field} is the field label, and each
// rule adds its own (see the `vars` of the rule in rules.js), for example {min}.

export const messages = {
  en: {
    field: 'This field',
    invalid: '{field} is not valid.',
    required: '{field} is required.',
    email: 'Enter a valid email address.',
    url: 'Enter a valid web address, starting with http:// or https://.',
    number: '{field} must be a number.',
    integer: '{field} must be a whole number.',
    digits: '{field} must contain digits only.',
    alpha: '{field} must contain letters only.',
    alphanum: '{field} must contain letters and digits only.',
    name: 'Enter a valid name using letters only.',
    min: '{field} must be {min} or more.',
    max: '{field} must be {max} or less.',
    between: '{field} must be between {min} and {max}.',
    minlength: '{field} must be at least {min} characters.',
    maxlength: '{field} must be {max} characters or fewer.',
    length: '{field} must be exactly {length} characters.',
    pattern: '{field} is not in the expected format.',
    match: '{field} does not match {other}.',
    different: '{field} must be different from {other}.',
    in: 'Choose one of: {values}.',
    notin: 'This value is not allowed.',
    date: 'Enter a valid date.',
    before: '{field} must be before {date}.',
    after: '{field} must be after {date}.',
    'mobile-pk': 'Enter a valid Pakistani mobile number, like 0300 0000000.',
    'phone-pk': 'Enter a valid Pakistani phone number with area code.',
    cnic: 'Enter a valid 13 digit CNIC, like 12345-1234567-1.',
    'postal-pk': 'Enter a valid 5 digit postal code.',
    'iban-pk': 'Enter a valid Pakistani IBAN, like PK36SCBL0000001123456702.',
    remote: 'This value is not available.',
    pending: 'Checking…',
    today: 'today',
    summary: 'Please fix the following:',
  },

  // Urdu. Numbers in placeholders stay in Western digits, as they are usually
  // written on Pakistani forms.
  ur: {
    field: 'یہ خانہ',
    invalid: '{field} درست نہیں ہے۔',
    required: '{field} لازمی ہے۔',
    email: 'درست ای میل ایڈریس درج کریں۔',
    url: 'درست ویب ایڈریس درج کریں جو http:// یا https:// سے شروع ہو۔',
    number: '{field} میں صرف عدد درج کریں۔',
    integer: '{field} میں صرف مکمل عدد درج کریں۔',
    digits: '{field} میں صرف ہندسے درج کریں۔',
    alpha: '{field} میں صرف حروف درج کریں۔',
    alphanum: '{field} میں صرف حروف اور ہندسے درج کریں۔',
    name: 'درست نام درج کریں، صرف حروف استعمال کریں۔',
    min: '{field} کم از کم {min} ہونا چاہیے۔',
    max: '{field} زیادہ سے زیادہ {max} ہونا چاہیے۔',
    between: '{field} {min} اور {max} کے درمیان ہونا چاہیے۔',
    minlength: '{field} کم از کم {min} حروف کا ہونا چاہیے۔',
    maxlength: '{field} زیادہ سے زیادہ {max} حروف کا ہو سکتا ہے۔',
    length: '{field} بالکل {length} حروف کا ہونا چاہیے۔',
    pattern: '{field} درست فارمیٹ میں نہیں ہے۔',
    match: '{field} اور {other} ایک جیسے نہیں ہیں۔',
    different: '{field} اور {other} مختلف ہونے چاہییں۔',
    in: 'ان میں سے ایک منتخب کریں: {values}۔',
    notin: 'یہ اندراج قابلِ قبول نہیں ہے۔',
    date: 'درست تاریخ درج کریں۔',
    before: '{field} {date} سے پہلے کی ہونی چاہیے۔',
    after: '{field} {date} کے بعد کی ہونی چاہیے۔',
    'mobile-pk': 'درست پاکستانی موبائل نمبر درج کریں، جیسے 0300 0000000۔',
    'phone-pk': 'ایریا کوڈ کے ساتھ درست پاکستانی فون نمبر درج کریں۔',
    cnic: 'تیرہ ہندسوں کا درست شناختی کارڈ نمبر درج کریں، جیسے 12345-1234567-1۔',
    'postal-pk': 'پانچ ہندسوں کا درست پوسٹل کوڈ درج کریں۔',
    'iban-pk': 'درست پاکستانی IBAN نمبر درج کریں۔',
    remote: 'یہ اندراج دستیاب نہیں ہے۔',
    pending: 'جانچ جاری ہے…',
    today: 'آج',
    summary: 'براہِ کرم درج ذیل غلطیاں درست کریں:',
  },
};

/**
 * Adds a locale or merges messages into an existing one.
 *   addLocale('ur', { required: '{field} لازمی ہے۔' })
 */
export function addLocale(locale, dict) {
  const key = String(locale);
  messages[key] = Object.assign(messages[key] || {}, dict);
  return messages[key];
}
