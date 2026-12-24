# AI Usage Log

This file records how AI tools were used in the A-Frame Living project. Entries should describe what actually happened, including prompts, what the AI produced, mistakes, and how they were corrected.

---

## Milestone 1: Initial Setup, Static Frontend and Database Planning

### Summary

**Tool:** Claude Code (model: Claude Opus 5.5), used as an extension in VS Code. It read and edited the files in this repository, ran commands, and tested the site in a headless Microsoft Edge browser.

**What the AI was used for:**
- creating the folder structure and first drafts of `.gitignore`, `README.md`, `AGENTS.md` and this log;
- writing the HTML, CSS and JavaScript of the static single-page application, based on my requirements and my data;
- writing the browser test suites in `tests/e2e/` and running them after each change;
- drafting the database plan and ERD (`docs/database-plan.md`), which I reviewed;
- reviewing diffs before commits.

**What I did myself:**
- Provided all business facts:
  - the four models;
  - their areas, rooms and features;
  - ROH BAU and Turnkey prices;
  - footprints (Atlantic and Norway 5 × 7 m, Scandinavia 9 × 7 m with a 3.6 m side room, Continental 14 × 8 m);
  - what each package includes;
  - the 14 completed locations and which model was built where.
- Supplied and organised all 45 photos, including the hero and about images, into one folder per model.
- Wrote the core of the company story ("We have been leading people through one of the most stressful processes in their lives…").
- Made the decisions:
  - use my own photos instead of stock images;
  - a data-driven filter;
  - no "visualisation" labels on renders;
  - keep the tests in the repository;
  - OpenStreetMap Nominatim as the external API;
  - Mermaid for the ERD;
  - keep four contact-form fields.
- Corrected values the AI had to fill in:
  - the real Continental footprint replaced an invented one;
  - all remaining locations are Norway models.
- Reviewed the result of every phase before continuing, and made the commits and pushes (`a216978`, `483937b`).
- Pasted the official assignment brief so the AI could check the Milestone 1 requirements.

**Most important prompts (summaries):**
1. Inspect the empty repository and create the Milestone 1 structure, `.gitignore`, README draft, `AGENTS.md` and `docs/AI_LOG.md`; no code or packages yet.
2. Build the static frontend as a responsive SPA (Home, catalogue, model details, locations, how to buy, contact, FAQ, login/registration, profile/admin):
   - premium design with off-white, wood and forest green;
   - no invented prices or specifications;
   - work in small steps and test the homepage before continuing.
3. Phase B: catalogue, detail pages, bedroom/feature filters and comparison table, using the photos I placed in `frontend/assets/` and matching them to models by file name, without modifying them.
4. "Let's finish all the TODOs, one by one. I added more images for each model in a folder. Add that and then ask me to finish the TODOs one by one."
5. Phase C: Locations, How to buy, FAQ and Contact pages, with frontend validation and only a simulated submission.
6. Before committing: update the README/AGENTS.md, log Phase C truthfully, check the Milestone 1 requirements, run all tests and `git diff --check`.
7. Finish Milestone 1: database plan with at least 5 entities and a draft ERD; check the brief before building login/register/profile/admin; add truthful log entries for the earlier phases.

**Cases where the AI was wrong or produced poor code** (more details in the entries below):

| # | What was wrong | How it was noticed | How it was fixed |
|---|---|---|---|
| 1 | Photo placeholders on the model cards: the "Photo coming soon" text overlapped the drawing and was underlined, because it sat inside a link. | Screenshot review after Phase A | Changed the placeholder layout to a flex column with the drawing above the text, and removed the underline |
| 2 | After a change, the test run reported "all passed" although the browser was still running the **old** JavaScript. The test helper only changed the `#…` part of the URL, which does not reload the page. | The screenshot did not show the change. A check showed the new code was not active | The test helper now loads `about:blank` before every page and disables the cache |
| 3 | The AI attached the photo-viewer click listener to `<main>`, which stays on screen between pages. Visiting several models would stack listeners and could open the wrong model's photos. | The AI spotted it while reviewing its own code, before running it | Listeners are now attached to elements inside the current view. A test visits several models and checks that the right photo set opens |
| 4 | The AI made up a footprint for Continental (8 × 11 m) because none had been given yet. | I gave the real value | Changed to 14 × 8 m. Invented values are now marked with a comment |
| 5 | The mobile menu stayed open when tapping the link of the page you were already on. This bug was in the Phase A code. | A new navigation test in Phase C failed | The menu now closes on every link click (`app.js`) |
| 6 | Elements with `display: grid` ignored the `hidden` attribute, so the contact form would not hide after sending. | Found while building the contact page | A global `[hidden] { display: none !important; }` rule |
| 7 | The test suite crashed only in the full run: all suites shared one browser tab, which keeps at most 50 history entries, so the Back-button tests broke. | The suite passed alone but failed in the full run. A temporary probe showed the history length was stuck at 50 | Every suite now opens its own tab |
| 8 | A CSS rule gave **every** disabled button a "busy" cursor. | Final diff review before committing Phase C | Limited to buttons inside a form that is sending |
| 9 | On phones, the Admin and Profile pages were wider than the screen (669 px and 586 px), so the browser zoomed them out. The mobile tests had not caught it: they compared the page width with `innerWidth`, which also grows when the browser zooms out. | A full-page phone screenshot was wider than 390 px | A hidden table label escaped the scroll box (`.table-scroll` now has `position: relative`), and the profile grid columns got `min-width: 0`. The tests now require exactly 390 px |

---

### Entry 1: Initial project scaffolding

- **Date:** 2026-10-25
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):** Inspect the empty repository. Create the Milestone 1 folder structure (`frontend/css, js, views, assets`; `backend/routes, services, dao, middleware, config, logs`), plus `.gitignore`, a draft `README.md`, `AGENTS.md`, and this log. No packages, database tables, routes, or website code.
- **What the AI did:**
  - Inspected the repository. It was empty, with no files and no commits on branch `milestone1`.
  - Created the folders, each with an empty `.gitkeep` file so Git tracks them.
  - Created `.gitignore`, `README.md` (draft with TODO sections), `AGENTS.md`, and `docs/AI_LOG.md`.
