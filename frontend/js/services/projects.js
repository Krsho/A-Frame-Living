/*
 * Projects and locations service – where houses have been built.
 * Locations carry map coordinates found by the backend with OpenStreetMap Nominatim
 * (the external API); the map on the Locations page uses them.
 */

import { api } from './api.js';

/**
 * GET /projects – every completed project with its model and location, e.g.
 * { id, model_slug: 'norway', model_name: 'Norway', city: 'Kupres', region, country,
 *   setting: 'Mountain', latitude: 43.99, longitude: 17.27 }
 * Coordinates are numbers, or null if the location has not been geocoded yet.
 */
export async function fetchProjects() {
  const projects = await api.get('/projects');
  return projects.map((p) => ({
    ...p,
    latitude: p.latitude === null ? null : Number(p.latitude),
    longitude: p.longitude === null ? null : Number(p.longitude),
  }));
}

export const fetchLocations = () => api.get('/locations');

// ---------- Changing (admin) ----------

export const createProject = (data) => api.post('/projects', data);
export const updateProject = (id, data) => api.patch(`/projects/${id}`, data);
export const deleteProject = (id) => api.delete(`/projects/${id}`);

// Saving a location makes the backend look up its coordinates (answer: location + "geocoding").
export const createLocation = (data) => api.post('/locations', data);
export const updateLocation = (id, data) => api.patch(`/locations/${id}`, data);
export const deleteLocation = (id) => api.delete(`/locations/${id}`);
export const geocodeLocation = (id) => api.post(`/locations/${id}/geocode`);
export const geocodeMissingLocations = () => api.post('/locations/geocode-missing');

/** Link to the place on OpenStreetMap (no API key needed). */
export function mapUrl(project) {
  if (project.latitude !== null && project.longitude !== null) {
    return `https://www.openstreetmap.org/?mlat=${project.latitude}&mlon=${project.longitude}#map=13/${project.latitude}/${project.longitude}`;
  }
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${project.city}, ${project.country}`)}`;
}
