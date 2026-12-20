/*
 * Session – remembers who is logged in, in the browser's localStorage.
 *
 * After login the backend returns a JWT (token) and the user. Both are saved here:
 *   localStorage "aframe.session" = { token: "eyJ...", user: { id, first_name, role, ... } }
 * localStorage keeps them when the page is reloaded or the browser is restarted.
 *
 * The token itself proves the login: api.js sends it with every request.
 * Logging out just deletes it here (the server keeps no session).
 *
 * Other parts of the page can react to log in / log out with onSessionChange(),
 * e.g. the header shows "Log in" or "My account".
 */

const STORAGE_KEY = 'aframe.session';
const listeners = new Set();

/** The saved session { token, user }, or null. An expired token counts as logged out. */
export function getSession() {
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    session = null; // e.g. storage blocked or broken data
  }
  if (!session?.token || isExpired(session.token)) return null;
  return session;
}

export function getToken() {
  return getSession()?.token ?? null;
}

/** The logged-in user ({ id, first_name, last_name, email, phone, role }), or null. */
export function getUser() {
  return getSession()?.user ?? null;
}

export function isLoggedIn() {
  return getSession() !== null;
}

export function isAdmin() {
  return getUser()?.role === 'admin';
}

/** Saves the answer of POST /auth/login or /auth/register. */
export function saveSession({ token, user }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
  } catch {
    // Storage blocked by the browser settings: the login cannot be remembered, so the user stays logged out.
  }
  notify();
}

/** Updates the saved user after the profile was changed (the token stays the same). */
export function updateSessionUser(user) {
  const session = getSession();
  if (session) saveSession({ token: session.token, user });
}

export function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing to remove
  }
  notify();
}

/** Calls listener(user or null) whenever someone logs in or out. */
export function onSessionChange(listener) {
  listeners.add(listener);
}

function notify() {
  const user = getUser();
  listeners.forEach((listener) => listener(user));
}

/**
 * Reads the "exp" (expiry time) from the token's payload. The payload is the middle
 * part of the JWT and is only Base64URL-encoded, not encrypted, so the browser can read it.
 * (The browser cannot check the signature – that is the server's job.)
 */
function isExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}
