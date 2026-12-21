/*
 * Log in and Register views.
 *
 * Log in:   POST /auth/login with e-mail and password. The answer contains a JWT,
 *           which js/services/session.js stores. Then the user goes to the page
 *           they wanted (#/login?next=/profile) or to their start page
 *           (admin -> Admin dashboard, customer -> My account).
 * Register: POST /auth/register creates a customer account and logs in at once.
 *
 * The browser checks the fields first (js/validation.js); the backend checks again
 * and its messages (e.g. "e-mail already exists") are shown under the fields.
 */

import { attachValidation, required, email, minLength, maxLength, pattern, matches, showServerErrors } from '../validation.js';
import { login, register } from '../services/auth.js';
import { getUser } from '../services/session.js';
import { escapeHtml } from '../components.js';

export function initLogin({ outlet, query }) {
  const form = outlet.querySelector('[data-login-form]');
  const status = outlet.querySelector('[data-form-status]');
  const submitButton = outlet.querySelector('[data-submit]');

  // Why the user is here, e.g. after the token expired or when opening a protected page.
  const reason = outlet.querySelector('[data-login-reason]');
  if (query.get('expired')) {
    showNotice(reason, 'Your session has expired. Please log in again.');
  } else if (query.get('next')) {
    showNotice(reason, 'Please log in to continue.');
  }

  attachValidation(
    form,
    {
      email: [required('Please enter your email address.'), email()],
      password: [required('Please enter your password.')],
    },
    {
      summary: outlet.querySelector('[data-form-summary]'),
      async onValid(values) {
        status.hidden = true;
        setBusy(submitButton, true, 'Logging in…');
        try {
          const user = await login(values.email, values.password);
          location.hash = nextPage(query, user);
        } catch (error) {
          // 401 = wrong e-mail or password (the backend does not say which, on purpose)
          showError(status, error.message);
          form.elements.password.value = '';
          form.elements.password.focus();
        } finally {
          setBusy(submitButton, false, 'Log in');
        }
      },
    },
  );
}

export function initRegister({ outlet }) {
  const form = outlet.querySelector('[data-register-form]');
  const status = outlet.querySelector('[data-form-status]');
  const submitButton = outlet.querySelector('[data-submit]');

  attachValidation(
    form,
    {
      firstName: [required('Please enter your first name.'), maxLength(60)],
      lastName: [required('Please enter your last name.'), maxLength(60)],
      email: [required('Please enter your email address.'), email(), maxLength(150)],
      phone: [pattern(/^\+?[\d\s()/-]{6,20}$/, 'Please enter a valid phone number, for example +387 61 123 456.')],
      password: [
        required('Please choose a password.'),
        minLength(8, 'Your password needs at least 8 characters.'),
        maxLength(72, 'Your password can have at most 72 characters.'),
        pattern(/[A-Za-z]/, 'Your password needs at least one letter.'),
        pattern(/\d/, 'Your password needs at least one number.'),
      ],
      passwordConfirm: [required('Please repeat your password.'), matches('password', 'The passwords do not match.')],
      terms: [required('Please accept this to create an account.')],
    },
    {
      summary: outlet.querySelector('[data-form-summary]'),
      async onValid(values) {
        status.hidden = true;
        setBusy(submitButton, true, 'Creating account…');
        try {
          await register({
            first_name: values.firstName,
            last_name: values.lastName,
            email: values.email,
            password: values.password,
            ...(values.phone ? { phone: values.phone } : {}),
          });
          location.hash = '#/profile?welcome=1';
        } catch (error) {
          // The form uses camelCase names; the API uses the database column names.
          const shown = [400, 409].includes(error.status)
            && showServerErrors(form, error.details, { first_name: 'firstName', last_name: 'lastName' });
          if (!shown) showError(status, error.message);
        } finally {
          setBusy(submitButton, false, 'Create account');
        }
      },
    },
  );
}

/** Where to go after logging in: the page from ?next=, otherwise the role's start page. */
function nextPage(query, user = getUser()) {
  const next = query.get('next');
  // Only paths inside this site ("/profile"), never a full address to another website.
  if (next && next.startsWith('/') && !next.startsWith('//')) return `#${next}`;
  return user?.role === 'admin' ? '#/admin' : '#/profile';
}

function setBusy(button, busy, text) {
  button.disabled = busy;
  button.textContent = text;
}

function showNotice(element, text) {
  element.textContent = text;
  element.hidden = false;
}

function showError(element, message) {
  element.innerHTML = `<p>${escapeHtml(message)}</p>`;
  element.hidden = false;
}
