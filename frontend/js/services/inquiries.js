/*
 * Inquiry service – the contact form, "My inquiries" and the admin's inquiry list.
 */

import { api } from './api.js';

/**
 * POST /inquiries – sends the contact form.
 * If the visitor is logged in, api.js sends the token and the backend links the inquiry to them.
 * @param {{ name, email, subject, message, model_id? }} inquiry
 */
export const submitInquiry = (inquiry) => api.post('/inquiries', inquiry);

/** GET /inquiries/mine – the logged-in user's own inquiries, newest first. */
export const fetchMyInquiries = () => api.get('/inquiries/mine');

// ---------- Admin ----------

export const fetchInquiries = () => api.get('/inquiries');
export const updateInquiry = (id, data) => api.patch(`/inquiries/${id}`, data);
export const deleteInquiry = (id) => api.delete(`/inquiries/${id}`);
