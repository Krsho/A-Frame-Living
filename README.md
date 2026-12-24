# A-Frame Living

> **Status:** Milestone 5 – every form is validated in the browser and again on the server, and the application is online at **https://aframeliving.alwaysdata.net/** (see [Deployed Application](#deployed-application)). The frontend is fully connected to the REST API. Every page loads its data with AJAX requests (`fetch`), users register and log in with a JWT, the backend checks the token and the role in reusable middleware, every request is logged, admins manage all data in the dashboard, and the Locations page shows an interactive map built from the external API (OpenStreetMap Nominatim).

## About

A-Frame Living is a university web programming project: a website that presents and sells four A-frame house models – **Atlantic, Norway, Scandinavia and Continental** – built across Bosnia and Herzegovina.

Visitors can explore and compare the models, view photo galleries, see on a map where houses have been built, learn how the buying process works, read the FAQ and send an inquiry. Customers follow their inquiries and edit their profile; the admin manages models, prices, photos, locations, projects, inquiries, users and the site content.

Model sizes, rooms, features, prices, footprints and completed locations were provided by the project owner. Some other content (company contact details, parts of the texts, a few dimensions) was written for the assignment and is marked with a comment in the code.

## Technology Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Frontend | HTML, CSS, vanilla JavaScript (ES modules), AJAX with `fetch` |
| Backend  | PHP 8.4 with the FlightPHP framework (layers: middleware → routes → services → DAOs) |
| Database | MySQL (MariaDB), accessed through PHP PDO |
| API      | REST (JSON), documented with OpenAPI / Swagger |
| Login    | JSON Web Tokens (HS256), signed and checked in `backend/utils/Jwt.php` |
| External API | OpenStreetMap Nominatim (geocoding); map drawn with Leaflet and OpenStreetMap tiles |

No frontend frameworks, no build tools and no npm packages. The backend uses two Composer packages: `flightphp/core` and `zircote/swagger-php` (generates the OpenAPI document). Leaflet (map library) is loaded from a CDN only on the Locations page.

## Architecture

