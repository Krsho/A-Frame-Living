/*
 * Locations view: the map, the key numbers, a model filter and one card per project.
 * Data from the API: GET /projects (every project with its model and location,
 * including the coordinates found by OpenStreetMap Nominatim).
 */

import { fetchProjects, mapUrl } from '../services/projects.js';
import { createProjectMap, placesFromProjects } from '../map.js';
import { escapeHtml, pluralize } from '../components.js';

export async function initLocations({ outlet }) {
  const projects = await fetchProjects();

  const grid = outlet.querySelector('[data-location-grid]');
  const countText = outlet.querySelector('[data-location-count]');
  const form = outlet.querySelector('[data-location-filter]');

  // How many projects per model, e.g. { norway: { name: 'Norway', count: 11 }, ... }
  const models = new Map();
  for (const p of projects) {
    const entry = models.get(p.model_slug) ?? { id: p.model_id, slug: p.model_slug, name: p.model_name, count: 0 };
    entry.count += 1;
    models.set(p.model_slug, entry);
  }
  // Filter chips in model order (Atlantic, Norway, …); the most built model for the key numbers.
  const inModelOrder = [...models.values()].sort((a, b) => a.id - b.id);
  const byCount = [...inModelOrder].sort((a, b) => b.count - a.count);

  // Key numbers
  outlet.querySelector('[data-stat="locations"]').textContent = projects.length;
  outlet.querySelector('[data-stat="models"]').textContent = models.size;
  outlet.querySelector('[data-stat="top-model"]').textContent = byCount[0]?.name ?? '–';

  // Filter chips: "All" plus every model that has been built, with its count
  const options = [{ value: '', label: 'All', count: projects.length }].concat(
    inModelOrder.map((m) => ({ value: m.slug, label: m.name, count: m.count })),
  );
  outlet.querySelector('[data-model-options]').innerHTML = options
    .map(
      (option, i) => `
        <label class="chip-option">
          <input type="radio" name="model" value="${escapeHtml(option.value)}" ${i === 0 ? 'checked' : ''}>
          <span>${escapeHtml(option.label)} <span class="chip-count">${option.count}</span></span>
        </label>`,
    )
    .join('');

  // The map is created in the background; the cards do not wait for it.
  const mapReady = setUpMap(outlet, projects);

  function render() {
    const model = new FormData(form).get('model');
    const shown = model ? projects.filter((p) => p.model_slug === model) : projects;
    grid.innerHTML = shown.map(locationCard).join('');
    countText.textContent = `Showing ${shown.length} of ${pluralize(projects.length, 'location')}`;
    mapReady.then((map) => map?.showPlaces(placesFromProjects(shown)));
  }

  form.addEventListener('change', render);
  render();
}

/** Shows the map, or a short message if there is nothing to show or Leaflet cannot load. */
async function setUpMap(outlet, projects) {
  const container = outlet.querySelector('[data-map]');
  const note = outlet.querySelector('[data-map-note]');
  const showNote = (text) => {
    note.textContent = text;
    note.hidden = false;
  };

  const withCoordinates = projects.filter((p) => p.latitude !== null && p.longitude !== null).length;
  if (withCoordinates === 0) {
    container.hidden = true;
    showNote('The map will appear as soon as the locations have been looked up on OpenStreetMap. Until then, use the “Map” link on each card.');
    return null;
  }

  try {
    const map = await createProjectMap(container);
    if (withCoordinates < projects.length) {
      showNote(`${pluralize(projects.length - withCoordinates, 'location')} without coordinates yet – not shown on the map.`);
    }
    return map;
  } catch {
    container.hidden = true;
    showNote('The map could not be loaded right now. Use the “Map” link on each card instead.');
    return null;
  }
}

function locationCard(project) {
  const modelUrl = `#/houses/${encodeURIComponent(project.model_slug)}`;
  return `
    <li class="location-card">
      <div class="location-card__top">
        <a class="badge" href="${modelUrl}">${escapeHtml(project.model_name)}</a>
        ${project.setting ? `<span class="location-card__setting">${escapeHtml(project.setting)}</span>` : ''}
      </div>
      <h3 class="location-card__city">${escapeHtml(project.city)}</h3>
      <p class="location-card__region">
        <svg class="location-card__pin" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
        ${project.region ? `${escapeHtml(project.region)}, ` : ''}${escapeHtml(project.country)}
      </p>
      <div class="location-card__links">
        <a class="text-link" href="${modelUrl}">The ${escapeHtml(project.model_name)} model</a>
        <a class="text-link" href="${escapeHtml(mapUrl(project))}" target="_blank" rel="noopener">
          Map<span class="visually-hidden"> of ${escapeHtml(project.city)} (opens in a new tab)</span> ↗
        </a>
      </div>
    </li>`;
}
