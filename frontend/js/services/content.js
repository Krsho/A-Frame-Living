/*
 * Content service – FAQ, features and the company contact details.
 */

import { api } from './api.js';

// ---------- FAQ ----------

/** GET /faqs – all questions in the order of the FAQ page. */
export const fetchFaqs = () => api.get('/faqs');
export const createFaq = (data) => api.post('/faqs', data);
export const updateFaq = (id, data) => api.patch(`/faqs/${id}`, data);
export const deleteFaq = (id) => api.delete(`/faqs/${id}`);

// ---------- Features (rooms and extras such as "Fireplace") ----------

export const fetchFeatures = () => api.get('/features');
export const createFeature = (data) => api.post('/features', data);
export const updateFeature = (id, data) => api.patch(`/features/${id}`, data);
export const deleteFeature = (id) => api.delete(`/features/${id}`);

// ---------- Company contact details ----------

/** GET /company – { name, email, phone, city, country, hours_weekdays, hours_saturday } */
export const fetchCompany = () => api.get('/company');
export const updateCompany = (data) => api.patch('/company', data);