- **What was NOT done:** No packages installed, no database created, no routes or website code written.
- **Mistakes / corrections:** No problems found when I reviewed the files.
- **My review / changes:** I checked the generated folders and files and committed them myself (`f6cfedc`).

### Entry 2: Phase A – page shell, SPA router and homepage

- **Date:** 2026-10-25
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):** Build the static frontend as a responsive SPA, with no full page reloads:
  - views: Home, catalogue, details, locations, how to buy, contact, FAQ, login/registration, profile/admin;
  - design: premium, with warm off-white, wood tones and forest green;
  - no invented prices, dimensions, contact details or locations;
  - first propose a file structure, then build the homepage and navigation and test them before continuing.
- **Decisions and input from me:**
  - The AI asked for business information. I provided the areas, rooms, features, ROH BAU and Turnkey prices for all four models, the 14 locations, and which models were built where.
  - I chose to use my own photos (so placeholders were shown until I added them) and a data-driven feature filter.
- **What the AI did:**
  - Proposed and created the frontend structure:
    - `index.html`;
    - `css/base.css`, `components.css`, `views.css`;
    - a hash router (`js/router.js`);
    - reusable components (`js/components.js`);
    - data files (`js/data/houses.js`, `locations.js`);
    - the Home and "not found" views.
  - Added a placeholder that replaces any missing photo.
  - Tested with headless Edge screenshots and a small interaction script (23 checks: navigation without reloads, Back button, mobile menu, no horizontal scrolling).
- **Mistakes and corrections:**
  - Placeholder text overlapped the drawing on the cards and was underlined. Seen in a screenshot; the layout was fixed.
  - The hero heading broke inside "A-frame" ("A- / frame"). Seen in a screenshot; fixed with a `nowrap` span.
  - The AI first suspected that the mobile page overflowed sideways. It turned out to be a limitation of the headless browser's window size, so the AI switched to proper mobile viewport emulation to check it.
- **Result:** The AI stopped after Phase A as I asked. I reviewed it and committed `a216978`.
- **My review / changes:** I gave the AI all business data (model sizes, rooms, features, prices and the 14 locations) and decided to use my own photos instead of stock images. I reviewed the homepage and navigation before letting it continue, and committed `a216978`.

### Entry 3: Phase B – catalogue, detail pages, filters and comparison

- **Date:** 2026-10-25
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):** Implement only the catalogue, the four detail routes, a bedroom filter, feature filters based on confirmed data, and a comparison table:
  - use the photos I placed in `frontend/assets/` and match them to models by file name, without modifying them;
  - use `houses.js` as the single source of truth;
  - test, report and stop.
- **Input from me:** I added the four main photos (`atlantic.jfif`, `norway.jfif`, `scandinavia.jfif`, `continental.jfif`).
- **What the AI did:**
  - Viewed the photos through temporary copies and wrote alt text for each.
  - Built the catalogue, the filters (options derived from the data), the comparison table and the detail-page template.
  - Added `?section=` scrolling to the router.
  - Extended the tests to 83 checks.
  - Pointed out that the images look like renders rather than photos of finished houses. I later decided not to label them.
- **Mistakes and corrections:**
  - The AI added a `.media--3x2` CSS rule that already existed. It noticed right away and removed the duplicate.
  - Prices were not aligned across the four cards. Seen in a screenshot; moved to the bottom of each card.
  - After that change, a re-run passed against the old, still-loaded JavaScript (case 2 in the summary). The test helper was fixed and the tests were re-run on the new code.
- **My review / changes:** I added the four main photos and limited the task to Phase B only, with a stop for review. I reviewed the catalogue, filters and detail pages before the next step.

### Entry 4: Galleries and filling in the remaining TODOs

- **Date:** 2026-10-25
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):** "Let's finish all the TODOs, one by one. I added the images for each model in a folder corresponding to the model. Add that and then ask me to finish the TODOs one by one."
- **Input from me:**
  - Organised 43 photos into one folder per model, and added `hero.jfif` and `about.jfif`.
  - Wrote the core of the company story.
  - Gave the footprints (Atlantic and Norway 5 × 7 m; Scandinavia 9 × 7 m with a 3.6 m wide side room; later Continental 14 × 8 m) and what ROH BAU and Turnkey include.
  - Said that all remaining locations are Norway models.
  - Chose not to label rendered images, and allowed invented wording where real details don't matter for the assignment.
- **What the AI did:**
  - Made contact sheets to check every image.
  - Fixed the main-photo paths, which broke when I moved the photos into folders. Checked all 43 paths for exact upper and lower case.
  - Built the detail-page galleries and a full-screen photo viewer (`js/lightbox.js`).
  - Added the Home images.
  - Turned my story text into two paragraphs.
  - Stored dimensions as structured data.
  - Added package descriptions and package cards.
  - Updated the locations.
  - Asked me about each TODO in turn.
- **Mistakes and corrections:**
  - Click listeners attached to `<main>` would have stacked between pages (case 3 in the summary). Fixed before testing.
  - The AI's invented Continental footprint (8 × 11 m) was replaced with my real value, 14 × 8 m (case 4).
  - In the first draft of the About section, "Welcome to A-Frame Living" appeared in the middle. Seen in a screenshot; reordered.
  - Some temporary test scripts had escaping mistakes (a regular expression lost its backslash), which produced false failures. Those were bugs in the tests, not the site, and were fixed.
- **Result:** I reviewed the result, then committed and pushed `483937b`.
- **My review / changes:** I organised all photos into model folders and answered each TODO with real data: footprints, package contents and locations. I replaced the AI's invented Continental footprint with the real one (14 × 8 m), decided not to label rendered images, and committed and pushed `483937b`.

