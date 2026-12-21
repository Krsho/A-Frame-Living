# Database Design

> **Status:** Implemented in Milestone 2. Planned in Milestone 1; the tables below now exist in [`backend/database/aframe_living.sql`](../backend/database/aframe_living.sql) (schema + sample data). They are accessed only through the DAO classes in `backend/dao/`. Milestone 3 added the `faqs` table and the REST API on top (services and routes); Milestone 4 added `package_items`, `company_info`, login and the connected frontend.

The A-Frame Living database (MySQL, accessed from PHP through PDO) stores:
- the house models and their prices, photos and features;
- the completed projects and their locations;
- customer inquiries;
- user accounts for the two roles;
- the FAQ, what each package includes and the company contact details.

## Entities at a Glance

| # | Table | What it stores |
|---|---|---|
| 1 | `users` | Accounts for customers and administrators |
| 2 | `house_models` | The four A-frame models (Atlantic, Norway, Scandinavia, Continental) |
| 3 | `packages` | The two packages every model is sold in: ROH BAU and Turnkey |
| 4 | `model_prices` | The price of each model in each package (links models and packages) |
| 5 | `features` | Rooms and features, e.g. "Kitchen", "Laminated timber", "Fireplace" |
| 6 | `model_features` | Which model has which feature (links models and features) |
| 7 | `model_images` | Photos of each model, in display order |
| 8 | `locations` | Places where houses have been built, with map coordinates |
| 9 | `projects` | Completed builds: which model was built at which location |
| 10 | `inquiries` | Messages sent through the contact form |
| 11 | `faqs` | Questions and answers for the FAQ page (added in Milestone 3) |
| 12 | `package_items` | What a package does or does not include, e.g. "Kitchen" (added in Milestone 4) |
| 13 | `company_info` | The company contact details – exactly one row (added in Milestone 4) |

