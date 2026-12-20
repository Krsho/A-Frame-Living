/*
 * FAQ view: renders the questions from the API (GET /faqs) as <details> items,
 * grouped by category. <details>/<summary> open and close with mouse, Enter and
 * Space without extra code.
 *
 * Answers are plain text from the database. They are escaped (never inserted as
 * HTML), and an optional link (link_label + link_url) is shown below the answer.
 */

import { fetchFaqs } from '../services/content.js';
import { escapeHtml } from '../components.js';

// The headings of the categories, in the order of the page. The keys are the
// values of the faqs.category column; the labels are page text.
export const FAQ_CATEGORIES = {
  models: 'Models and prices',
  packages: 'ROH BAU or Turnkey',
  customization: 'Customization',
  locations: 'Locations',
  process: 'Buying process',
};

export async function initFaq({ outlet }) {
  const faqs = await fetchFaqs();
  const groups = Object.entries(FAQ_CATEGORIES)
    .map(([id, title]) => ({ id, title, items: faqs.filter((faq) => faq.category === id) }))
    .filter((group) => group.items.length > 0);

  outlet.querySelector('[data-faq-categories]').innerHTML = groups
    .map((group) => `<li><a href="#/faq?section=faq-${group.id}">${escapeHtml(group.title)}</a></li>`)
    .join('');

  outlet.querySelector('[data-faq-list]').innerHTML = groups
    .map(
      (group) => `
        <section class="faq-group anchor-target" id="faq-${group.id}" aria-labelledby="faq-${group.id}-title">
          <h2 class="faq-group__title" id="faq-${group.id}-title">${escapeHtml(group.title)}</h2>
          ${group.items.map(faqItem).join('')}
        </section>`,
    )
    .join('');

  const setAll = (open) => outlet.querySelectorAll('.faq-item').forEach((item) => (item.open = open));
  outlet.querySelector('[data-faq-expand]').addEventListener('click', () => setAll(true));
  outlet.querySelector('[data-faq-collapse]').addEventListener('click', () => setAll(false));
}

function faqItem(faq) {
  // Only site links (#/…) and http(s) links are allowed by the backend; check again here.
  const safeLink = faq.link_url && /^(#\/|https?:\/\/)/.test(faq.link_url);
  const link = safeLink && faq.link_label
    ? `<p><a href="${escapeHtml(faq.link_url)}">${escapeHtml(faq.link_label)}</a></p>`
    : '';
  return `
    <details class="faq-item">
      <summary class="faq-item__question">${escapeHtml(faq.question)}</summary>
      <div class="faq-item__answer"><p>${escapeHtml(faq.answer)}</p>${link}</div>
    </details>`;
}