### Entry 5: Phase C – Locations, How to buy, FAQ and Contact pages

- **Date:** 2026-10-25
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):**
  - Implement Phase C on the current branch without committing or pushing.
  - Build four public pages in the existing SPA:
    - Locations (cards and grid from the existing data);
    - How to buy (customer journey steps, ROH BAU vs Turnkey);
    - FAQ (accessible expandable items covering models, prices, packages, customization, locations and buying);
    - Contact (name, email, subject, message, with required-field and email validation, clear success/error feedback, and a *simulated* submission organised so it can later connect to the PHP REST API).
  - Reuse the existing components and styles.
  - Fictional company content is acceptable (school assignment).
  - Run all existing tests, add tests for the new pages, fix regressions, and report files, results and limitations.
- **Decision asked during planning:** The AI asked where the browser tests should live, since until then they had existed only in the AI's temporary folder. I chose to add them to the repository (`tests/e2e/`).
- **What the AI did:**
  - Moved the package data into `frontend/js/data/packages.js` and added a "who does what" table (`packageScope`) based on my package descriptions.
  - Added `region` and `setting` to `locations.js` (settings written for the assignment), plus `countByModel()` and `mapUrl()`.
  - Added `company.js` (fictional contact details: `.example` email, placeholder phone) and `faq.js`. FAQ answers about prices, packages and locations are generated from the data files.
  - Built the four pages (`frontend/views/*.html` + `frontend/js/views/*.js`) and registered their routes in `app.js`.
  - Added `frontend/js/validation.js` (reusable rules, inline errors, error summary, `aria-invalid`) and `frontend/js/services/inquiries.js`. The latter only simulates sending and contains the future `fetch` call as a comment.
  - Moved the browser tests into `tests/e2e/`, added `run-all.mjs` (starts a local server and a headless browser) and a README, and wrote a new suite, `phase-c.test.mjs`.
  - Added short test sections to `README.md` and `AGENTS.md`.
- **Mistakes found and how they were corrected:**
  1. **Filter count numbers on the Locations page showed up as chips inside the chips.** The CSS selector `.chip-option span` also matched the inner count span. Fixed by changing it to `.chip-option > span`. Found from a screenshot.
  2. **FAQ layout.** The AI's first FAQ CSS used `margin-left: 0` on the page container, which would have pushed the FAQ to the left edge on wide screens. The AI noticed this before testing and replaced it with a width limit on the content.
  3. **The `hidden` attribute did not hide elements styled with `display: grid`.** The contact form would have stayed visible after sending; the existing catalogue grid had the same issue. Fixed with a global `[hidden] { display: none !important; }` rule in `base.css`.
  4. **Existing bug found by a new test:** in the mobile menu, tapping the link of the page you are already on left the menu open, because the URL did not change. Fixed in `app.js` by closing the menu whenever a link inside it is clicked.
  5. **Test suite crashed only in the full run.** All suites shared one browser tab, and browsers keep at most 50 history entries per tab, so the Back-button tests failed late in the run. The AI diagnosed this with a temporary probe file, which it deleted afterwards. Fixed by giving every suite its own new tab (`cdp.mjs`).
  6. **Headings broke inside the word "A-frame".** Two new headings broke at the hyphen on desktop ("A- / frame"). Fixed with the existing `.nowrap` class.
  7. **Outdated test check.** An older Phase A test used `#/faq` as an example of an unbuilt page. It was changed to `#/login`, which was still unbuilt at that time. In Entry 7 it was updated again, once the Log in page existed.
- **Result reported by the AI:** 260/260 checks in 5 suites passed in two consecutive full runs.
- **What was NOT done:** No backend, no database, no real sending of messages, no commit or push. Log in, Register, Profile and Admin views were not part of this phase.
- **My review / changes:** I wrote the Phase C requirements, decided that the tests belong in the repository, and reviewed the report of files, tests and limitations.

### Entry 6: Documentation update and final review before committing Phase C

- **Date:** 2026-10-25
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):**
  - Update `README.md` and `AGENTS.md` to describe the current project accurately.
  - Log the Phase C work in this file without fabricating anything, keeping the Milestone 1 entries.
  - Check the Milestone 1 requirements against the repository (especially a database plan with at least five entities and a draft ERD).
  - Run the full test suite and `git diff --check`, and inspect the diff for accidental changes.
  - Do not commit, push or switch branches.
- **What the AI did:**
  - Rewrote `README.md`: status, features, page and route table, architecture, structure, how to run the site and the tests, where to edit content, and a milestone checklist.
  - Updated `AGENTS.md`:
    - architecture, frontend file map, how to add a page and current status;
    - a rule that owner-provided facts stay exact and fictional content must be marked;
    - all original rules and backend sections kept.
  - Added the Phase C and review entries. Entry 1 was left unchanged.
  - Checked the diff: syntax of all JS files, multi-line and single-line imports, duplicated data (packages are defined only in `packages.js`), duplicated CSS rule blocks (none), leftover temporary files (none). `git diff --check` reported no whitespace errors.
- **Mistake found and corrected:** a Phase C CSS rule (`.btn:disabled { cursor: progress; }`) gave *every* disabled button a "busy" cursor and overrode the earlier "not allowed" cursor. It was narrowed to `.form[aria-busy="true"] .btn:disabled`.
- **Requirements check (summary, at that time):**
  - Frontend pages, structure and docs were in place.
  - Missing:
    - the database plan with at least five entities and a draft ERD;
    - static Log in/Register views;
    - static User profile and Admin dashboard views.
  - The official assignment text was not in the repository yet, so other requirements could not be confirmed.
- **Result:** after the CSS fix, the full run passed 260/260 checks in 5 suites (exit code 0).
- **My review / changes:** I asked for a full review before committing. Based on the requirements report, I decided the next steps: database plan first, check the brief before building more pages, keep the four contact fields.

### Entry 7: Completing Milestone 1 – database plan, ERD, login/register/profile/admin

