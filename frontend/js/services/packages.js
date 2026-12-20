/*
 * Package service – ROH BAU and Turnkey, with the list of what each includes.
 */

import { api } from './api.js';

/** GET /packages – e.g. [{ id: 1, key: 'roh_bau', name: 'ROH BAU', description, items: [...] }] */
export async function fetchPackages() {
  const packages = await api.get('/packages');
  return packages.map((p) => ({
    id: p.id,
    key: p.code, // the key of this package in house.prices, e.g. house.prices.roh_bau
    code: p.code,
    name: p.name,
    description: p.description ?? '',
    items: (p.items ?? []).map((item) => ({
      id: item.id,
      item: item.item,
      included: Boolean(Number(item.is_included)),
      sortOrder: item.sort_order,
    })),
  }));
}

// ---------- Changing (admin) ----------

export const createPackage = (data) => api.post('/packages', data);
export const updatePackage = (id, data) => api.patch(`/packages/${id}`, data);
export const deletePackage = (id) => api.delete(`/packages/${id}`);

export const addPackageItem = (packageId, data) => api.post(`/packages/${packageId}/items`, data);
export const updatePackageItem = (itemId, data) => api.patch(`/package-items/${itemId}`, data);
export const deletePackageItem = (itemId) => api.delete(`/package-items/${itemId}`);
