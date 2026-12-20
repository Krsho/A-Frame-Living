/*
 * api.js – the only place that sends HTTP requests (AJAX with fetch) to the backend.
 * All other service files (houses.js, inquiries.js, …) call apiRequest().
 *
 * It does the same work for every request:
 *   1. builds the URL from API_BASE_URL (js/config.js) and the path, e.g. "/houses";
 *   2. sends JSON and the login token:  Authorization: Bearer <token>;
 *   3. turns the JSON answer into a JavaScript object;
 *   4. on an error throws an ApiError with the status and the backend's message, and:
 *        401 (not logged in / session expired) -> forgets the login and opens the login page
 *        403 (role not allowed)                -> the view shows the message (e.g. "Only an administrator…")
 */

import { API_BASE_URL } from '../config.js';
import { getToken, clearSession } from './session.js';

/** An error answer from the API. `details` has one message per invalid field (for 400). */
export class ApiError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * Sends a request and returns the JSON answer.
 * @param {string} method  'GET', 'POST', 'PUT', 'PATCH' or 'DELETE'
 * @param {string} path    e.g. '/houses' or '/inquiries/3'
 * @param {object} [body]  sent as JSON
 */
export async function apiRequest(method, path, body = undefined) {
  const token = getToken();
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // fetch only fails like this when no answer arrives at all (server down, no network).
    throw new ApiError(0, 'The server cannot be reached right now. Please try again in a moment.');
  }

  // Every answer of our API is JSON (also errors), but be careful in case it is not.
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new ApiError(response.status, data?.error ?? `Request failed (HTTP ${response.status}).`, data?.details ?? {});
    // At the login itself 401 only means "wrong password"; everywhere else the login is missing or expired.
    if (response.status === 401 && path !== '/auth/login') handleExpiredLogin();
    throw error;
  }
  return data;
}

// Short forms, e.g. api.get('/houses'), api.patch('/inquiries/3', { status: 'answered' })
export const api = {
  get: (path) => apiRequest('GET', path),
  post: (path, body) => apiRequest('POST', path, body),
  put: (path, body) => apiRequest('PUT', path, body),
  patch: (path, body) => apiRequest('PATCH', path, body),
  delete: (path) => apiRequest('DELETE', path),
};

/**
 * The login is no longer valid (token expired, or the account was deleted):
 * forget it and send the user to the login page. After logging in again,
 * ?next= brings them back to the page they were on.
 */
function handleExpiredLogin() {
  // Remember the page first: clearing the session can already redirect a protected page.
  const current = location.hash.replace(/^#/, '') || '/';
  clearSession();
  if (!current.startsWith('/login')) {
    location.hash = `#/login?expired=1&next=${encodeURIComponent(current)}`;
  }
}
