/*
 * Home view: fills in the featured models and the key numbers.
 * Data from the API: GET /houses, GET /packages and GET /projects (loaded at the same time).
 */

import { fetchHouses } from '../services/houses.js';
import { fetchPackages } from '../services/packages.js';
import { fetchProjects } from '../services/projects.js';
import { houseCard } from '../components.js';

export async function initHome({ outlet }) {
  // Promise.all starts the three requests together and waits until all have answered.
  const [houses, packages, projects] = await Promise.all([fetchHouses(), fetchPackages(), fetchProjects()]);

  outlet.querySelector('[data-featured-houses]').innerHTML = houses.map((house) => houseCard(house, packages)).join('');

  const areas = houses.map((house) => house.area);
  setText(outlet, '[data-stat="models"]', houses.length);
  setText(outlet, '[data-stat="locations"]', projects.length);
  setText(outlet, '[data-stat="area"]', areas.length ? `${Math.min(...areas)}–${Math.max(...areas)} m²` : '–');
}

function setText(root, selector, value) {
  const element = root.querySelector(selector);
  if (element) element.textContent = value;
}
