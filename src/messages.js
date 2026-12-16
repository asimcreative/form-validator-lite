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
