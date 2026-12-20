/*
 * Contact view: company details and the inquiry form.
 * - Company details: GET /company.
 * - "Inquire about Norway" links here as #/contact?model=norway; the model is
 *   looked up (GET /houses/norway) and its id is sent with the inquiry.
 * - Sending: POST /inquiries through js/services/inquiries.js. A logged-in
 *   customer's name and e-mail are filled in, and the inquiry is linked to them.
 * Validation rules come from js/validation.js; the backend checks everything again.
 */

import { fetchCompany } from '../services/content.js';
import { fetchHouse } from '../services/houses.js';
import { submitInquiry } from '../services/inquiries.js';
import { getUser } from '../services/session.js';
import { escapeHtml } from '../components.js';
import { attachValidation, required, email, minLength, maxLength, showServerErrors } from '../validation.js';

const schema = {
  name: [required('Please enter your name.'), minLength(2, 'Your name should be at least 2 characters.'), maxLength(120)],
  email: [required('Please enter your email address.'), email(), maxLength(150)],
  subject: [required('Please enter a subject.'), minLength(3, 'The subject should be at least 3 characters.'), maxLength(150)],
  message: [
    required('Please enter a message.'),
    minLength(10, 'Please write at least 10 characters so we know how to help.'),
    maxLength(2000),
  ],
};

export async function initContact({ outlet, query }) {
  const modelSlug = query.get('model');
  const [company, house] = await Promise.all([fetchCompany(), modelSlug ? fetchHouse(modelSlug) : null]);
  renderCompanyDetails(outlet.querySelector('[data-company-details]'), company);

  const form = outlet.querySelector('[data-contact-form]');
  const status = outlet.querySelector('[data-form-status]');
  const submitButton = outlet.querySelector('[data-submit]');
  const success = outlet.querySelector('[data-contact-success]');
  const user = getUser();

  if (house) form.elements.subject.value = `Inquiry about the ${house.name} model`;
  if (user) {
    form.elements.name.value = `${user.first_name} ${user.last_name}`;
    form.elements.email.value = user.email;
  }

  const setSending = (sending) => {
    submitButton.disabled = sending;
    submitButton.textContent = sending ? 'Sending…' : 'Send message';
    form.setAttribute('aria-busy', String(sending));
  };

  const validation = attachValidation(form, schema, {
    summary: outlet.querySelector('[data-form-summary]'),
    async onValid(values) {
      status.hidden = true;
      setSending(true);
      try {
        await submitInquiry({ ...values, ...(house ? { model_id: house.id } : {}) });
        showSuccess(values);
      } catch (error) {
        // 400: the server found a problem with a field -> show it there.
        if (!(error.status === 400 && showServerErrors(form, error.details))) {
          status.innerHTML = `<p class="notice__title">Your message could not be sent.</p>
            <p>${escapeHtml(error.message)} Your text has been kept.</p>`;
          status.hidden = false;
        }
      } finally {
        setSending(false);
      }
    },
  });

  function showSuccess(values) {
    success.querySelector('[data-success-name]').textContent = values.name;
    success.querySelector('[data-success-account]').hidden = !getUser();
    success.querySelector('[data-success-summary]').innerHTML = [
      ['Email', values.email],
      ['Subject', values.subject],
      ['Message', values.message],
    ]
      .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`)
      .join('');
    form.hidden = true;
    success.hidden = false;
    success.querySelector('.contact-success__title').focus();
  }

  outlet.querySelector('[data-send-another]').addEventListener('click', () => {
    validation.reset();
    if (user) {
      form.elements.name.value = `${user.first_name} ${user.last_name}`;
      form.elements.email.value = user.email;
    }
    status.hidden = true;
    success.hidden = true;
    form.hidden = false;
    (user ? form.elements.subject : form.elements.name).focus();
  });
}

function renderCompanyDetails(list, company) {
  const phoneHref = `tel:${company.phone.replace(/[^\d+]/g, '')}`;
  const hours = [
    ['Monday – Friday', company.hours_weekdays],
    ['Saturday', company.hours_saturday],
  ]
    .filter(([, time]) => time) // null = closed that day
    .map(([days, time]) => `<span class="contact-list__line">${escapeHtml(days)}: ${escapeHtml(time)}</span>`)
    .join('');
  list.innerHTML = `
    <div><dt>Email</dt><dd><a href="mailto:${escapeHtml(company.email)}">${escapeHtml(company.email)}</a></dd></div>
    <div><dt>Phone</dt><dd><a href="${escapeHtml(phoneHref)}">${escapeHtml(company.phone)}</a></dd></div>
    <div><dt>Office</dt><dd>${escapeHtml(company.city)}<br>${escapeHtml(company.country)}</dd></div>
    ${hours ? `<div><dt>Office hours</dt><dd>${hours}</dd></div>` : ''}`;
}
