# Browser tests (end-to-end)

These tests open the real website in a headless browser and click through it the way a visitor would: navigating, filtering, opening the photo viewer, sending an inquiry, logging in, editing data in the admin dashboard, and so on. They also check the mobile layout.

The website runs against the real backend on a **test database** (`aframe_living_test`), so the tests check the whole path: click → AJAX request → backend → MySQL → page. The real database is never used.

No npm packages are needed. The tests talk to the browser through the Chrome DevTools Protocol, using what is built into Node.js.

## Requirements

- **Node.js 22 or newer** (for the built-in `WebSocket`)
- **PHP 8** (runs the test backend and serves the `frontend/` folder) with `pdo_mysql`, `composer install` done in `backend/`, a running **MySQL** server and `backend/config/config.php`
- **Microsoft Edge or Google Chrome**
- Internet access for the map checks (Leaflet and the map pictures come from the internet). Without it, the map checks only test the friendly "could not be loaded" note.

## Running

From the project root:

```
node tests/e2e/run-all.mjs            # all suites
node tests/e2e/run-all.mjs phase-c    # only suites whose file name contains "phase-c"
```

The runner:
1. rebuilds the test database with `reset-test-db.php` (and gives the sample locations test coordinates for the map);
2. starts a fake OpenStreetMap Nominatim on port 8125 (`tests/api/fake-nominatim.php`);
3. starts the backend on port 8124 with `tests/api/test-bootstrap.php` (test database, fake Nominatim, logs in `tests/e2e/logs/`);
4. starts a local web server for `frontend/` on port 8123, and a headless browser on debugging port 9333;
5. runs each `*.test.mjs` file in a fresh browser tab. `cdp.mjs` points the site at the test backend (`window.APP_CONFIG`), starts every suite logged out and answers `confirm()` boxes with OK;
6. prints a summary and stops everything.

It exits with code 1 if any check fails.

Optional environment variables:

| Variable | Purpose |
|---|---|
| `BROWSER_PATH` | Full path to Edge/Chrome, if it is not found automatically |
| `SCREENSHOTS` | A folder to save screenshots into (desktop and mobile), useful for checking the layout by eye |
| `PORT_SHIFT` + `TEST_DB_NAME` | Run several suites at the same time in different terminals, e.g. `PORT_SHIFT=10` with `TEST_DB_NAME=aframe_living_test_2`. Each run needs its own values. |

PowerShell example: `$env:SCREENSHOTS = "C:\temp\shots"; node tests/e2e/run-all.mjs`

## Suites

| File | What it covers |
|---|---|
| `phase-a.test.mjs` | Home page, SPA navigation without reloads, Back button, "page not found", mobile menu |
| `home-images.test.mjs` | Home page photos load on desktop and mobile |
| `phase-b.test.mjs` | Model catalogue, bedroom/feature filters, comparison table, the four detail pages, package cards |
| `gallery.test.mjs` | Detail-page galleries and the full-screen photo viewer (buttons, arrow keys, Escape) |
| `phase-c.test.mjs` | Locations (filter, cards, map links), How to buy (steps, package table from the API), FAQ (from the API, mouse and keyboard), Contact form (validation, real sending saved in the database, "server unreachable" state), navigation across all pages, mobile layout |
| `phase-d.test.mjs` | Accounts and roles: log in (wrong password, redirect back), register (server errors at the field), My account (edit, own inquiries), customer vs admin (`403` page), forged token (`401` → login), admin dashboard (add/edit/delete through the dialog, prices, inquiry status, package items, coordinate look-up, company details), the interactive map (pins, filter, popup), mobile layout |

## Files

- `run-all.mjs`: starts everything and runs the suites
- `cdp.mjs`: small helper for controlling the browser, plus the `check()` / `summary()` functions
- `*.test.mjs`: the test suites; each prints `PASS`/`FAIL` lines and `X/Y checks passed`

## Writing a new check

```js
import { connect, makeChecker, BASE } from './cdp.mjs';
const b = await connect();
const { check, summary } = makeChecker();

await b.goto(BASE + '#/faq');
check('faq page has a heading', (await b.evaluate(`document.querySelector('h1').textContent`)) === 'Frequently asked questions');

await b.close();
process.exit(summary() ? 1 : 0);
```
