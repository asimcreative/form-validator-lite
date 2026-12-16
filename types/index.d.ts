// Type definitions for @asimcreative/form-validator-lite

/** The value a rule sees: text, or a list for checkbox groups and multiple selects. */
export type FieldValue = string | string[];

/** A parsed rule, such as { name: 'between', params: ['1', '10'] }. */
export interface RuleSpec {
  name: string;
  params: string[];
}

/** Rules as a string ("required|minlength:3"), or a list of strings and specs. */
export type RuleInput = string | Array<string | RuleSpec | { name: string; params?: Array<string | number> }>;

export interface RuleContext {
  /** The field element, when validating inside a form. */
  field?: Element;
  form?: HTMLFormElement;
  validator?: FormValidator;
  /** The field name (used by the remote rule as the query parameter). */
  name?: string;
  /** The field label used in messages. */
  label?: string;
  locale: string;
  value?: FieldValue;
  messages?: MessageOverrides | null;
  /** Reads another field by name, id or "#id". */
  valueOf?(ref: string): FieldValue | undefined;
  /** Label of another field by name, id or "#id". */
  labelOf?(ref: string): string;
  customMessage?(rule: string): string | null;
  /** Aborted when a newer value replaces this async check. */
  signal?: AbortSignal | null;
  [key: string]: unknown;
}

/** true passes; false, a message string or { valid: false } fails. */
export type RuleOutcome = boolean | string | { valid: boolean; message?: string };

export type RuleFunction = (
  value: FieldValue,
  params: string[],
  ctx: RuleContext
) => RuleOutcome | Promise<RuleOutcome>;

export interface RuleOptions {
  /** One message, or one per locale: { en: '...', ur: '...' }. */
  message?: string | Record<string, string>;
  /** The rule returns a Promise. Async rules run after every sync rule passed. */
  async?: boolean;
  /** Keep everything after the colon as one parameter (no splitting on commas). */
  raw?: boolean;
  /** Also run when the value is empty (like "required"). */
  empty?: boolean;
  /** Extra message placeholders. */
  vars?(params: string[], ctx: RuleContext): Record<string, unknown>;
}

export interface RuleDefinition {
  name: string;
  validate: RuleFunction;
  async: boolean;
  raw: boolean;
  empty: boolean;
  vars?: RuleOptions['vars'];
}

export interface PreparedRule extends RuleSpec {
  def: RuleDefinition;
}

export type ValidationResult =
  | { valid: true }
  | { valid: false; rule: string; params: string[]; message: string };

export type MessageDictionary = Record<string, string>;

/** { en: { required: '...' } } or, for every locale, { required: '...' }. */
export type MessageOverrides = Record<string, string | MessageDictionary>;

export interface ValidateValueOptions {
  locale?: string;
  label?: string;
  messages?: MessageOverrides;
  /** Extra context for rules, such as valueOf/labelOf for match and different. */
  context?: Partial<RuleContext>;
}

export interface FieldError {
  field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  name: string;
  rule: string;
  message: string;
}

export interface FormValidatorOptions {
  /** Message language. Default: the form's lang attribute, then "en". */
  locale?: string | null;
  /** When fields are first checked: on blur (default), while typing, or only after a submit. */
  trigger?: 'blur' | 'input' | 'submit';
  /** Delay in ms before async rules run while typing. Default 300. */
  debounce?: number;
  /** Move focus to the summary or the first invalid field on submit. Default true. */
  focusInvalid?: boolean;
  /** Show an error summary: true (created at the top of the form), a selector or an element. */
  summary?: boolean | string | Element | null;
  errorClass?: string;
  invalidClass?: string;
  validClass?: string;
  pendingClass?: string;
  messages?: MessageOverrides | null;
  /** Called instead of the native submit when the form is valid. */
  onSubmit?: ((event: SubmitEvent, validator: FormValidator) => void) | null;
  /** Called when a submit is blocked. */
  onInvalid?: ((errors: FieldError[], validator: FormValidator) => void) | null;
  /** Called after each field is checked. */
  onFieldValidated?: ((field: Element, result: ValidationResult, validator: FormValidator) => void) | null;
}

