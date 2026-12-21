/*
 * The interactive map on the Locations page – the visible part of the external API.
 *
 * How the pieces fit together:
 *   1. When an admin saves a location, the BACKEND asks OpenStreetMap Nominatim for its
 *      coordinates (GeocodingService.php) and stores them in the database.
 *   2. The page loads GET /projects; every project comes with the latitude/longitude
 *      of its location.
 *   3. This file draws a map with Leaflet (an open-source map library) and puts one pin
 *      on every place. The map pictures ("tiles") come from OpenStreetMap.
 *
 * Leaflet is loaded from a CDN only when the map is needed. "integrity" is the SHA-256
 * fingerprint of the exact file: if the CDN ever sent a changed file, the browser
 * would refuse to run it.
 *
 * If Leaflet cannot be loaded (e.g. no internet), the page shows a short message and
 * everything else on the page keeps working.
 */

import { escapeHtml } from './components.js';

const LEAFLET = {
  css: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css',
  cssIntegrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
  js: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js',
  jsIntegrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=',
};

// Roughly the middle of Bosnia and Herzegovina, used when there is no pin yet.
const DEFAULT_CENTER = [44.0, 17.8];
const DEFAULT_ZOOM = 7;

let leafletPromise = null;

/** Loads Leaflet once (CSS + JS) and resolves with the global "L" object. */
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = LEAFLET.css;
    css.integrity = LEAFLET.cssIntegrity;
    css.crossOrigin = '';
    document.head.append(css);

    const script = document.createElement('script');
    script.src = LEAFLET.js;
    script.integrity = LEAFLET.jsIntegrity;
    script.crossOrigin = '';
    script.onload = () => resolve(window.L);
    script.onerror = () => {
      leafletPromise = null; // allow another try on the next visit
      reject(new Error('Leaflet could not be loaded.'));
    };
    document.head.append(script);
  });
  return leafletPromise;
}

/**
 * Groups projects by place, so a place with two projects gets one pin.
 * Projects without coordinates (not geocoded yet) are left out.
 */
export function placesFromProjects(projects) {
  const places = new Map();
  for (const project of projects) {
    if (project.latitude === null || project.longitude === null) continue;
    const key = `${project.latitude},${project.longitude}`;
    if (!places.has(key)) {
      places.set(key, {
        city: project.city,
        region: project.region,
        latitude: project.latitude,
        longitude: project.longitude,
        projects: [],
      });
    }
    places.get(key).projects.push(project);
  }
  return [...places.values()];
}

/**
 * Creates the map in `container`. Returns an object with showPlaces(places),
 * which replaces the pins (used by the model filter).
 */
export async function createProjectMap(container) {
  const L = await loadLeaflet();

  const map = L.map(container, { scrollWheelZoom: false }) // the page scrolls, the map zooms with +/-
    .setView(DEFAULT_CENTER, DEFAULT_ZOOM);

  // The map pictures. OpenStreetMap requires this credit line on every map.
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  const pins = L.layerGroup().addTo(map);

  return {
    showPlaces(places) {
      pins.clearLayers();
      for (const place of places) {
        // circleMarker = a round pin drawn by Leaflet (no image files needed)
        L.circleMarker([place.latitude, place.longitude], {
          radius: 9,
          color: '#ffffff',
          weight: 2,
          fillColor: '#2f4a3a', // --color-green from base.css
          fillOpacity: 0.95,
        })
          .bindPopup(popupHtml(place))
          .bindTooltip(place.city)
          .addTo(pins);
      }
      if (places.length > 0) {
        // Zoom so that all pins are visible.
        map.fitBounds(places.map((p) => [p.latitude, p.longitude]), { padding: [40, 40], maxZoom: 10 });
      }
    },
  };
}

function popupHtml(place) {
  const models = place.projects
    .map((p) => `<a href="#/houses/${encodeURIComponent(p.model_slug)}">${escapeHtml(p.model_name)}</a>`)
    .join(', ');
  return `
    <strong>${escapeHtml(place.city)}</strong><br>
    ${place.region ? `${escapeHtml(place.region)}<br>` : ''}
    ${place.projects.length === 1 ? 'Model' : 'Models'}: ${models}`;
}
