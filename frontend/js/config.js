/*
 * Frontend settings – the ONE place where the address of the REST API is written.
 *
 * Locally the backend runs with:  php -S localhost:8080 -t backend backend/index.php
 * When the site is deployed (Milestone 5), only this line has to change.
 *
 * window.APP_CONFIG can override it without editing this file; the browser tests
 * use that to point the site at their own test backend.
 */

export const API_BASE_URL = window.APP_CONFIG?.apiBaseUrl ?? 'http://localhost:8080';