type FieldRef = string | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export class FormValidator {
  constructor(form: HTMLFormElement | string, options?: FormValidatorOptions);
  readonly form: HTMLFormElement;
  options: Required<FormValidatorOptions>;
  submitted: boolean;
  validating: boolean;
  /** The active locale. */
  readonly locale: string;
  /** The current errors, without validating again. */
  readonly errors: FieldError[];
  /** Fields that have rules; one entry per checkbox or radio group. */
  fields(): Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
  findField(ref: FieldRef): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
  rulesFor(field: Element): PreparedRule[];
  valueOf(field: FieldRef): FieldValue | undefined;
  labelOf(field: FieldRef): string;
  validateField(field: FieldRef, options?: { async?: boolean; debounce?: number }): Promise<ValidationResult>;
  validate(): Promise<{ valid: boolean; errors: FieldError[] }>;
  setLocale(locale: string): Promise<void>;
  reset(): void;
  destroy(): void;
}

export function createValidator(form: HTMLFormElement | string, options?: FormValidatorOptions): FormValidator;
export function autoInit(root?: ParentNode, options?: FormValidatorOptions): FormValidator[];

export function validateValue(value: FieldValue, rules: RuleInput, options?: ValidateValueOptions): Promise<ValidationResult>;
export function validateValueSync(value: FieldValue, rules: RuleInput, options?: ValidateValueOptions): ValidationResult;
export function parseRules(input: RuleInput | null | undefined): RuleSpec[];
export function prepareRules(input: RuleInput): PreparedRule[];
export function runRules(
  value: FieldValue,
  rules: PreparedRule[],
  ctx?: Partial<RuleContext>,
  includeAsync?: boolean
): ValidationResult | Promise<ValidationResult>;
export function resolveMessage(rule: string, params?: string[], ctx?: Partial<RuleContext>): string;

export const rules: Record<string, RuleDefinition>;
export function addRule(name: string, validate: RuleFunction, options?: RuleOptions): RuleDefinition;
export function removeRule(name: string): void;

export const messages: Record<string, MessageDictionary> & { en: MessageDictionary; ur: MessageDictionary };
export function addLocale(locale: string, messages: MessageDictionary): MessageDictionary;

export function toAsciiDigits(value: unknown): string;
export function isEmpty(value: unknown): boolean;
export function format(template: string, vars?: Record<string, unknown>): string;
export function humanize(name: string): string;
export function toNumber(value: unknown): number;
export function parseDate(value: unknown): string | null;
export function toPattern(source: string): RegExp | null;
export function isEmail(value: unknown): boolean;
export function isUrl(value: unknown, protocols?: string[]): boolean;
export function remoteUrl(url: string, name: string, value: FieldValue): string;

export function normalizeMobilePk(value: unknown): string | null;
export function isMobilePk(value: unknown): boolean;
export function formatMobilePk(value: unknown, style?: 'local' | 'international'): string | null;
export function isPhonePk(value: unknown): boolean;
export function formatCnic(value: unknown): string | null;
export function isCnic(value: unknown): boolean;
export function isPostalPk(value: unknown): boolean;
export function isIbanPk(value: unknown): boolean;

declare const formValidatorLite: {
  FormValidator: typeof FormValidator;
  createValidator: typeof createValidator;
  autoInit: typeof autoInit;
  validateValue: typeof validateValue;
  validateValueSync: typeof validateValueSync;
  parseRules: typeof parseRules;
  prepareRules: typeof prepareRules;
  runRules: typeof runRules;
  resolveMessage: typeof resolveMessage;
  rules: typeof rules;
  addRule: typeof addRule;
  removeRule: typeof removeRule;
  messages: typeof messages;
  addLocale: typeof addLocale;
  toAsciiDigits: typeof toAsciiDigits;
  isEmpty: typeof isEmpty;
  format: typeof format;
  humanize: typeof humanize;
  toNumber: typeof toNumber;
  parseDate: typeof parseDate;
  toPattern: typeof toPattern;
  isEmail: typeof isEmail;
  isUrl: typeof isUrl;
  remoteUrl: typeof remoteUrl;
  normalizeMobilePk: typeof normalizeMobilePk;
  isMobilePk: typeof isMobilePk;
  formatMobilePk: typeof formatMobilePk;
  isPhonePk: typeof isPhonePk;
  formatCnic: typeof formatCnic;
  isCnic: typeof isCnic;
  isPostalPk: typeof isPostalPk;
  isIbanPk: typeof isIbanPk;
};
export default formValidatorLite;