- **Single-page application.** `frontend/index.html` loads once. A small hash router (`js/router.js`) watches the part of the URL after `#` (for example `#/houses/norway`). It loads the matching HTML fragment from `frontend/views/`, puts it into `<main>`, and runs that page's JavaScript, which loads its data from the API. The page never fully reloads.
- **Frontend MVC.** Views (`js/views/`) never call `fetch` themselves. They call service functions in `js/services/`, and only `js/services/api.js` sends HTTP requests. It adds the JWT to every request, turns errors into messages, and sends the user to the login page on `401`. The API address is written once, in `js/config.js`. (`js/router.js` also uses `fetch`, but only to load the HTML templates in `views/`, never data.)
- **No hard-coded data.** Models, prices, photos, packages and what they include, projects and locations, FAQ and the company contact details all come from the database through the API.
- **Reusable components.** `js/components.js` builds shared pieces (house cards, price blocks, package cards, images with fallbacks). `js/validation.js` handles form validation (and shows the server's field errors), `js/lightbox.js` is the photo viewer, and `js/map.js` the map.
- **Backend layers.** Every request goes through `backend/index.php` and flows in one direction:
  `HTTP request → middleware → route → service → DAO → MySQL`, and back as JSON.
  - **Middleware** (`backend/middleware/`):
    - `AuthMiddleware` checks the JWT (`401`);
    - `RoleMiddleware` checks the role (`403`);
    - `RequestLoggerMiddleware` writes every request to `info.log`;
    - `ErrorHandlerMiddleware` turns every error into JSON;
    - `CorsMiddleware` lets the frontend (another port) call the API.
  - **Routes** (`backend/routes/`) say who may use each endpoint (`self::PUBLIC`, `OPTIONAL`, `USER` or `ADMIN`), read the request, call one service method and send JSON. They contain no SQL and no business rules.
  - **Services** (`backend/services/`) validate the data (`Validator.php`) and apply the business rules, e.g. a unique e-mail, or "a model with projects cannot be deleted". They are the only layer that calls DAOs.
  - **DAOs** (`backend/dao/`) are the only place where SQL runs, always with prepared statements.

## Form Validation

Every form is checked twice:

1. **In the browser** (`frontend/js/validation.js`), so the user sees a message under the field at once and nothing is sent. Each form has a list of rules per field.
2. **On the server** (`backend/services/Validator.php` and the services), because anyone can send a request without our pages. Wrong data gets `400` with one message per field (`409` for duplicates), and the frontend shows those messages under the same fields.

| Kind of check | Examples |
|---|---|
| Required fields | name, e-mail, model, message, accepting the terms |
| E-mail and phone format | register, My account, contact form, users, company |
| Length | password 8–72 characters, message 10–2000, question 5–255 |
| Numbers and ranges | bedrooms 0–20 (whole number), measurements 0.5–9999.99 m, position 0–1000, price not negative |
| Format | slug (`norway-plus`), package code, photo path, link address (`#/…` or `https://…`) |
| Password | at least one letter and one number, repeated correctly |
| Connected fields | a link needs a text **and** an address; a new password must be repeated |
| Dates | "Completed on" cannot be in the future |
| Only the server knows | e-mail or slug already used, last admin account |

## Pages and Features

| Route | Page | Who | Features |
|---|---|---|---|
| `#/` | Home | everyone | Hero, key numbers, the models, company story, buying preview |
| `#/houses` | Models | everyone | Model cards, bedroom and feature filters, comparison table, package explanation |
| `#/houses/<model>` | Model detail | everyone | Photo, specs, prices per package, completed locations, gallery with a full-screen viewer, inquiry button |
| `#/locations` | Locations | everyone | **Interactive map** with a pin per place (external API), projects as cards, filter by model (filters the pins too) |
| `#/how-to-buy` | How to buy | everyone | Seven-step timeline, ROH BAU vs Turnkey, "who does what" table |
| `#/faq` | FAQ | everyone | Questions grouped by category, expandable (mouse and keyboard) |
| `#/contact` | Contact | everyone | Contact details; inquiry form (name and e-mail filled in for logged-in users) |
| `#/login` | Log in | everyone | Real login (JWT); returns to the page the user wanted |
| `#/register` | Register | everyone | Creates a customer account and logs in |
| `#/profile` | My account | logged in | Own details (editable, incl. password) and own inquiries with their status |
| `#/admin` | Admin dashboard | admins | Add, edit and delete every entity; inquiry status; photos; package items; coordinate look-up |
| – | No access | – | Shown when a customer opens an admin page (`403`) |
| anything else | Not found | – | Friendly 404 page |

The header changes with the login: "Log in" for guests, "My account" and "Log out" for customers, plus "Admin" for admins. All pages are responsive (phone, tablet, desktop), with a mobile menu, visible keyboard focus and labelled form fields.

## Project Structure

```
A-Frame-Living/
├── frontend/
│   ├── index.html          # The single page: header, <main>, footer
│   ├── css/
│   │   ├── base.css        # Colours, fonts, spacing (design tokens), reset
│   │   ├── components.css  # Buttons, cards, forms, tables, notices…
│   │   └── views.css       # Styles for individual pages
│   ├── js/
│   │   ├── config.js       # The address of the REST API (one place)
│   │   ├── app.js          # Entry point: routes, access rules, header, footer
│   │   ├── router.js       # Hash router (no page reloads), login/role check before protected pages
│   │   ├── components.js   # Reusable HTML building blocks
│   │   ├── validation.js   # Form validation rules and helpers
│   │   ├── lightbox.js     # Full-screen photo viewer
│   │   ├── map.js          # The map on the Locations page (Leaflet)
│   │   ├── services/       # api.js (the only place with fetch), session.js (login), one file per entity
│   │   └── views/          # One script per page
│   ├── views/              # One HTML fragment per page
│   └── assets/images/      # Photos (see assets/images/README.md)
├── backend/
│   ├── index.php                # Entry point of the API: loads classes, registers services, middleware and routes
│   ├── .htaccess                # Apache: sends every request to index.php, passes the Authorization header
│   ├── composer.json / .lock    # Composer packages (FlightPHP, swagger-php)
│   ├── vendor/                  # Installed packages (git-ignored, created by composer install)
│   ├── config/
│   │   ├── config.example.php   # Settings template (committed)
│   │   ├── config.php           # Your real settings incl. the JWT secret (git-ignored)
│   │   ├── config.production.php # Settings of the deployed site (git-ignored)
│   │   ├── AppConfig.php        # Reads config.php
│   │   └── Database.php         # Creates the PDO connection
│   ├── middleware/              # Auth (JWT), Role, RequestLogger, ErrorHandler, Cors
│   ├── routes/                  # One route class per entity: URLs + access level → service calls + OpenAPI docs
│   ├── services/                # Business logic and validation (AuthService, GeocodingService = external API, …)
│   ├── dao/                     # BaseDao + one DAO per table (the only place SQL runs)
│   ├── exceptions/              # Errors with an HTTP status code (400, 401, 403, 404, 409, 503)
│   ├── utils/                   # Logger and Jwt
│   ├── docs/                    # Swagger page (index.html) and shared OpenAPI definitions
│   ├── database/
│   │   └── aframe_living.sql    # Database schema + sample data
│   └── logs/                    # info.log and error.log (git-ignored)
├── tools/
│   └── build-deploy.php    # Prepares the files for the web host
├── tests/
│   ├── e2e/                # Browser tests against the real backend (see tests/e2e/README.md)
│   ├── dao/                # Database/DAO tests (PHP)
│   └── api/                # REST API tests (PHP, real HTTP requests)
├── docs/
│   ├── database-plan.md    # Entities, relationships, ERD, roles
│   └── AI_LOG.md           # Record of AI assistance used in the project
├── AGENTS.md               # Instructions for AI coding assistants
└── README.md
```

## Running the Application Locally

You need **PHP 8.4.1 or newer** (the Composer packages require it; the PHP inside XAMPP is often older, check with `php -v`), the database (see [Database Setup](#database-setup)), the backend and the frontend. Run each server in its own terminal, from the project root.

1. **Install the Composer packages** once (and again whenever `composer.json` changes). You need [Composer](https://getcomposer.org/), and PHP's `openssl`, `curl` and `zip` extensions must be enabled in `php.ini`:
   ```
   cd backend
   composer install
   ```
2. **Start the backend (REST API):**
   ```
   php -S localhost:8080 -t backend backend/index.php
   ```
   - The API runs at http://localhost:8080, e.g. http://localhost:8080/houses.
   - The Swagger documentation is at http://localhost:8080/docs/.
3. **Start the frontend:**
   ```
   php -S localhost:8000 -t frontend
   ```
   Then open **http://localhost:8000/**. VS Code's *Live Server* extension works too, but the frontend must run on `http://localhost:8000` or `http://127.0.0.1:8000`, or that address must be added to `cors.allowed_origins` in `config.php`.

Opening `index.html` directly from the file system does not work: browsers block loading the view files and JavaScript modules that way.

The frontend finds the API through `frontend/js/config.js`: `http://localhost:8080` on your PC, and the folder `api` next to `index.html` on a web host.

## Running the Tests

All three test suites use a separate test database, `aframe_living_test`, built from the `.sql` file. Your `aframe_living` database is never changed. They need PHP 8.4 with `pdo_mysql` and `curl`, a running MySQL server, `backend/config/config.php` and `composer install` in `backend/`.

**Browser tests (6 suites).** They also need Node.js 22+ and Microsoft Edge or Google Chrome:

```
node tests/e2e/run-all.mjs
```

The runner prepares the test database, starts the backend on it (port 8124), a fake Nominatim and a web server for the frontend. It then clicks through the site in a headless browser: logging in, profile, admin add/edit/delete, the map, mobile layouts and more. See [tests/e2e/README.md](tests/e2e/README.md).

**REST API:**

```
php tests/api/run-api-tests.php
```

The script starts the backend on ports 8091–8094 and sends real HTTP requests to every endpoint. It checks:
- status codes, JSON and the business rules;
- login, tokens (wrong, changed, expired, signed with another secret) and roles (`401`/`403`);
- CORS;
- the info and error log entries.

The external API is replaced by a fake Nominatim (`tests/api/fake-nominatim.php`). A second backend runs with Nominatim "down", to check that the application keeps working.

**Database and DAO layer:**

```
php tests/dao/run-dao-tests.php
```

It tests create, read, update and delete for every DAO, plus the foreign-key rules.

## Editing Content

All content is in the database. Log in as the admin and open the **Admin dashboard** (`#/admin`):

| What | Dashboard section |
|---|---|
| Models, prices per package, rooms and features, visible or hidden | House models → Edit |
| Photos of a model | House models → Photos (the file must be in `frontend/assets/images/`) |
| Packages and what they include ("who does what") | Packages → Edit / Includes |
| Rooms and features | Rooms and features |
| Places and their map coordinates | Locations (coordinates are looked up automatically) |
| Completed projects | Completed projects |
| Inquiries and their status | Inquiries → Open |
| User accounts and roles | Users |
| FAQ | FAQ |
| Company contact details | Company contact details |

The seven buying steps and the page texts (e.g. the home page story) are part of the HTML views.

## Entities and Relationships

The schema with columns, keys and the ERD is documented in **[docs/database-plan.md](docs/database-plan.md)**. The database itself is created by [backend/database/aframe_living.sql](backend/database/aframe_living.sql).

| Entity (table) | Relationships |
|---|---|
| `users` | sends many `inquiries` |
| `house_models` | has many `model_images`, many `projects`, many `inquiries`; priced in many `packages` (via `model_prices`); has many `features` (via `model_features`) |
| `packages` | ROH BAU and Turnkey; linked to every model through `model_prices`; has many `package_items` |
| `package_items` | what a package does or does not include, e.g. "Kitchen" (added in Milestone 4) |
| `features` | rooms and features such as "Kitchen" or "Fireplace"; linked to models through `model_features` |
| `locations` | hosts many `projects`; stores map coordinates from the external API |
| `projects` | a completed build: one model at one location |
| `inquiries` | contact-form messages; optionally linked to a user and a model |
| `faqs` | questions and answers for the FAQ page (Milestone 3; no relationships) |
| `company_info` | the company contact details, exactly one row (Milestone 4; no relationships) |

## Roles and Test Accounts

| Role | Can do |
|---|---|
| Guest (not logged in) | Browse models, locations, FAQ and contact details; send an inquiry; register |
| Customer | Everything a guest can, plus edit own profile and see own inquiries and their status |
| Admin | Everything, plus manage models, prices, photos, packages, features, locations, projects, inquiries, users, FAQ and company details |

The rules are enforced by the backend on every request (`401` without login, `403` with the wrong role). The frontend also hides the admin pages and buttons from customers.

Test accounts (included in the sample data):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@aframe-living.example` | `Admin123!` |
| Customer | `ana.kovac@example.com` | `Customer123!` |

The other sample customers (`emir.hadzic@example.com`, `lena.maric@example.com`) use the same password.

## Authentication (JWT)

1. **Log in:** `POST /auth/login` with e-mail and password. The backend checks the password with `password_verify()` and returns a token, signed with the secret in `config.php` (`jwt.secret`), valid for 1 hour. `POST /auth/register` creates a customer account and returns a token straight away.
2. **Store:** the frontend keeps the token in `localStorage` (`js/services/session.js`).
3. **Send:** every request sends the header `Authorization: Bearer <token>` (`js/services/api.js`).
4. **Check:** `AuthMiddleware` checks the signature and the expiry time and loads the user, then `RoleMiddleware` checks the role.
5. **Logging out:** the frontend forgets the token.

When a token is rejected (`401`), the frontend forgets it and opens the login page with "Your session has expired". After logging in again, the user comes back to the page they were on.

## Logging

Logs are written to `backend/logs/` (git-ignored):

| File | What is written |
|---|---|
| `info.log` | every request (time, method, route, status, user and role, duration), successful logins and registrations, calls to the external API |
| `error.log` | unhandled exceptions and database errors (`500`), failed logins, rejected requests (`401`/`403`), external API failures |

Example lines:
```
[2026-12-13 21:19:39] INFO GET /users 200 user=1 role=admin 13ms
[2026-12-13 21:19:39] INFO Login user=2 role=customer
[2026-12-13 21:19:39] ERROR GET /users user=2 403 rejected: Only an administrator can do this.
[2026-12-13 21:19:38] ERROR Failed login email=ana.kovac@example.com
```
Clients never see stack traces, SQL or file paths: unexpected errors return `{"error": "Something went wrong on the server. Please try again later."}`.

## External API

**OpenStreetMap Nominatim** (geocoding) turns a place name such as "Kupres, Bosnia and Herzegovina" into map coordinates.

- **Feature:** the **map on the Locations page** has a pin for every place where a house was built. Clicking a pin shows the place and a link to its model, and the model filter also filters the pins.
- **How it works:**
  1. When an admin adds a location or changes its city, the backend looks up its coordinates (`GeocodingService.php`) and stores them.
  2. `GET /projects` returns every project with those coordinates.
  3. `frontend/js/map.js` draws the map with Leaflet and OpenStreetMap tiles.

  Nominatim is never called from the browser.
- **Endpoints** (Swagger, section *External API*, admin only):
  - `GET /geocode?city=&country=`: look up a place; nothing is saved.
  - `POST /locations/{id}/geocode`: look up and save one location (dashboard: "Look up").
  - `POST /locations/geocode-missing`: the same for every location without coordinates (dashboard: "Look up … missing coordinates").
- **No API key** is needed. The settings (URL, User-Agent, timeout, optional contact e-mail) are in `config.php` under `nominatim`.
- **When Nominatim fails** (timeout, no connection, HTTP error, invalid answer):
  - the failure is written to `error.log`;
  - the client gets `503` with a friendly message;
  - a location that is being saved is still saved, without coordinates;
  - the map simply leaves it out.
- Nominatim's usage policy is respected: the requests identify the app in the User-Agent and are sent at most once per second.

**After importing the database:** the sample locations have no coordinates yet. Log in as admin, open the dashboard's *Locations* section and click **"Look up 14 missing coordinates"** once. It takes about 14 seconds, because of the one-request-per-second limit.

## Database Setup

You need MySQL or MariaDB (for example from **XAMPP**: start *MySQL* in the XAMPP Control Panel) and PHP 8.4 with the `pdo_mysql` extension.

1. **Import the database.** This creates the database `aframe_living` with all tables and sample data. Importing again resets it, so after updating the project (new tables in Milestone 4), import it again:
   - **phpMyAdmin:** open http://localhost/phpmyadmin, choose *Import*, select `backend/database/aframe_living.sql`, then *Go*.
   - **Command line:**
     ```
     mysql -u root < backend/database/aframe_living.sql
     ```
     In **PowerShell** (e.g. the VS Code terminal), `<` does not work; with XAMPP use:
     ```
     cmd /c "C:\xampp\mysql\bin\mysql.exe -u root < backend\database\aframe_living.sql"
     ```
2. **Create the configuration file.** Copy `backend/config/config.example.php` to `backend/config/config.php`. Then:
   - fill in your database user and password (XAMPP's default is user `root` with an empty password, which the template already uses);
   - replace `jwt.secret` with a long random value, e.g. the output of `php -r "echo bin2hex(random_bytes(32));"`. The backend refuses to log anyone in with the placeholder.

   `config.php` is git-ignored, so your credentials and the secret stay on your computer.
3. **Check it works:** `php tests/dao/run-dao-tests.php` should end with all checks passed.

## API Documentation

With the backend running locally: **http://localhost:8080/docs/** (Swagger UI). The raw OpenAPI document is at http://localhost:8080/openapi.json.

Deployed Swagger page: **https://aframeliving.alwaysdata.net/api/docs/**

The document is generated from the `#[OA\...]` attributes next to each route in `backend/routes/`, so it always matches the code. The lock icons and the `401`/`403` answers are added automatically from each route's access level.

**To try protected endpoints in Swagger:**
1. Call `POST /auth/login` (e.g. as the admin).
2. Copy the `token` from the answer.
3. Click **Authorize** and paste it.

Main endpoints (all JSON). "Admin" = needs an admin token, "User" = any logged-in user:

| Resource | Endpoints |
|---|---|
| Authentication | `POST /auth/register`, `POST /auth/login` |
| Own profile (User) | `GET/PUT/PATCH /users/me`, `GET /inquiries/mine` |
| House models | `GET /houses`, `GET /houses/{id or slug}`; Admin: `POST /houses`, `PUT/PATCH/DELETE /houses/{id}` |
| Prices, model features, photos | `GET` public; Admin: `PUT/DELETE /houses/{id}/prices/{packageId}`, `POST /houses/{id}/features`, `DELETE /houses/{id}/features/{featureId}`, `POST /houses/{id}/images`, `PUT/PATCH/DELETE /images/{id}` |
| Packages and their items | `GET /packages` (with items), `GET /packages/{id}/items`; Admin: CRUD on `/packages` and `/package-items/{id}`, `POST /packages/{id}/items` |
| Features, locations, projects, FAQ | `GET` public; Admin: `POST`, `PUT/PATCH/DELETE /<resource>/{id}` |
| Inquiries | `POST /inquiries` (everyone; linked to the user if logged in); Admin: `GET`, `PUT/PATCH/DELETE` |
| Users | Admin: `GET/POST /users`, `GET/PUT/PATCH/DELETE /users/{id}`, `GET /users/{id}/inquiries` |
| Company details | `GET /company`; Admin: `PUT/PATCH /company` |
| External API | Admin: `GET /geocode`, `POST /locations/{id}/geocode`, `POST /locations/geocode-missing` |

Status codes:
- `200` OK, `201` created;
- `400` invalid data (with one message per field);
- `401` not logged in / invalid or expired token;
- `403` role not allowed;
- `404` not found;
- `409` conflict (duplicate value or row still in use);
- `503` external API unavailable;
- `500` unexpected error.

## Deployed Application

- Application: **https://aframeliving.alwaysdata.net/**
- Swagger: **https://aframeliving.alwaysdata.net/api/docs/**
- Host: alwaysdata (free plan) with PHP 8.4 and MariaDB
- Test accounts: see [Roles and Test Accounts](#roles-and-test-accounts)

### Deploying

The host needs PHP 8.4.1+ with `pdo_mysql` and `curl`, MySQL/MariaDB, Apache with `.htaccess` (`mod_rewrite`), and must allow `PUT`, `PATCH` and `DELETE` requests (some free hosts block them).

On the host, the frontend is in the web folder and the backend in its subfolder `api`. Both have the same address, so no CORS settings are needed.

1. **Database:** create an empty database and a database user in the control panel of the host.
2. **Settings:** run `php tools/build-deploy.php`. The first run creates `backend/config/config.production.php` (git-ignored) with a new random JWT secret. Fill in the database host, name, user and password there.
3. **Package:** run `php tools/build-deploy.php` again. It creates `deploy/www/` and `deploy/database.sql`.
4. **Import** `deploy/database.sql` into the empty database (phpMyAdmin → select the database → *Import*). **Importing again deletes everything saved on the site.**
5. **Upload** the contents of `deploy/www/` to the web folder of the host (e.g. with FileZilla over SFTP). Choose PHP 8.4 in the control panel and switch on "force HTTPS".
6. **Map:** log in as admin on the deployed site and click "Look up 14 missing coordinates" under *Locations*. This also shows that the external API works there.

To update the site later, repeat steps 3 and 5.

## Milestones

- [x] **Milestone 1** – setup, static frontend, ERD
- [x] **Milestone 2** – database (10 tables, sample data) and DAO layer with tests
- [x] **Milestone 3** – services, routes, OpenAPI, external API
  - [x] A service with validation and business rules for every entity
  - [x] FlightPHP routes for all CRUD operations, OpenAPI documentation with Swagger
  - [x] External API: Nominatim service + endpoints, with timeout, error log and friendly `503`
  - [x] `faqs` table; API tests
- [x] **Milestone 4** – authentication, authorization, middleware, logging, connected frontend
  - [x] Register and log in; passwords hashed; JWT issued at login and checked by `AuthMiddleware`
  - [x] Role-based access with reusable `RoleMiddleware` (admin vs customer, `401`/`403`)
  - [x] Request-logging and error-handling middleware; info and error logs
  - [x] Frontend fully connected: every page loads from the API, every entity is manageable in the admin dashboard, no hard-coded data left
  - [x] JWT sent with every request; `401` → login page, `403` → "No access" page/message; role-based header and pages
  - [x] Interactive map on the Locations page (external API feature)
  - [x] New tables `package_items` and `company_info`; tests updated (browser, API, DAO)
- [x] **Milestone 5** – frontend MVC, validations, deployment
  - [x] Only the service files communicate with the backend
  - [x] Every form validated in the browser and on the server with the same rules
  - [x] Deployment package (`tools/build-deploy.php`), tested on Apache
  - [x] Application, database and external API running on the web host; live link above

## Authors

Faris Kršo – Web Programming, IBU, 2026
