/*
 * My account (Profile) – for any logged-in user (the router sends guests to the login page).
 *
 * Loads:  GET /users/me          the account details
 *         GET /inquiries/mine    the inquiries this user has sent (with their status)
 * Saves:  PATCH /users/me        only the fields that changed (and a new password, if typed)
 */

import { fetchMe, updateMe } from '../services/users.js';
import { fetchMyInquiries } from '../services/inquiries.js';
import { updateSessionUser } from '../services/session.js';
import { escapeHtml, statusBadge } from '../components.js';
import { attachValidation, required, email, minLength, maxLength, pattern, matches, showServerErrors } from '../validation.js';

// Form field name -> API field name
const API_FIELDS = { firstName: 'first_name', lastName: 'last_name', email: 'email', phone: 'phone' };

export async function initProfile({ outlet, query }) {
  const [user, inquiries] = await Promise.all([fetchMe(), fetchMyInquiries()]);

  outlet.querySelector('[data-welcome]').hidden = !query.get('welcome');
  showUser(outlet, user);
  renderInquiries(outlet, inquiries);
  setUpForm(outlet, user);
}

function showUser(outlet, user) {
  outlet.querySelector('[data-profile-first-name]').textContent = user.first_name;
  outlet.querySelector('[data-profile-role]').textContent = user.role === 'admin' ? 'Administrator' : 'Customer';

  const form = outlet.querySelector('[data-profile-form]');
  form.elements.firstName.value = user.first_name;
  form.elements.lastName.value = user.last_name;
  form.elements.email.value = user.email;
  form.elements.phone.value = user.phone ?? '';
}

function setUpForm(outlet, initialUser) {
  let user = initialUser;
  const form = outlet.querySelector('[data-profile-form]');
  const status = outlet.querySelector('[data-form-status]');
  const saved = outlet.querySelector('[data-form-saved]');
  const submitButton = outlet.querySelector('[data-submit]');

  attachValidation(
    form,
    {
      firstName: [required('Please enter your first name.'), maxLength(60)],
      lastName: [required('Please enter your last name.'), maxLength(60)],
      email: [required('Please enter your email address.'), email(), maxLength(150)],
      phone: [pattern(/^\+?[\d\s()/-]{6,20}$/, 'Please enter a valid phone number, for example +387 61 123 456.')],
      password: [
        minLength(8, 'Your new password needs at least 8 characters.'),
        maxLength(72),
        pattern(/[A-Za-z]/, 'Your new password needs at least one letter.'),
        pattern(/\d/, 'Your new password needs at least one number.'),
      ],
      passwordConfirm: [matches('password', 'The passwords do not match.')],
    },
    {
      summary: outlet.querySelector('[data-form-summary]'),
      async onValid(values) {
        status.hidden = true;
        saved.hidden = true;

        // Send only what changed (PATCH), plus the new password if one was typed.
        const changes = {};
        for (const [formName, apiName] of Object.entries(API_FIELDS)) {
          const before = user[apiName] ?? '';
          if (values[formName] !== before) changes[apiName] = values[formName] === '' ? null : values[formName];
        }
        if (values.password) changes.password = values.password;
        if (Object.keys(changes).length === 0) {
          saved.hidden = false;
          return;
        }

        submitButton.disabled = true;
        try {
          user = await updateMe(changes);
          updateSessionUser(user); // the header shows the new first name
          showUser(outlet, user);
          form.elements.password.value = '';
          form.elements.passwordConfirm.value = '';
          saved.hidden = false;
        } catch (error) {
          const fieldNames = Object.fromEntries(Object.entries(API_FIELDS).map(([form, api]) => [api, form]));
          const shown = [400, 409].includes(error.status) && showServerErrors(form, error.details, fieldNames);
          if (!shown) {
            status.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
            status.hidden = false;
          }
        } finally {
          submitButton.disabled = false;
        }
      },
    },
  );
}

function renderInquiries(outlet, inquiries) {
  const table = outlet.querySelector('[data-profile-inquiries]');
  outlet.querySelector('[data-profile-no-inquiries]').hidden = inquiries.length > 0;
  table.closest('.table-scroll').hidden = inquiries.length === 0;

  table.innerHTML = `
    <caption class="visually-hidden">Inquiries you have sent</caption>
    <thead>
      <tr><th scope="col">Date</th><th scope="col">Subject</th><th scope="col">Model</th><th scope="col">Status</th></tr>
    </thead>
    <tbody>
      ${inquiries
        .map((inquiry) => `
          <tr>
            <td>${escapeHtml(inquiry.created_at.slice(0, 10))}</td>
            <td>${escapeHtml(inquiry.subject)}</td>
            <td>${inquiry.model_slug ? `<a href="#/houses/${encodeURIComponent(inquiry.model_slug)}">${escapeHtml(inquiry.model_name)}</a>` : '—'}</td>
            <td>${statusBadge(inquiry.status)}</td>
          </tr>`)
        .join('')}
    </tbody>`;
}