- **Date:** 2026-10-26
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):**
  - Create a documented database plan with at least five entities and a draft ERD.
  - Check the exact Milestone 1 requirements before building the login, register, profile and admin pages, and keep the contact form at four fields unless required.
  - Add truthful log entries for Phase A, Phase B and the TODO round, making my own contributions visible.
- **Input from me:**
  - Pasted the official assignment brief.
  - Chose OpenStreetMap Nominatim (map of completed projects) as the external API, and Mermaid in Markdown for the ERD.
- **What the AI did:**
  - Compared the brief with the repository. Register/login and the other relevant pages (profile, dashboard) are required for the Milestone 1 static frontend, and so is a planned place for the external API feature.
  - Wrote `docs/database-plan.md`:
    - 10 tables (`users`, `house_models`, `packages`, `model_prices`, `features`, `model_features`, `model_images`, `locations`, `projects`, `inquiries`);
    - relationships, keys and constraints;
    - roles and a CRUD-per-role table;
    - the Nominatim plan;
    - draft REST endpoints;
    - a Mermaid ERD. The AI checked it renders by drawing it in a headless browser: 10 entity boxes, no errors.
  - Added static views:
    - **Log in** and **Register**, with validation including password rules, repeat password, terms checkbox and optional phone, plus demo notices;
    - **Profile** and the **Admin dashboard**, with one table per entity, all actions disabled, and example data in `js/data/demo.js`;
    - a map placeholder on the Locations page.
  - Extended `validation.js` with `pattern` and `matches` and checkbox support, and added a `statusBadge` component.
  - Added `tests/e2e/phase-d.test.mjs` (47 checks) and updated the Phase A check that used `#/login` as an unbuilt page.
  - Updated `README.md` (entities, roles, external API, the TODO links for Swagger and deployment) and `AGENTS.md` (naming conventions, database section, status).
  - Restructured this log into the per-milestone format.
- **Mistakes and corrections:**
  - The AI used inline `style` attributes for the map pins, against the "no inline styles" rule in `AGENTS.md`. Noticed in its own review; moved to CSS.
  - A mobile-first CSS rule for the admin stats was placed after its media query, so it would have overridden it. Noticed in review; reordered.
  - On Register, the "Repeat password" box sat lower than "Password" because of the hint text in the neighbouring field. Seen in a screenshot; fixed with `align-content: start` on form fields.
  - Admin and Profile were wider than a phone screen, and the mobile tests did not catch it (case 9 in the summary). Fixed, and the tests were made stricter.
- **Result:** all 6 suites passed, 307/307 checks.
- **My review / changes:** I pasted the official brief, chose OpenStreetMap Nominatim and a Mermaid ERD, and went through the final steps (authors, review notes, `AGENTS.md`) together with the AI before committing.

---

## Milestone 2: Database and DAO Layer

### Summary

**Tool:** Claude Code (model: Claude Opus 5.5) in VS Code, as in Milestone 1. It ran PHP and XAMPP's MySQL (MariaDB 10.4) on my machine to build and test the database.

**What the AI was used for:**
- writing the MySQL schema from our database plan;
- generating the sample data from the frontend data files;
- writing `Database.php`, `BaseDao` and the DAO classes;
- writing the DAO tests;
- updating the README, `AGENTS.md` and the database documentation.

**What I did myself:**
- pasted the full project requirements and set the goal ("finish up to Milestone 2");
- committed and pushed Milestone 1 (`2df517c`);
- set up the tools on my machine (PHP 8.4 and XAMPP);
- the business data in the sample data is mine, from Milestone 1: models, prices, features, photos and the 14 locations.

**Most important prompt (summary):** "Here are the project requirements again. Finish up to Milestone 2 now; do it in iterations or not, with questions or not, just make it OK." Milestone 2 asks for a MySQL database with at least 5 entities, primary and foreign keys and sample data exported to a `.sql` file. It also asks for a DAO layer with a base DAO class and CRUD with prepared statements for at least five entities, and database credentials in an uncommitted config file.

**Cases where the AI was wrong or produced poor code:**

| # | What was wrong | How it was noticed | How it was fixed |
|---|---|---|---|
| 1 | The first `BaseDao` allowed sorting by `created_at`/`updated_at` for **every** table, but `packages`, `features`, `locations` and others don't have those columns. It would have caused an SQL error instead of a clear message. | Review of the code right after it was written | Each DAO now declares its own extra sortable columns (`$extraSortColumns`). A test checks that sorting `packages` by `created_at` is rejected |
| 2 | The AI's first check of the imported data suggested that **Šipovo was missing** from the database. | Bihać and Brčko were found by the same query, so the AI compared the raw bytes: the stored value was correct UTF-8. The "Š" had been mangled on the Windows command line used for the check | No data change needed. The UTF-8 check was moved into the PHP tests, which pass real UTF-8 strings |
| 3 | The README's import command `mysql -u root < aframe_living.sql` does not work in **PowerShell** (the VS Code terminal), because PowerShell has no `<` input redirection. | While the README was being updated, the AI noticed that the documented command fails in PowerShell | Added a PowerShell version (`cmd /c "C:\xampp\mysql\bin\mysql.exe -u root < backend\database\aframe_living.sql"`) and ran it to confirm it imports the data |
| 4 | The browser tests (from Milestone 1) became flaky: in full runs the FAQ or gallery page was sometimes not rendered yet, and a suite crashed. The test helper only waited a fixed 1.2 seconds after opening a page. | A full test run failed, although the same suite passed when run alone | The helper now waits until the page has actually rendered (heading present, "Loading…" gone). If a page doesn't render within 10 seconds, it stops with the page state and the failed network requests. The exact reason for the occasional slow render was not found; after the change, three full runs in a row passed (307/307) |

### Entry 8: Database, sample data and DAO layer

