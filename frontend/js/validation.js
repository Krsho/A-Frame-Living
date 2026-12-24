/*
 * Reusable client-side form validation.
 *
 * A "schema" lists the rules for each field by its name attribute:
 *   const schema = { email: [required('Please enter your email.'), email()] };
 *   const form = attachValidation(formElement, schema, { summary, onValid });
 *
 * Each rule is a function that returns an error message, or null when the
 * value is fine. The first failing rule's message is shown under the field
 * (in the element with id "<field id>-error"), the field gets
 * aria-invalid="true", and a summary box lists all problems.
 *
 * This only helps the user; the PHP backend (Validator.php) checks everything again.
 */

import { escapeHtml } from './components.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ---------- Rules ----------

export const required = (message = 'This field is required.') => (value) =>
  value.trim() === '' ? message : null;

export const email = (message = 'Please enter a valid email address, for example name@example.com.') => (value) =>
  value.trim() === '' || EMAIL_PATTERN.test(value.trim()) ? null : message;

export const minLength = (min, message = `Please use at least ${min} characters.`) => (value) =>
  value.trim() === '' || value.trim().length >= min ? null : message;

export const maxLength = (max, message = `Please use at most ${max} characters.`) => (value) =>
  value.trim().length <= max ? null : message;

/** The value must match a regular expression, e.g. pattern(/\d/, 'Include a number.') */
export const pattern = (regex, message) => (value) =>
  value.trim() === '' || regex.test(value.trim()) ? null : message;

/** The value must equal another field's value, e.g. matches('password', 'Passwords do not match.') */
export const matches = (otherName, message) => (value, form) =>
  value === '' || value === fieldOf(form, otherName).value ? null : message;

/** A number between min and max (both optional). whole = true also rejects 2.5. */
export const numberBetween = (min, max, whole = false) => (value) => {
  if (value.trim() === '') return null;
  const number = Number(value);
  if (Number.isNaN(number)) return 'Please enter a number.';
  if (whole && !Number.isInteger(number)) return 'Please enter a whole number.';
  if (min !== undefined && number < min) return `Please enter at least ${min}.`;
  if (max !== undefined && number > max) return `Please enter at most ${max}.`;
  return null;
};

/** A date (YYYY-MM-DD) that is today or earlier. Dates in this format can be compared as text. */
export const notInFuture = (message = 'The date cannot be in the future.') => (value) => {
  const now = new Date();
  const twoDigits = (n) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
  return value === '' || value <= today ? null : message;
};

/** This field must be filled in when the other one is, e.g. a link text needs a link address. */
export const requiredWith = (otherName, message) => (value, form) =>
  value.trim() === '' && fieldOf(form, otherName).value.trim() !== '' ? message : null;

// Rules used by several forms. They are the same as in backend/services/Validator.php.

/** max: 20 for a user's phone, 30 for the company's (the size of the database column). */
export const phone = (max = 20) =>
  pattern(new RegExp(`^\\+?[0-9 ()/-]{6,${max}}$`), 'Please enter a valid phone number, for example +387 61 123 456.');

/** 8-72 characters with a letter and a number. An empty value is fine; add required() if it is not. */
export const passwordRules = () => [
  minLength(8, 'The password needs at least 8 characters.'),
  maxLength(72, 'The password can have at most 72 characters.'),
  pattern(/[A-Za-z]/, 'The password needs at least one letter.'),
  pattern(/\d/, 'The password needs at least one number.'),
];

// ---------- Helpers ----------

function fieldOf(form, name) {
  return form.elements.namedItem(name);
}

// Checkboxes count as filled in only when ticked.
function valueOf(field) {
  if (field.type === 'checkbox') return field.checked ? 'on' : '';
  return field.value;
}

/** Checks one field, shows or clears its message, and returns the message (or null). */
export function validateField(form, name, rules) {
  const field = fieldOf(form, name);
  // badInput: something was typed that is not a number or date (e.g. "2-3"). The browser then
  // reports an EMPTY value, so without this check the mistake would look like "nothing typed".
  const message = field.validity?.badInput && rules.length > 0
    ? 'Please enter a valid value.'
    : rules.map((rule) => rule(valueOf(field), form)).find(Boolean) ?? null;
  const errorElement = document.getElementById(`${field.id}-error`);

  if (message) {
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.removeAttribute('aria-invalid');
  }
  if (errorElement) errorElement.textContent = message ?? '';
  return message;
}

