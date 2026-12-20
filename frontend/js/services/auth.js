/*
 * Auth service – log in, register and log out.
 * The backend checks the password and returns a JWT; session.js stores it.
 */

import { api } from './api.js';
import { saveSession, clearSession } from './session.js';

/** POST /auth/login – returns the logged-in user. Throws ApiError 401 for a wrong password. */
export async function login(email, password) {
  const result = await api.post('/auth/login', { email, password });
  saveSession(result);
  return result.user;
}

/**
 * POST /auth/register – creates a customer account and logs in straight away.
 * @param {{ first_name, last_name, email, password, phone? }} data
 */
export async function register(data) {
  const result = await api.post('/auth/register', data);
  saveSession(result);
  return result.user;
}

/** Logging out only forgets the token in the browser; the server keeps no session. */
export function logout() {
  clearSession();
}