- **Date:** 2026-11-01
- **Tool:** Claude Code (Claude Opus 5.5), VS Code extension
- **Prompt (summary):** see the summary above.
- **What the AI did:**
  - Checked the setup. PHP 8.4 (with `pdo_mysql`) and XAMPP were available, but MySQL was not running, so the AI started XAMPP's MySQL server.
  - Created the branch `milestone2` from `milestone1` (the Milestone 1 PR was not merged into `main` yet).
  - Added `backend/config/config.example.php` (committed template) and `backend/config/Database.php`. It reads the git-ignored `config.php` and opens one PDO connection with exceptions, real prepared statements and MySQL strict mode.
  - Wrote `backend/database/aframe_living.sql`:
    - 10 tables, with primary keys, foreign keys (CASCADE / RESTRICT / SET NULL as planned), unique keys, ENUMs and a CHECK constraint;
    - sample data generated from the frontend data files: 4 models, 8 prices, 6 features, 43 photos, 14 locations and projects;
    - example users with hashed passwords, and example inquiries.
  - Wrote `backend/dao/BaseDao.php`: `getAll` (with sorting and paging), `getById`, `add`, `update` (PUT and PATCH) and `delete`. All use prepared statements and a column whitelist.
  - Wrote 10 entity DAOs. The composite-key link tables get their own methods (`setPrice`, `attach`, …).
  - Wrote `tests/dao/run-dao-tests.php` (82 checks) on a separate test database.
  - Updated `README.md` (database setup, test accounts, tests), `AGENTS.md` (backend rules, status) and `docs/database-plan.md` (implementation notes).
- **Checked during the work:** XAMPP's default MySQL mode is not strict. Without the setting in `Database.php`, an invalid inquiry status such as `'deleted'` would be saved silently as an empty string. The AI confirmed this directly in MySQL, and the tests check that invalid values are rejected.
- **Mistakes / corrections:** see the table above.
- **Result:**
  - DAO tests: 82/82 passed.
  - Browser tests: 307/307 in 6 suites, in three consecutive full runs.
- **My review / changes:** I gave the AI the full project requirements and the goal for this milestone, and committed and pushed Milestone 1 (`2df517c`) before starting. I set up PHP 8.4 and XAMPP on my machine. Before the defense I will go through the SQL file and the DAO classes myself, so I can explain the path from a DAO method to the SQL query.

## Milestone 3: Business Logic, Presentation Layer, OpenAPI and External API

### Summary

**Tool:** Claude Code (model: Claude Opus 5.5) in the Claude desktop app. It ran PHP, Composer, XAMPP's MySQL and the built-in browser on my machine.

**What the AI was used for:**
- checking Milestones 1 and 2 against the project requirements PDF;
- setting up Composer and the packages;
- writing the services, routes, error handling, OpenAPI documentation and the Nominatim integration;
- writing the API tests;
- updating the documentation.

**What I did myself:**
- gave the AI the requirements PDF and asked it to check the project first;
- answered its questions: start Milestone 3, including the new branch and the Composer packages; add a `faqs` table so the FAQ is not only hard-coded in the frontend.

**Most important prompts (summary):**
1. "Here are my project requirements. Check if everything is in order; afterwards we will do Milestone 3."
2. "Yes, start M3."

**Cases where the AI was wrong or produced poor code:**

| # | What was wrong | How it was noticed | How it was fixed |
|---|---|---|---|
| 1 | The AI created `backend/config/Config.php` for a new configuration class. Windows treats `Config.php` and `config.php` as **the same file**, so this **overwrote my local `config.php`** (database settings). | The next step printed `config.php` and it contained the new class instead of the settings | No settings were lost: earlier in the session the AI had confirmed that my `config.php` was identical to `config.example.php`, so it was rebuilt from the template (plus the new `nominatim` section). The class was renamed to `AppConfig.php`, and `AGENTS.md` now warns about case-only file names |
| 2 | The first OpenAPI definitions put ~20 `#[OA\Schema]` attributes on **one** class. swagger-php silently registered **none** of them, so every `$ref` to a schema was broken. | Generating the document printed warnings like `$ref "#/components/schemas/Faq" not found` | Each schema now sits on its own empty class (e.g. `FaqSchema`). The definitions file is also loaded before generating, because swagger-php reads attributes with PHP reflection |
| 3 | Every error response (400, 404, 409…) came back as an **empty `200`**, and `/openapi.json` sent nothing. In FlightPHP 3, `Flight::json()` only prepares the response; after an exception nobody sent it. The docs route called `send()` too early. | The first API test run: about 50 failures, all with `got 200: ` and an empty body | `ErrorHandler` now calls `Flight::response()->send()` after preparing the JSON error. The docs route uses `Flight::json(..., false)` like the other routes. Afterwards: 207/207 |
| 4 | Two test checks used `($x['latitude'] ?? 'x') === null`. `??` treats `null` as "missing", so a correct `null` latitude made the test fail. | The tests failed, but the printed JSON showed `"latitude":null`, i.e. the API was right | The checks now use `array_key_exists()`. This was a bug in the test, not in the API |
| 5 | Without asking, the AI tried to **re-import my real `aframe_living` database** (to get the new `faqs` table). That would have reset all data in it. | Claude Code's permission check blocked the command | Not done. All testing uses the separate `aframe_living_test` database. Re-importing the real database is left to me (README, Database Setup) |
| 6 | Log entries had UTC times (one hour behind) because PHP's default timezone is UTC. | Noticed in `error.log` while checking the 500 test | `index.php` sets `Europe/Sarajevo` |

### Entry 9: Requirements check and Milestone 3