The **main entities** with their own CRUD screens are `users`, `house_models`, `packages`, `features`, `locations`, `projects`, `inquiries`, `faqs` and `company_info`. `model_prices`, `model_features` and `model_images` belong to a house model, and `package_items` to a package; they are managed from the screen of their parent.

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ INQUIRIES : "sends"
    HOUSE_MODELS ||--o{ INQUIRIES : "is asked about"
    HOUSE_MODELS ||--o{ MODEL_PRICES : "has price in"
    PACKAGES ||--o{ MODEL_PRICES : "applies to"
    HOUSE_MODELS ||--o{ MODEL_FEATURES : "has"
    FEATURES ||--o{ MODEL_FEATURES : "belongs to"
    HOUSE_MODELS ||--o{ MODEL_IMAGES : "is shown in"
    PACKAGES ||--o{ PACKAGE_ITEMS : "includes"
    HOUSE_MODELS ||--o{ PROJECTS : "is built as"
    LOCATIONS ||--o{ PROJECTS : "hosts"

    USERS {
        int id PK
        varchar first_name
        varchar last_name
        varchar email UK
        varchar password_hash
        varchar phone "nullable"
        enum role "customer | admin"
        datetime created_at
        datetime updated_at
    }

    HOUSE_MODELS {
        int id PK
        varchar slug UK "e.g. norway"
        varchar name
        text summary
        decimal area_m2
        tinyint bedrooms
        tinyint bathrooms
        decimal footprint_width_m
        decimal footprint_length_m
        decimal side_room_width_m "nullable"
        decimal side_room_length_m "nullable"
        decimal height_m
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    PACKAGES {
        int id PK
        varchar code UK "roh_bau | turnkey"
        varchar name
        text description
    }

    MODEL_PRICES {
        int model_id PK, FK
        int package_id PK, FK
        decimal price_eur
    }

    FEATURES {
        int id PK
        varchar name UK
        enum category "room | construction | equipment"
    }

    MODEL_FEATURES {
        int model_id PK, FK
        int feature_id PK, FK
    }

    MODEL_IMAGES {
        int id PK
        int model_id FK
        varchar file_path
        varchar alt_text
        int sort_order "0 = main photo"
    }

    LOCATIONS {
        int id PK
        varchar city
        varchar region
        varchar country
        decimal latitude "nullable, from Nominatim"
        decimal longitude "nullable, from Nominatim"
        datetime geocoded_at "nullable"
    }

    PROJECTS {
        int id PK
        int model_id FK
        int location_id FK
        varchar setting "e.g. Mountain"
        date completed_on "nullable"
    }

    INQUIRIES {
        int id PK
        int user_id FK "nullable: guests can send"
        int model_id FK "nullable"
        varchar name
        varchar email
        varchar subject
        text message
        enum status "new | in_progress | answered | closed"
        datetime created_at
        datetime updated_at
    }

    FAQS {
        int id PK
        enum category "models | packages | customization | locations | process"
        varchar question
        text answer "plain text"
        varchar link_label "nullable"
        varchar link_url "nullable, e.g. #/contact"
        int sort_order "order inside the category"
    }

    PACKAGE_ITEMS {
        int id PK
        int package_id FK
        varchar item "e.g. Kitchen; unique per package"
        boolean is_included "1 = done by us, 0 = left to the customer"
        int sort_order
    }

    COMPANY_INFO {
        int id PK "always 1 (CHECK)"
        varchar name
        varchar email
        varchar phone
        varchar city
        varchar country
        varchar hours_weekdays "nullable = closed"
        varchar hours_saturday "nullable = closed"
        datetime updated_at
    }
```

GitHub and VS Code's Markdown preview draw this as a diagram. `PK` = primary key, `FK` = foreign key, `UK` = unique. `faqs` and `company_info` have no relationships: they are standalone site content.

## Relationships

| Relationship | Type | Meaning |
|---|---|---|
| `users` → `inquiries` | one-to-many, optional | A logged-in customer can send many inquiries. Guests can also send inquiries, so `user_id` may be empty. If a user is deleted, their inquiries are kept (`ON DELETE SET NULL`). |
| `house_models` → `inquiries` | one-to-many, optional | An inquiry may be about one specific model (e.g. "Inquire about Norway"). |
| `house_models` ↔ `packages` via `model_prices` | many-to-many | Every model has a price in every package. The price is stored on the link (`price_eur`). |
| `house_models` ↔ `features` via `model_features` | many-to-many | A model has many features, and a feature (e.g. "Laminated timber") can belong to many models. |
| `house_models` → `model_images` | one-to-many | A model has many photos; `sort_order = 0` is the main photo. Deleting a model deletes its photos (`ON DELETE CASCADE`). |
| `house_models` → `projects` | one-to-many | A model has been built at many places (Norway: 11 projects). A model with projects cannot be deleted (`ON DELETE RESTRICT`); it can be set to `is_active = 0` instead. |
| `locations` → `projects` | one-to-many | A location can host several projects over time. |
| `packages` → `package_items` | one-to-many | A package lists what it includes. Deleting a package deletes its items (`ON DELETE CASCADE`); the same item cannot be listed twice in one package (unique `package_id + item`). |

## Implementation Notes (Milestone 2)

- **Database file:** `backend/database/aframe_living.sql` creates the database `aframe_living`, drops and recreates all tables, and inserts sample data. The sample data is the real models, prices, features, 43 photos and 14 projects from the website, plus example users and inquiries.
- **Connection:** `backend/config/Database.php` opens one PDO connection with the settings from the git-ignored `backend/config/config.php`. The connection:
  - turns SQL errors into exceptions;
  - uses real prepared statements;
  - switches MySQL to **strict mode**. XAMPP's default mode would otherwise silently store an invalid ENUM value such as an unknown inquiry status as an empty string.
- **DAO layer:** `backend/dao/BaseDao.php` provides `getAll`, `getById`, `add`, `update` (PUT and PATCH) and `delete` with prepared statements. Each table has its own DAO that extends it. The link tables `model_prices` and `model_features` have composite keys, so their DAOs use their own methods (`setPrice`/`deletePrice`, `attach`/`detach`).
- **Tests:** `php tests/dao/run-dao-tests.php` rebuilds a separate test database from the `.sql` file and checks every DAO and every foreign-key rule.
- **Not yet known:** completion dates of the projects (`projects.completed_on` is empty in the sample data) and map coordinates (filled in by the Nominatim integration in Milestone 3).

## Implementation Notes (Milestone 3)

- **New table `faqs`.** The FAQ texts from the Milestone 1 page are now sample data in the database (written for the assignment). Answers that listed prices, sizes or project counts now link to the page that shows them, so those numbers are stored only once.
- **New DAO methods for the services:**
  - `FaqDao` (`getAllOrdered`, `getByCategory`);
  - `FeatureDao::getByName`;
  - `ModelPriceDao::getForPackage`;
  - `ProjectDao::getForLocation`.
- **Business rules in the services** (`backend/services/`). They are checked before the DAO is called, so the client gets a clear message instead of a database error:
  - unique values (e-mail, slug, package code, feature name, city + country) → `409`;
  - referenced rows must exist (e.g. `projects.model_id`) → `400`;
  - a model or location that still has projects, or a package that still has prices, cannot be deleted → `409`;
  - the last admin cannot be deleted or made a customer → `409`;
  - a new inquiry always starts as `new`;
  - a project cannot be completed in the future;
  - photo paths must point into `assets/images/`;
  - FAQ links must start with `#/` or `http(s)://`.

## Keys and Constraints

- Every table has an `id INT UNSIGNED AUTO_INCREMENT` primary key, except the two link tables. Those use a composite primary key (`model_id, package_id` and `model_id, feature_id`), so the same pair can't be stored twice.
- Unique: `users.email`, `house_models.slug`, `packages.code`, `features.name`, and the pair `locations.city + locations.country`.
- Money is stored as `DECIMAL(10,2)` in euros, and sizes as `DECIMAL(6,2)` in m or m². Never `FLOAT`, so there are no rounding errors.
- Passwords are stored only as `password_hash()` hashes, never in plain text.
- Text columns use `utf8mb4`, so place names like *Bihać*, *Šipovo* and *Brčko* are stored correctly.
- Values allowed in `role` and `status` are limited with `ENUM`.

## Roles and Permissions

The application has two roles, plus visitors who are not logged in. Users log in with e-mail and password and receive a JWT; the backend checks it on every protected request.

| Entity | Guest (not logged in) | Customer | Admin |
|---|---|---|---|
| `users` | Register | Read and update own profile | Full CRUD, change roles |
| `house_models` (with prices, features, images) | Read active models | Read active models | Full CRUD |
| `packages` | Read | Read | Full CRUD |
| `features` | Read | Read | Full CRUD |
| `locations` | Read | Read | Full CRUD (+ trigger geocoding) |
| `projects` | Read | Read | Full CRUD |
| `inquiries` | Create | Create; read own | Read all, update status, delete |
| `faqs` | Read | Read | Full CRUD |
| `package_items` | Read | Read | Full CRUD |
| `company_info` | Read | Read | Change (no add/delete: one row) |

**How it is enforced (Milestone 4):** every route has an access level in its route class (`BaseRoutes::route()`), which adds the middleware:
- `AuthMiddleware` checks the JWT → `401`;
- `RoleMiddleware(['admin'])` checks the role → `403`.

A logged-in user's inquiry gets their `user_id` from the token, never from the request body. A hidden model (`is_active = 0`) is "not found" for everyone except the admin.

## External API: OpenStreetMap Nominatim

- **Feature:** an interactive map with a pin for every completed project, at the top of the **Locations** page (`frontend/js/map.js`, built in Milestone 4).
- **How:**
  1. When an admin adds or edits a location, the PHP backend asks Nominatim (`https://nominatim.openstreetmap.org/search`) for the coordinates of "city, country".
  2. The result is saved in `locations.latitude` / `longitude` / `geocoded_at`, so Nominatim isn't called on every page view.
  3. The frontend receives the coordinates from our own REST API and draws the map with OpenStreetMap tiles (e.g. with the Leaflet library).
- **Failures:**
  - The request has a short timeout.
  - Error responses and timeouts are written to `backend/logs/error.log`.
  - The admin sees a friendly message.
  - The location is saved without coordinates.
  - The Locations page still lists every project, and the map simply leaves out places without coordinates.
- Nominatim's usage policy (identifying User-Agent, at most 1 request per second) is respected by geocoding only on save.
- **Built in Milestone 3:**
  - `backend/services/GeocodingService.php`: 5-second timeout, errors written to `error.log`, successful calls to `info.log`, `503` with a friendly message;
  - `LocationService`, which geocodes when a location is saved or its city/country changes;
  - the endpoints `GET /geocode`, `POST /locations/{id}/geocode` and `POST /locations/geocode-missing`.

  In Milestone 4 these became admin-only, and the dashboard got "Look up" buttons for them.

## Implementation Notes (Milestone 4)

- **No hard-coded data in the frontend.** The static files of Milestones 1–3 (`frontend/js/data/`) were deleted. Every page loads its data from the REST API:

  | Data | Table(s) | Endpoint |
  |---|---|---|
  | Models, prices, features, photos | `house_models`, `model_prices`, `model_features` + `features`, `model_images` | `GET /houses`, `GET /houses/{slug}` |
  | Packages and "who does what" | `packages`, `package_items` | `GET /packages` |
  | Completed projects and the map | `projects`, `locations` | `GET /projects` |
  | FAQ | `faqs` | `GET /faqs` |
  | Contact details | `company_info` | `GET /company` |
  | Contact form | `inquiries` | `POST /inquiries` |
  | My account | `users`, `inquiries` | `GET/PATCH /users/me`, `GET /inquiries/mine` |
- **New tables:** `package_items` (replaces the hard-coded "who does what" list) and `company_info` (replaces the hard-coded contact details).
- **Fix:** `InquiryDao::getAllWithModel()` takes an optional status, so the filtered list (`?status=new`) also includes the model name.
- Logs are files (`backend/logs/info.log`, `backend/logs/error.log`), not a table.

## REST Endpoints

Every endpoint is documented in Swagger (`/docs/` on the backend), with its access level (lock icon, "Admin only"). The README has a summary.
