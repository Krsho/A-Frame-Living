/*
 * User service – the own profile (any logged-in user) and user management (admin).
 */

import { api } from './api.js';

/** GET /users/me – the logged-in user's profile. */
export const fetchMe = () => api.get('/users/me');

/** PATCH /users/me – changes the own profile (no role). */
export const updateMe = (data) => api.patch('/users/me', data);

// ---------- Admin ----------

export const fetchUsers = () => api.get('/users');
export const createUser = (data) => api.post('/users', data);
export const updateUser = (id, data) => api.patch(`/users/${id}`, data);
export const deleteUser = (id) => api.delete(`/users/${id}`);
