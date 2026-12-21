/*
 * House model service – everything about the four models: the models themselves,
 * their prices per package, features and photos.
 *
 * toHouse() converts the API's JSON (database columns, e.g. "area_m2": "56.00")
 * into the shape the views use (e.g. area: 56, prices: { roh_bau: 22000 }), so the
 * views do not need to know how the database names its columns.
 */

import { api } from './api.js';

// ---------- Reading (everyone) ----------

/**
 * GET /houses – the models, smallest first.
 * @param {{ includeInactive?: boolean }} options  hidden models too (admin only)
 */
export async function fetchHouses({ includeInactive = false } = {}) {
  const models = await api.get(`/houses${includeInactive ? '?include_inactive=true' : ''}`);
  return models.map(toHouse);
}

/** GET /houses/{slug} – one model with all photos and projects, or null if it does not exist. */
export async function fetchHouse(slug) {
  try {
    return toHouse(await api.get(`/houses/${encodeURIComponent(slug)}`));
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

/** Converts one model from the API into the object the views use. */
export function toHouse(model) {
  const features = model.features ?? [];
  const photos = model.images ?? (model.main_image ? [model.main_image] : []);
  const sideRoom = model.side_room_width_m !== null && model.side_room_length_m !== null
    ? [Number(model.side_room_width_m), Number(model.side_room_length_m)]
    : null;

  return {
    id: model.id,
    slug: model.slug,
    name: model.name,
    summary: model.summary ?? '',
    isActive: Boolean(Number(model.is_active)),
    area: Number(model.area_m2),
    bedrooms: model.bedrooms,
    bathrooms: model.bathrooms,
    // Rooms (category "room") every model has; features = the extras such as "Fireplace".
    rooms: features.filter((f) => f.category === 'room').map((f) => f.name),
    features: features.filter((f) => f.category !== 'room').map((f) => f.name),
    featureIds: features.map((f) => f.id),
    // e.g. { roh_bau: 22000, turnkey: 48000 } – the keys are the package codes
    prices: Object.fromEntries((model.prices ?? []).map((p) => [p.package_code, Number(p.price_eur)])),
    dimensions: {
      footprint: [Number(model.footprint_width_m), Number(model.footprint_length_m)],
      sideRoom,
      height: Number(model.height_m),
    },
    images: photos.map((photo) => ({ id: photo.id, src: photo.file_path, alt: photo.alt_text, sortOrder: photo.sort_order })),
    imageCount: model.image_count ?? photos.length,
    projects: model.projects ?? [],
    raw: model, // the original API data, e.g. to fill the admin edit form
  };
}

// ---------- Changing (admin) ----------

export const createHouse = (data) => api.post('/houses', data);
export const updateHouse = (id, data) => api.patch(`/houses/${id}`, data);
export const deleteHouse = (id) => api.delete(`/houses/${id}`);

export const setPrice = (houseId, packageId, priceEur) => api.put(`/houses/${houseId}/prices/${packageId}`, { price_eur: priceEur });
export const deletePrice = (houseId, packageId) => api.delete(`/houses/${houseId}/prices/${packageId}`);

export const addFeature = (houseId, featureId) => api.post(`/houses/${houseId}/features`, { feature_id: featureId });
export const removeFeature = (houseId, featureId) => api.delete(`/houses/${houseId}/features/${featureId}`);

export const fetchImages = (houseId) => api.get(`/houses/${houseId}/images`);
export const addImage = (houseId, data) => api.post(`/houses/${houseId}/images`, data);
export const updateImage = (imageId, data) => api.patch(`/images/${imageId}`, data);
export const deleteImage = (imageId) => api.delete(`/images/${imageId}`);