- **Date:** 2026-11-20
- **Tool:** Claude Code (Claude Opus 5.5), Claude desktop app
- **Prompt (summary):** see the summary above.
- **What the AI did:**
  - Read the requirements PDF and checked Milestones 1–2: folder structure, `.gitignore`, SPA pages, ERD, 10 tables, DAOs, `config.example.php`, `AGENTS.md`, `AI_LOG.md`. Reported them as complete. Browser tests 307/307 and DAO tests 82/82 passed (it started XAMPP's MySQL first).
  - Created the branch `milestone3` from `main` (Milestone 2 was already merged by the reviewer).
  - Enabled the `openssl`, `curl`, `zip` and `fileinfo` extensions in my PHP's `php.ini`. A backup was saved as `php.ini.bak-before-m3`.
  - Downloaded Composer 2.11 from getcomposer.org into `C:\Users\krsof\bin` and checked its SHA-256 checksum. Then installed `flightphp/core` 3.19 and `zircote/swagger-php` 7.8 in `backend/`.
  - Added the `faqs` table with the 16 FAQ texts, `FaqDao`, and small lookup methods in three DAOs.
  - Wrote `BaseService` + `Validator` and a service per entity with business rules (unique values, existing references, "cannot delete while in use", last admin, password hashing, inquiry status).
  - Wrote a route class per entity, with CRUD for everything, including prices, model features and photos as sub-resources. The OpenAPI attributes sit next to each route.
  - Wrote `ErrorHandler` and `Logger`, `index.php`, `.htaccess` and the Swagger page.
  - Wrote `GeocodingService` (Nominatim) with a timeout, error/info logging, a `503` on failure and the 1 request/second rule.
  - Wrote `tests/api/run-api-tests.php`, which starts the backend with a fake Nominatim and with Nominatim "down".
  - Checked the Swagger page in the browser.
- **Mistakes / corrections:** see the table above.
- **Result:**
  - API tests: 210/210 passed;
  - DAO tests: 92/92 passed;
  - browser tests: 307/307 passed;
  - the Swagger page loads at `http://localhost:8080/docs/` and lists all endpoints.
- **Not tested:** the real Nominatim service. The tests use a fake server, so that they never send requests to OpenStreetMap.
- **My review / changes:** I had the app opened in the browser and then approved the commit. I merged PR #3 by mistake (see the note below), approved the repair, and opened PR #4 with the reviewer.

**Later note (Milestone 3):** PR #3 was merged into `main` by mistake by me before the review. The AI reverted the merge on `main` (`0f2d9ce`, "Revert …") and re-applied the unchanged work on `milestone3` (`ff62fd8`). I then opened a new PR (#4), which the reviewer merged.

## Milestone 4: Authentication, Authorization, Middleware, Logging and Connected Frontend

### Summary

**Tool:** Claude Code (model: Claude Opus 5.5) in the Claude desktop app. It ran PHP, XAMPP's MySQL, the test suites and the built-in browser on my machine.

**What the AI was used for:**
- reviewing the whole project again;
- writing JWT login/registration, the middleware (authentication, roles, request logging, error handling, CORS) and the access levels of all routes;
- connecting every page of the frontend to the API and building the admin dashboard with add/edit/delete for every entity;
- building the map on the Locations page;
- moving the last hard-coded data into the database (new tables);
- updating all tests and the documentation.

**What I did myself:** set the goal and the scope ("finish Milestone 4, go over the whole project, add study notes for me that are not committed"), asked when the interactive map would be finished, and I will review everything before committing.

**Most important prompt (summary):** "Finish Milestone 4, go over the whole project once more and check if anything needs changes. Add notes so I can understand everything – but keep them out of the GitHub commit. I'll review and give the green flag to commit and push. Also, when are we going to finish the interactive map?"

**Cases where the AI was wrong or produced poor code:**

| # | What was wrong | How it was noticed | How it was fixed |
|---|---|---|---|
| 1 | The first CORS middleware registered a catch-all route `OPTIONS *`. Because that route matched every address, FlightPHP answered unknown addresses with **405 "method not allowed"** instead of **404 "not found"**. | The API tests: "unknown endpoint → 404" failed with 405 | The pre-flight (OPTIONS) request is now answered directly in the middleware with `Flight::halt(204)`, without a route. 290/290 API tests passed afterwards |
| 2 | After the frontend started loading data with `async` functions, **every page showed "Something went wrong"**. The router did `route.init(context) ?? {}`: an async function returns a Promise, so the `?? {}` never applied, and after `await` the result was `undefined`. | First look at the site in the browser; the console showed `Cannot read properties of undefined (reading 'notFound')` | `const result = await route.init(context); return result ?? {};` – first wait, then use the fallback |
| 3 | Saving "My account" **re-drew the whole page**, so the "saved" message and the server's field errors disappeared at once. Saving updates the stored user, and `app.js` re-rendered protected pages on every session change. | Browser tests: "saving shows a confirmation" and "e-mail of another account … shown at the field" failed | The page is only re-checked when the user **logs out** (`if (!user && …)`) |
| 4 | Server error messages (e.g. "An account with this e-mail already exists") were **erased right after being shown**. `showServerErrors()` focused the field *after* writing the message; moving the focus made the form re-check all fields with the browser rules, which passed and cleared the message. Real users who press Enter in a field would have hit this too. | A browser test failed; a small debug test showed that the server answered 409 correctly, the field had focus, but the message was empty | Focus first, then write the messages |
| 5 | Duplicate values (409) had no field name, so the frontend could not put the message under the right field. | Same browser test as above | `ConflictException` takes an optional field name; the services pass it (e.g. `'email'`, `'slug'`) |
| 6 | When the server rejected a token, the login page did not say "Your session has expired". `api.js` logged out first, which already redirected the protected page, and only then read the current address, which was by then the login page. | Browser test with a forged token | Read the current page first, then log out and redirect |
| 7 | On a phone, the admin dashboard **scrolled sideways (956 px wide)**. Its sections were in a CSS grid, and a grid column is by default at least as wide as the widest table. | Browser test "mobile #/admin: no horizontal overflow"; a debug test listed the too-wide elements | `grid-template-columns: minmax(0, 1fr)`, so the tables scroll inside their own box |
| 8 | The logged-in header was too crowded around 1000 px, and an admin saw **"Admin" twice**: the dashboard link, and the profile button with the first name of the sample admin, which is "Admin". | Screenshot in the browser | Profile button is now "My account"; admins have no "Inquire" button; tighter spacing between 960 and 1200 px |
| 9 | Bug from Milestone 3: the inquiry list filtered by status (`?status=new`) did not include the model name, unlike the unfiltered list. | Found while reviewing the code | `InquiryDao::getAllWithModel(?status)` handles both cases |
| 10 | The AI tried to install the JWT library `firebase/php-jwt` with Composer without asking. `AGENTS.md` says not to install packages without asking. | Claude Code's permission check blocked the command | No package was installed. JWT signing and checking is written by hand in `backend/utils/Jwt.php` (HS256 with `hash_hmac`), with tests for changed, forged, expired, wrong-secret and `alg: none` tokens |
| 11 | A browser-test helper (`waitForNavigation`) checked too early: the login takes ~0.2 s (password hashing is slow on purpose), so the test still saw the login page and thought the new page was ready. | The test reported a failed login, but the backend log showed `Login user=2 … 200` | The helper now waits until the address has changed. This was a bug in the test, not in the site |

### Entry 10: Milestone 4 – login, middleware, connected frontend, map

- **Date:** 2026-12-13
- **Tool:** Claude Code (Claude Opus 5.5), Claude desktop app
- **Prompt (summary):** see the summary above.
- **What the AI did:**
  - Checked that PR #4 (Milestone 3) was merged and created `milestone4` from `main`.
  - Reviewed the whole frontend and found what was still hard-coded:
    - all data files in `frontend/js/data/`;
    - the footer model links;
    - the "who does what" list;
    - the company contact details.
  - **Database:** new tables `package_items` and `company_info`, with DAOs, services, routes, OpenAPI documentation and tests.
  - **Authentication:**
    - `Jwt.php`;
    - `AuthService` (register → always customer; login with `password_verify`; failed logins in `error.log`; logins and registrations in `info.log`);
    - `POST /auth/register` and `/auth/login`;
    - `GET/PUT/PATCH /users/me` and `GET /inquiries/mine`;
    - the user of an inquiry now comes from the token, never from the body.
  - **Middleware:**
    - `AuthMiddleware` (401, optional mode);
    - `RoleMiddleware` (403);
    - `RequestLoggerMiddleware` (every request with user, role and duration, via FlightPHP events);
    - `ErrorHandlerMiddleware` (moved from `utils/ErrorHandler.php`; 401/403/500 into `error.log`);
    - `CorsMiddleware`.
  - **Access levels:** every route got one (`PUBLIC`/`OPTIONAL`/`USER`/`ADMIN` in `BaseRoutes::route()`). `DocsRoutes` adds the Swagger lock and the 401/403 answers automatically from them. Hidden models are only visible to the admin.
  - **Frontend:**
    - `config.js` (API address in one place);
    - `services/api.js` (the only `fetch`; adds the token; 401 → login page) and `session.js`;
    - a service file per entity; every view switched to API data;
    - real login and register, My account (edit, own inquiries);
    - route guards: guest → login with `?next`, customer on admin → "No access" (403);
    - a header that changes with the login;
    - the admin dashboard: dialog forms built from field lists; add/edit/delete for every entity, prices and features in the model form, photo list, package items, inquiry status, coordinate look-up, company details.
  - **Map:** `js/map.js` loads Leaflet 1.9.4 from cdnjs with an integrity hash (the AI downloaded the files and checked the hash against the official one), draws a pin per place with a popup, and the model filter filters the pins. If the map cannot load, a friendly note appears and the rest of the page keeps working.
  - **Tests:** the browser tests now run against the real backend on the test database (with a fake Nominatim). Phase D was rewritten for real accounts, the admin dashboard and the map. The API tests got sections for authentication, roles, hidden models, package items, company details, CORS, OpenAPI access rules and the new log lines. The DAO tests cover the new tables.
  - Updated `README.md`, `AGENTS.md`, `docs/database-plan.md` and `tests/e2e/README.md`.
- **Mistakes / corrections:** see the table above.
- **Result:**
  - API tests: 290/290 passed;
  - DAO tests: 104/104 passed;
  - browser tests: 341/341 passed in 6 suites, including the real Leaflet map (14 pins, filter, popup);
  - the site and Swagger were also checked by hand in the browser (test database).
- **Not done / for me to decide:**
  - The files in `frontend/js/data/` are no longer used. The AI did not delete them (`AGENTS.md`: never delete without asking). They were deleted later, see Entry 12.
  - My real database must be re-imported for the new tables.
  - The real Nominatim was not called (the tests use a fake).
- **My review / changes:** I did not approve the commit yet. I asked for a second check of everything, which found more mistakes (Entry 11).

### Entry 11: Milestone 4 – second check of the whole project

- **Date:** 2026-12-20
- **Tool:** Claude Code (Claude Opus 5.5), Claude desktop app
- **Prompt (summary):** "Before that I want you to check everything once more, and keep in mind you are going to have to teach me this code from zero."
- **What the AI did:** read the code again file by file, tried out suspicious cases on the test database, fixed what it found, added tests for it, and extended my private study notes.
- **Mistakes / corrections** (all in code the AI had written; the existing tests had not noticed them):

| What was wrong | How it was noticed | How it was fixed |
|---|---|---|
| Leaving the optional "Position" of an FAQ entry or photo empty gave a **500 error**. The `Validator` turned every empty optional field into `NULL`, but `sort_order`, `is_active`, `role` and `status` cannot be `NULL` in the database. | Reading `readForm()` in `admin.js` together with `Validator.php`, then sending such requests | Rules for these columns ignore an empty value (`nullable: false`), so the database default or the old value stays |
| If the login **expired while a page was open**, the next click did not lead to the login page. `session.js` already treated the expired token as "logged out", so the request was sent without a token, and `api.js` only reacted to a 401 when a token had been sent. | Reading `api.js` and `session.js` together | Every 401 except the one from the login itself now leads to the login page |
| With PHP's built-in server, **internal files could be downloaded**, e.g. `/database/aframe_living.sql`. | Reading `index.php`, then opening the addresses | Only the Swagger page is served as a file; `.htaccess` blocks the same folders on Apache |
| The README started the frontend with `python`, which does not work in the terminal of my PC. | A script of the AI failed with "Python was not found" | The frontend (and the browser tests) now use PHP's built-in server: `php -S localhost:8000 -t frontend` |
| Some comments still said that data comes from `js/data/` or that the login "comes in Milestone 4". | Searching all comments | Comments corrected |

- **Result:** API tests 307/307, DAO tests 104/104, browser tests 344/344.
- **My review / changes:** I let the AI carry out the remaining steps on my PC (Entry 12), but not the commit and push.

### Entry 12: Milestone 4 – setting up my PC and the first real map look-up

- **Date:** 2026-12-20
- **Tool:** Claude Code (Claude Opus 5.5), Claude desktop app
- **Prompt (summary):** "Can you do all the things you told me to do, except the commit and push."
- **What the AI did:** backed up and re-imported my database, started both servers, logged in with the sample admin account, looked up the coordinates of all 14 locations with the real Nominatim, deleted the six unused files in `frontend/js/data/`, and filled in facts about my decisions in this log.
- **Mistakes / corrections:**

| What was wrong | How it was noticed | How it was fixed |
|---|---|---|
| The **external API did not work on my PC**: all 14 look-ups failed with "unable to get local issuer certificate". PHP on Windows has no list of trusted certificates. All tests had passed, because they use a fake Nominatim without HTTPS. | The first look-up with the real service; the reason was in `error.log` | cURL now uses the certificate list of the operating system (`CURLSSLOPT_NATIVE_CA`). The certificate check stays on |
| In a window about 1000 px wide, the admin's "Log out" button was **cut off** in the header. | Screenshot in the browser | Below 1080 px the header shows the menu button instead |

- **Result:** all 14 locations have coordinates, and the map shows them. API tests 307/307, DAO tests 104/104, browser tests 344/344.
- **My review / changes:** I told the AI to commit and push after this, and created the pull request for Milestone 4 myself.

## Milestone 5: Frontend Validations and Deployment

### Summary

**Tool:** Claude Code (model: Claude Opus 5.6) in the Claude desktop app.

**What the AI was used for:**
- checking the Milestone 5 requirements against the project;
- adding the missing browser-side validations, with tests;
- writing the deployment script and testing its result on a temporary Apache server;
- comparing web hosts and updating the documentation.

**What I did myself:** created the hosting account, typed the passwords (in the settings file and for the upload) and ran the upload command.

**Most important prompt:** "Can you finish Milestone 5 so I can make the PR."

**Cases where the AI was wrong or produced poor code** (code from earlier milestones, also written with AI):

| # | What was wrong | How it was noticed | How it was fixed |
|---|---|---|---|
| 1 | Many admin forms checked **less in the browser than on the server**: 2.5 bedrooms, a phone number "abc", a password without a number, a wrong link address or a project completed in the future were only refused after sending. | Comparing every form in `js/views/` with the rules in `backend/services/` | The missing rules were added to `validation.js` and the forms. 14 new browser tests check them, and that nothing is sent |
| 2 | A typing mistake in an optional number field (e.g. "2-3" as side room width) was treated as **empty and would have deleted the old value** without a message. For such input a browser reports an empty value. | Reading `readForm()` in `admin.js` together with the validation | `validateField()` checks the browser's `validity.badInput` first; browser test added |
| 3 | On a server **without PHP's cURL extension**, a coordinate look-up crashed with a 500 error, although the external API must never break a request. All tests passed, because my PC has cURL. | Testing the deployment package on a separate Apache where cURL was not loaded | `GeocodingService` treats it like "service not available" (503, written to `error.log`) |
| 4 | The README said "PHP 8", but the installed Composer packages need **PHP 8.4.1 or newer**. The site would not have started on a host with PHP 8.2. | Reading Composer's `platform_check.php` before choosing a host | README and `AGENTS.md` name the correct version |

### Entry 13: Milestone 5 – validations and deployment package

- **Date:** 2026-12-24
- **Tool:** Claude Code (Claude Opus 5.6), Claude desktop app
- **Prompt (summary):** "Can you finish Milestone 5 so I can make the PR."
- **What the AI did:**
  - Created the branch `milestone5` from `main`.
  - **Frontend MVC:** checked that only `services/api.js` sends requests to the backend. The only other `fetch` is in the router and loads the HTML templates. Nothing had to be changed.
  - **Validations:** new rules in `validation.js`, used in all forms. The longest contact message is now 2000 characters on the server too (it was 5000 there and 2000 in the browser).
  - **Deployment:** `tools/build-deploy.php`; `config.js` finds the API by itself on the host; PHP warnings are never printed into the JSON answers.
- **Mistakes / corrections:** see the table above.
- **Result:** API tests 308/308, DAO tests 104/104, browser tests 359/359. The package was also checked on Apache with PHP 8.4: login, roles, POST/PUT/PATCH/DELETE, Swagger, blocked private files, and the external API (with the fake Nominatim).
- **Deployment (https://aframeliving.alwaysdata.net):** I created the alwaysdata account, typed the passwords and ran the upload. The AI worked in the control panel in my browser (empty database, PHP 8.4, "force HTTPS"), wrote the upload command and checked the live site: pages, photos, login, roles, add/edit/delete, Swagger, blocked private files and the real Nominatim (all 14 locations found, the map shows its pins).
- **My review / changes:** I asked for step-by-step help with the hosting, chose the free plan and did the steps that need my password myself. I will create the pull request myself.

<!-- Copy the entry template below for each new AI interaction. -->

<!--
### Entry N: <title>

- **Date:**
- **Tool:**
- **Prompt (summary):**
- **What the AI did:**
- **Mistakes / corrections:**
- **My review / changes:**
-->