function renderSummary(summary, form, errors) {
  if (!summary) return;
  if (errors.length === 0) {
    summary.hidden = true;
    summary.innerHTML = '';
    return;
  }
  const items = errors
    .map(({ name, message }) => {
      const id = fieldOf(form, name).id;
      return `<li><a href="#${id}" data-focus-field="${id}">${escapeHtml(message)}</a></li>`;
    })
    .join('');
  const count = errors.length === 1 ? 'There is 1 problem' : `There are ${errors.length} problems`;
  summary.innerHTML = `<p class="notice__title">${count}:</p><ul>${items}</ul>`;
  summary.hidden = false;
}

/** The trimmed values of all fields in the schema, e.g. { name: 'Ana', email: '...' }. Checkboxes give true/false. */
export function readValues(form, schema) {
  return Object.fromEntries(
    Object.keys(schema).map((name) => {
      const field = fieldOf(form, name);
      return [name, field.type === 'checkbox' ? field.checked : field.value.trim()];
    }),
  );
}

/**
 * Connects a form to a schema.
 * - On submit: validates everything; if there are errors it shows them and
 *   focuses the first invalid field, otherwise it calls onValid(values).
 * - On leaving a field: checks it (only if something was typed, or after the
 *   first submit attempt), so mistakes show early without nagging.
 * - After the first submit attempt, errors disappear as soon as they are fixed.
 * Returns { reset() } to clear the form and all messages.
 */
export function attachValidation(form, schema, { summary = null, onValid }) {
  let attempted = false;
  let summaryKey = '';
  form.noValidate = true; // we show our own messages instead of the browser's

  const validateAll = () =>
    Object.entries(schema)
      .map(([name, rules]) => ({ name, message: validateField(form, name, rules) }))
      .filter((result) => result.message);

  // Only re-render the summary when the list of problems changes,
  // so screen readers do not re-announce it on every keystroke.
  const updateSummary = (errors, force = false) => {
    const key = errors.map((e) => `${e.name}:${e.message}`).join('|');
    if (force || key !== summaryKey) renderSummary(summary, form, errors);
    summaryKey = key;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    attempted = true;
    const errors = validateAll();
    updateSummary(errors, true);
    if (errors.length > 0) {
      fieldOf(form, errors[0].name).focus();
      return;
    }
    onValid(readValues(form, schema));
  });

  form.addEventListener('input', (event) => {
    if (attempted && schema[event.target.name]) updateSummary(validateAll());
  });

  form.addEventListener('focusout', (event) => {
    const { name } = event.target;
    if (!schema[name]) return;
    if (attempted) {
      updateSummary(validateAll());
    } else if (valueOf(event.target).trim() !== '') {
      validateField(form, name, schema[name]);
    }
  });

  // Links in the summary move focus to the field (without changing the URL/route).
  summary?.addEventListener('click', (event) => {
    const link = event.target.closest('[data-focus-field]');
    if (!link) return;
    event.preventDefault();
    document.getElementById(link.dataset.focusField).focus();
  });

  return {
    reset() {
      attempted = false;
      summaryKey = '';
      form.reset();
      Object.keys(schema).forEach((name) => validateField(form, name, []));
      renderSummary(summary, form, []);
    },
  };
}

/**
 * Shows the backend's field errors (the "details" of a 400 or 409 answer) under the fields,
 * e.g. { email: 'An account with this e-mail already exists.' }.
 * The browser checks first, but the server always checks again – it can know more
 * (for example that an e-mail is already registered).
 * @param {object} fieldNames maps API field names to form field names, e.g. { first_name: 'firstName' }
 * @returns {boolean} true if at least one message could be shown next to a field
 */
export function showServerErrors(form, details = {}, fieldNames = {}) {
  const found = Object.entries(details)
    .map(([apiName, message]) => ({ field: form.elements.namedItem(fieldNames[apiName] ?? apiName), message }))
    .filter(({ field }) => field && field.id);
  if (found.length === 0) return false;

  // Focus first: moving the focus makes the form re-check the field that loses it
  // (see attachValidation), which would otherwise erase the messages written below.
  found[0].field.focus();
  for (const { field, message } of found) {
    field.setAttribute('aria-invalid', 'true');
    const errorElement = document.getElementById(`${field.id}-error`);
    if (errorElement) errorElement.textContent = message;
  }
  return true;
}
