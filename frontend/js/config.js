/*
 * Frontend settings – the ONE place where the address of the REST API is written.
 *
 * On your PC the backend runs with:  php -S localhost:8080 -t backend backend/index.php
 * On the web host the backend is in the folder "api" next to index.html (see
 * tools/build-deploy.php), e.g. https://example.com/api. The hostname in the address bar
 * tells which of the two it is, so nothing has to be changed before deploying.
 *
 * window.APP_CONFIG can override it without editing this file; the browser tests
 * use that to point the site at their own test backend.
 */

const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const defaultUrl = isLocal ? 'http://localhost:8080' : new URL('api', document.baseURI).href;

export const API_BASE_URL = window.APP_CONFIG?.apiBaseUrl ?? defaultUrl;
