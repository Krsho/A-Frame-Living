/*
 * How to buy view: fills in the package cards and the "who does what" table.
 * Data from the API: GET /packages (each package with its "items").
 * The seven steps themselves are page text in views/how-to-buy.html.
 */

import { fetchPackages } from '../services/packages.js';
import { packageCards, escapeHtml } from '../components.js';

export async function initHowToBuy({ outlet }) {
  const packages = await fetchPackages();
  outlet.querySelector('[data-packages]').innerHTML = packageCards(packages);
  outlet.querySelector('[data-scope-table]').innerHTML = scopeTable(packages);
}

/**
 * One row per item (e.g. "Kitchen"), one column per package:
 * ✓ = done by us (is_included = 1), — = left to the customer.
 */
function scopeTable(packages) {
  const mark = (done) =>
    done
      ? '<span class="tick" aria-label="Done by us">✓</span>'
      : '<span class="dash" aria-label="Left to you">—</span>';

  // All item names in the order of the first package that lists them.
  const itemNames = [...new Set(packages.flatMap((pkg) => pkg.items.map((i) => i.item)))];
  const isIncluded = (pkg, name) => pkg.items.some((i) => i.item === name && i.included);

  const head = packages.map((pkg) => `<th scope="col">${escapeHtml(pkg.name)}</th>`).join('');
  const body = itemNames
    .map(
      (name) => `
        <tr>
          <th scope="row">${escapeHtml(name)}</th>
          ${packages.map((pkg) => `<td>${mark(isIncluded(pkg, name))}</td>`).join('')}
        </tr>`,
    )
    .join('');

  return `
    <caption class="visually-hidden">What the packages include</caption>
    <thead><tr><td></td>${head}</tr></thead>
    <tbody>${body}</tbody>`;
}
