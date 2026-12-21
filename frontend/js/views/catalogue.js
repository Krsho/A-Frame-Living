/*
 * Catalogue view: model cards, bedroom/feature filters and the comparison table.
 * Data from the API: GET /houses (models with prices and features) and GET /packages.
 */

import { fetchHouses } from '../services/houses.js';
import { fetchPackages } from '../services/packages.js';
import {
  houseCard, packageCards, escapeHtml, formatPrice, formatSize, formatMetres, pluralize,
} from '../components.js';

export async function initCatalogue({ outlet }) {
  const [houses, packages] = await Promise.all([fetchHouses(), fetchPackages()]);

  // Filter options come from the data, so they never list a feature or bedroom
  // count that no model has.
  const featureOptions = [...new Set(houses.flatMap((house) => house.features))];
  const bedroomOptions = [...new Set(houses.map((house) => house.bedrooms))].sort((a, b) => a - b);

  const form = outlet.querySelector('[data-filters]');
  const grid = outlet.querySelector('[data-house-grid]');
  const emptyState = outlet.querySelector('[data-empty-state]');
  const count = outlet.querySelector('[data-result-count]');

  renderFilterOptions(outlet, bedroomOptions, featureOptions);
  outlet.querySelector('[data-compare-table]').innerHTML = comparisonTable(houses, packages, featureOptions);
  outlet.querySelector('[data-packages]').innerHTML = packageCards(packages);

  function applyFilters() {
    const { bedrooms, features } = readFilters(form);
    const matches = houses.filter(
      (house) =>
        (bedrooms === null || house.bedrooms === bedrooms) &&
        features.every((feature) => house.features.includes(feature)),
    );

    grid.innerHTML = matches.map((house) => houseCard(house, packages)).join('');
    grid.hidden = matches.length === 0;
    emptyState.hidden = matches.length > 0;
    count.textContent = `Showing ${matches.length} of ${pluralize(houses.length, 'model')}`;
  }

  form.addEventListener('change', applyFilters);
  // A "reset" event fires before the form clears its inputs, so wait one tick.
  form.addEventListener('reset', () => setTimeout(applyFilters));
  outlet.querySelectorAll('[data-clear-filters]').forEach((button) => {
    if (button.type !== 'reset') button.addEventListener('click', () => form.reset());
  });

  applyFilters();
}

function renderFilterOptions(outlet, bedroomOptions, featureOptions) {
  const bedroomChoices = [{ value: '', label: 'All' }].concat(
    bedroomOptions.map((n) => ({ value: String(n), label: String(n) })),
  );
  outlet.querySelector('[data-bedroom-options]').innerHTML = bedroomChoices
    .map(
      (choice, i) => `
        <label class="chip-option">
          <input type="radio" name="bedrooms" value="${choice.value}" ${i === 0 ? 'checked' : ''}>
          <span>${escapeHtml(choice.label)}</span>
        </label>`,
    )
    .join('');

  outlet.querySelector('[data-feature-options]').innerHTML = featureOptions
    .map(
      (feature) => `
        <label class="chip-option">
          <input type="checkbox" name="features" value="${escapeHtml(feature)}">
          <span>${escapeHtml(feature)}</span>
        </label>`,
    )
    .join('');
}

function readFilters(form) {
  const data = new FormData(form);
  const bedrooms = data.get('bedrooms');
  return {
    bedrooms: bedrooms ? Number(bedrooms) : null,
    features: data.getAll('features'),
  };
}

function comparisonTable(houses, packages, featureOptions) {
  const listed = (yes) =>
    yes
      ? '<span class="tick" aria-label="Listed">✓</span>'
      : '<span class="dash" aria-label="Not listed">—</span>';

  // Each row: a label and how to show the value for one house.
  const rows = [
    ['Living area', (h) => `${h.area} m²`],
    ['Bedrooms', (h) => h.bedrooms],
    ['Bathrooms', (h) => h.bathrooms],
    ...(houses[0]?.rooms ?? []).map((room) => [room, (h) => listed(h.rooms.includes(room))]),
    ...featureOptions.map((feature) => [feature, (h) => listed(h.features.includes(feature))]),
    // One price row per package, e.g. "ROH BAU" and "Turnkey"
    ...packages.map((pkg) => [pkg.name, (h) => (h.prices[pkg.key] !== undefined ? `<strong>${formatPrice(h.prices[pkg.key])}</strong>` : listed(false))]),
    ['Footprint', (h) => formatSize(h.dimensions.footprint)],
    ['Side room', (h) => (h.dimensions.sideRoom ? formatSize(h.dimensions.sideRoom) : listed(false))],
    ['Height', (h) => formatMetres(h.dimensions.height)],
    ['', (h) => `<a class="text-link" href="#/houses/${h.slug}">View ${escapeHtml(h.name)}</a>`],
  ];

  const head = houses.map((h) => `<th scope="col">${escapeHtml(h.name)}</th>`).join('');
  const body = rows
    .map(
      ([label, cell]) => `
        <tr>
          <th scope="row">${escapeHtml(label)}</th>
          ${houses.map((h) => `<td>${cell(h)}</td>`).join('')}
        </tr>`,
    )
    .join('');

  return `
    <caption class="visually-hidden">Comparison of the four A-frame models</caption>
    <thead><tr><td></td>${head}</tr></thead>
    <tbody>${body}</tbody>`;
}
