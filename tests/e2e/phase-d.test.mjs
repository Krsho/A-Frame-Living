// Phase D (Milestone 4): accounts and roles – log in, register, My account, the admin
// dashboard (add / edit / delete through the API), access rules (401/403) and the map.
// Runs against the test backend that run-all.mjs starts on the test database.
import { connect, makeChecker, BASE, API, SHOTS } from './cdp.mjs';

const b = await connect();
const { check, summary } = makeChecker();
const ev = (expr) => b.evaluate(expr);
const NL = String.fromCharCode(10);
const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.textContent.trim().split(${JSON.stringify(NL)}).map(s => s.trim()).filter(Boolean).join(' ') ?? null`);
const count = (sel) => ev(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
const click = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).click()`);
const visible = (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && !e.closest('[hidden]') && getComputedStyle(e).display !== 'none'; })()`);
const typeInto = async (id, value) => {
  await ev(`(() => { const f = document.getElementById('${id}'); f.focus(); f.value = ''; })()`);
  if (value) await b.send('Input.insertText', { text: value });
  await b.wait(50);
};
const errorOf = (id) => ev(`document.getElementById('${id}-error').textContent`);
const session = () => ev(`JSON.parse(localStorage.getItem('aframe.session') ?? 'null')`);
const accountNav = () => ev(`[...document.querySelectorAll('[data-account-nav] a, [data-account-nav] button')].map(e => e.textContent.trim())`);

/** Polls until the expression is true (e.g. after an API call), max. 5 s. */
const waitUntil = async (expr, timeoutMs = 5000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await ev(expr).catch(() => false)) return true;
    await b.wait(100);
  }
  return false;
};

/** Reads from the API directly (to check that the UI really saved something). */
const apiGet = async (path, token = null) => {
  const response = await fetch(`${API}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return response.json();
};

await b.viewport(1366, 900);

// =================== Log in ===================
await b.goto(BASE + '#/login');
check('login: h1 + title', (await text('#app h1')) === 'Log in' && (await ev('document.title')) === 'Log in | A-Frame Living');
check('login: header shows "Log in" when logged out', JSON.stringify(await accountNav()) === '["Log in","Inquire"]', JSON.stringify(await accountNav()));
check('login: labelled email and password fields', (await ev(`['email','password'].every(n => document.querySelector('[data-login-form]').elements[n].labels.length === 1)`)) && (await ev(`document.getElementById('login-password').type`)) === 'password');
await click('[data-login-form] [type="submit"]'); await b.wait(150);
check('login: empty submit shows both errors', (await errorOf('login-email')) !== '' && (await errorOf('login-password')) !== '');
check('login: focus on first invalid field', (await ev('document.activeElement.id')) === 'login-email');
await typeInto('login-email', 'ana@');
await typeInto('login-password', 'secret123');
await click('[data-login-form] [type="submit"]'); await b.wait(150);
check('login: invalid email rejected in the browser', (await errorOf('login-email')).includes('valid email'));

await typeInto('login-email', 'ana.kovac@example.com');
await typeInto('login-password', 'WrongPassword1');
await click('[data-login-form] [type="submit"]');
await waitUntil(`!document.querySelector('[data-form-status]').hidden`);
check('login: wrong password -> message from the API (401)', (await text('[data-form-status]')) === 'Wrong e-mail or password.', await text('[data-form-status]'));
check('login: password field emptied after a failed login', (await ev(`document.getElementById('login-password').value`)) === '');
check('login: still logged out', (await session()) === null);

await typeInto('login-password', 'Customer123!');
await click('[data-login-form] [type="submit"]');
await b.waitForNavigation();
check('login: customer goes to My account', (await ev('location.hash')).startsWith('#/profile') && (await text('#app h1')) === 'Hello, Ana');
const anaSession = await session();
check('login: the JWT is stored in the browser', typeof anaSession?.token === 'string' && anaSession.token.split('.').length === 3 && anaSession.user.role === 'customer');
check('login: header shows My account and Log out (no Admin)', JSON.stringify(await accountNav()) === '["My account","Log out","Inquire"]', JSON.stringify(await accountNav()));

// =================== My account (customer) ===================
check('profile: details from GET /users/me', (await ev(`document.getElementById('profile-email').value`)) === 'ana.kovac@example.com' && (await ev(`document.getElementById('profile-last-name').value`)) === 'Kovač');
check('profile: account type shown', (await text('[data-profile-role]')) === 'Customer');
check("profile: only Ana's 2 inquiries (GET /inquiries/mine)", (await count('[data-profile-inquiries] tbody tr')) === 2);
check('profile: inquiry statuses shown as labels', (await count('[data-profile-inquiries] .status')) === 2 && (await text('[data-profile-inquiries] .status--answered')) === 'Answered');

await typeInto('profile-phone', '+387 61 999 888');
await click('[data-profile-form] [type="submit"]');
await waitUntil(`!document.querySelector('[data-form-saved]').hidden`);
check('profile: saving shows a confirmation', await visible('[data-form-saved]'));
check('profile: the change is saved in the database', (await apiGet('/users/me', anaSession.token)).phone === '+387 61 999 888');

await typeInto('profile-email', 'emir.hadzic@example.com');
await click('[data-profile-form] [type="submit"]');
await waitUntil(`document.getElementById('profile-email-error').textContent !== ''`);
check('profile: an e-mail of another account is refused by the server (409) and shown at the field', (await errorOf('profile-email')).includes('already exists'), await errorOf('profile-email'));
await typeInto('profile-email', 'ana.kovac@example.com');

await typeInto('profile-password', 'short');
await click('[data-profile-form] [type="submit"]'); await b.wait(150);
check('profile: new password is checked (at least 8 characters)', (await errorOf('profile-password')).includes('at least 8'));
await typeInto('profile-password', 'NewSecret123');
await click('[data-profile-form] [type="submit"]'); await b.wait(150);
check('profile: a new password must be repeated', (await errorOf('profile-password-confirm')).includes('repeat'), await errorOf('profile-password-confirm'));
await typeInto('profile-password', '');

await click('[data-profile-inquiries] a'); await b.waitForNavigation();
check('profile: model link opens the model page', (await ev('location.hash')).startsWith('#/houses/'));

// A customer may not open the admin dashboard (the API would also answer 403).
await b.goto(BASE + '#/admin');
check('roles: customer on #/admin sees "No access"', (await text('#app h1')) === 'No access' && (await ev('document.title')) === 'No access | A-Frame Living');
const forbidden = await fetch(`${API}/users`, { headers: { Authorization: `Bearer ${anaSession.token}` } });
check('roles: the API refuses the customer too (403)', forbidden.status === 403);

// Contact form as a logged-in customer
await b.goto(BASE + '#/contact?model=scandinavia');
check('contact: name and e-mail filled in for a logged-in customer', (await ev(`document.getElementById('contact-name').value`)) === 'Ana Kovač' && (await ev(`document.getElementById('contact-email').value`)) === 'ana.kovac@example.com');
await typeInto('contact-message', 'Is a basement possible with the Scandinavia model?');
await click('[data-submit]');
await waitUntil(`!document.querySelector('[data-contact-success]').hidden`);
check('contact: customer sees where to follow the inquiry', await visible('[data-success-account]'));
await b.goto(BASE + '#/profile');
const firstRow = await ev(`[...document.querySelectorAll('[data-profile-inquiries] tbody tr')][0]?.textContent ?? ''`);
check('profile: the new inquiry is listed first, linked to the model, status New', (await count('[data-profile-inquiries] tbody tr')) === 3 && firstRow.includes('Inquiry about the Scandinavia model') && firstRow.includes('Scandinavia') && firstRow.includes('New'));

// Log out
await click('[data-logout]'); await b.waitForNavigation();
check('logout: back on the home page, header shows "Log in"', (await ev('location.hash')) === '#/' && JSON.stringify(await accountNav()) === '["Log in","Inquire"]');
check('logout: the token is removed', (await session()) === null);

// A protected page sends a guest to the login page and back afterwards
await b.goto(BASE + '#/profile');
check('guard: guest on #/profile -> login page with ?next', (await ev('location.hash')) === '#/login?next=%2Fprofile' && (await text('[data-login-reason]')) === 'Please log in to continue.');
await typeInto('login-email', 'ana.kovac@example.com');
await typeInto('login-password', 'Customer123!');
await click('[data-login-form] [type="submit"]'); await b.waitForNavigation();
check('guard: after login the user returns to the page they wanted', (await ev('location.hash')) === '#/profile' && (await text('#app h1')) === 'Hello, Ana');

// A token the server rejects (e.g. expired or forged) -> logged out, login page with a message
const fakePayload = Buffer.from(JSON.stringify({ sub: 2, role: 'admin', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
await ev(`localStorage.setItem('aframe.session', JSON.stringify({ token: 'eyJhbGciOiJIUzI1NiJ9.${fakePayload}.forged-signature', user: { id: 2, first_name: 'Ana', role: 'admin' } }))`);
await b.goto(BASE + '#/profile');
await waitUntil(`location.hash.startsWith('#/login?expired=1')`);
await b.wait(300);
check('401: a forged token is rejected -> login page "session has expired"', (await ev('location.hash')).startsWith('#/login?expired=1') && (await text('[data-login-reason]')).includes('session has expired'));
check('401: the rejected token is removed from the browser', (await session()) === null);

// The login expires while a page is open -> the next action goes to the login page
await b.goto(BASE + '#/login');
await typeInto('login-email', 'ana.kovac@example.com');
await typeInto('login-password', 'Customer123!');
await click('[data-login-form] [type="submit"]'); await b.waitForNavigation();
const expiredPayload = Buffer.from(JSON.stringify({ sub: 2, role: 'customer', exp: Math.floor(Date.now() / 1000) - 1 })).toString('base64url');
await ev(`localStorage.setItem('aframe.session', JSON.stringify({ token: 'eyJhbGciOiJIUzI1NiJ9.${expiredPayload}.x', user: { id: 2, first_name: 'Ana', role: 'customer' } }))`);
await typeInto('profile-phone', '+387 61 999 999');
await click('[data-profile-form] [type="submit"]');
await waitUntil(`location.hash.startsWith('#/login?expired=1')`);
await b.wait(300);
check('401: login expired while the page was open -> login page, and back to the page afterwards', (await ev('location.hash')) === '#/login?expired=1&next=%2Fprofile' && (await text('[data-login-reason]')).includes('session has expired'), await ev('location.hash'));
check('401: the header shows "Log in" again', JSON.stringify(await accountNav()) === '["Log in","Inquire"]');

// =================== Register ===================
await b.goto(BASE + '#/register');
check('register: title', (await ev('document.title')) === 'Register | A-Frame Living');
await click('[data-register-form] [type="submit"]'); await b.wait(150);
const requiredIds = ['register-first-name', 'register-last-name', 'register-email', 'register-password', 'register-password-confirm', 'register-terms'];
const errs = await Promise.all(requiredIds.map(errorOf));
check('register: empty submit flags the 6 required fields', errs.every((e) => e !== ''), JSON.stringify(errs));
check('register: phone is optional (no error when empty)', (await errorOf('register-phone')) === '');
await typeInto('register-phone', 'abc');
check('register: invalid phone rejected', (await errorOf('register-phone')).includes('valid phone'));
await typeInto('register-phone', '');
await typeInto('register-password', 'longpassword');
check('register: password without a number rejected', (await errorOf('register-password')).includes('number'));
await typeInto('register-password', '12345678');
check('register: password without a letter rejected', (await errorOf('register-password')).includes('letter'));
await typeInto('register-first-name', '<b>Amra</b>');
await typeInto('register-last-name', 'Begić');
await typeInto('register-email', 'ana.kovac@example.com'); // already registered
await typeInto('register-password', 'Secret123');
await typeInto('register-password-confirm', 'Secret124');
check('register: mismatched repeat password rejected', (await errorOf('register-password-confirm')) === 'The passwords do not match.');
await typeInto('register-password-confirm', 'Secret123');
await click('#register-terms'); await b.wait(100);
await click('[data-register-form] [type="submit"]');
await waitUntil(`document.getElementById('register-email-error').textContent !== ''`);
check('register: a used e-mail is refused by the server (409) and shown at the field', (await errorOf('register-email')).includes('already exists'), JSON.stringify({ field: await errorOf('register-email'), status: await text('[data-form-status]'), summary: await text('[data-form-summary]'), terms: await ev(`document.getElementById('register-terms').checked`) }));
await typeInto('register-email', 'amra.begic@example.com');
await click('[data-register-form] [type="submit"]'); await b.waitForNavigation();
check('register: new account is logged in and sees a welcome message', (await ev('location.hash')) === '#/profile?welcome=1' && (await visible('[data-welcome]')));
check('register: name shown as text, not HTML', (await text('[data-profile-first-name]')) === '<b>Amra</b>' && (await count('#app h1 b')) === 0);
check('register: the new account is a customer', (await session())?.user.role === 'customer' && (await text('[data-profile-role]')) === 'Customer');
check('register: no inquiries yet', await visible('[data-profile-no-inquiries]'));
await click('[data-logout]'); await b.waitForNavigation();

// =================== Admin dashboard ===================
await b.goto(BASE + '#/login');
await typeInto('login-email', 'admin@aframe-living.example');
await typeInto('login-password', 'Admin123!');
await click('[data-login-form] [type="submit"]'); await b.waitForNavigation();
check('admin: admin login goes to the dashboard', (await ev('location.hash')) === '#/admin' && (await text('#app h1')) === 'Dashboard');
check('admin: header shows Admin, My account and Log out', JSON.stringify(await accountNav()) === '["Admin","My account","Log out"]', JSON.stringify(await accountNav()));
const adminToken = (await session()).token;

const sections = await ev(`[...document.querySelectorAll('.admin-section')].map(s => s.id)`);
check('admin: one section per entity', JSON.stringify(sections) === '["admin-models","admin-packages","admin-features","admin-locations","admin-projects","admin-inquiries","admin-users","admin-faqs","admin-company"]', JSON.stringify(sections));
const users = await apiGet('/users', adminToken);
check('admin: key numbers from the API', (await text('[data-stat="models"]')) === '4' && (await text('[data-stat="projects"]')) === '14' && (await text('[data-stat="users"]')) === String(users.length));
const modelRows = await ev(`[...document.querySelectorAll('#admin-models tbody tr')].map(tr => [...tr.cells].map(td => td.textContent.trim()))`);
check('admin: models table with prices and photo counts', modelRows.length === 4 && modelRows[1][0] === 'Norway' && modelRows[1].includes('€22,000') && modelRows[1].includes('€48,000') && modelRows[1].includes('10'), JSON.stringify(modelRows[1]));
check('admin: guest inquiry marked as guest', (await text('#admin-inquiries tbody')).includes('guest'));

/** Clicks a row button, e.g. rowButton('admin-models', 'Norway', 'Edit'). */
const rowButton = (sectionId, rowText, label) => ev(`(() => {
  const row = [...document.querySelectorAll('#${sectionId} tbody tr')].find(tr => tr.cells[0].textContent.includes(${JSON.stringify(rowText)}));
  [...row.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)}).click();
})()`);
const dialogOpen = () => ev(`document.querySelector('[data-admin-dialog]').open`);
const adminStatus = () => text('[data-admin-status]');
const submitDialog = () => click('[data-admin-dialog] [data-submit]');

// Add a feature through the dialog
await click('#admin-features [data-tool]'); await b.wait(150);
check('admin: "+ Add feature" opens the form dialog', (await dialogOpen()) && (await text('[data-dialog-title]')) === 'Add a feature');
await submitDialog(); await b.wait(150);
check('admin: empty form is checked in the browser, dialog stays open', (await dialogOpen()) && (await errorOf('admin-field-name')) !== '');
await typeInto('admin-field-name', 'Fireplace');
await ev(`document.getElementById('admin-field-category').value = 'equipment'`);
await submitDialog();
await waitUntil(`document.getElementById('admin-field-name-error').textContent !== ''`);
check('admin: a duplicate name is refused by the server (409), message at the field', (await dialogOpen()) && (await errorOf('admin-field-name')).includes('already exists'), await errorOf('admin-field-name'));
await typeInto('admin-field-name', 'Sauna');
await submitDialog();
await waitUntil(`document.querySelector('[data-admin-status]').textContent === 'Feature saved.'`);
check('admin: new feature saved and listed', !(await dialogOpen()) && (await text('#admin-features tbody')).includes('Sauna'));

// An optional number may stay empty (the database default is used)
await click('#admin-faqs [data-tool]'); await b.wait(150);
await typeInto('admin-field-question', 'Is an empty position allowed?');
await typeInto('admin-field-answer', 'Yes, it is optional.');
await submitDialog();
await waitUntil(`document.querySelector('[data-admin-status]').textContent === 'Question saved.'`);
check('admin: a question without a position can be saved', !(await dialogOpen()) && (await text('#admin-faqs tbody')).includes('Is an empty position allowed?'), await text('[data-admin-dialog] [data-form-status]'));
await ev(`[...document.querySelectorAll('#admin-faqs tbody tr')].find(tr => tr.textContent.includes('Is an empty position allowed?')).querySelector('.btn--danger').click()`);
await waitUntil(`document.querySelector('[data-admin-status]').textContent === 'Question deleted.'`);

// Browser-side checks of the admin forms (Milestone 5): the same rules as in the backend.
// Every wrong value must be stopped in the browser, so no request that changes data may be sent.
await ev(`(() => { window.sentChanges = []; const original = window.fetch; window.fetch = (url, options) => {
  if (options?.method && options.method !== 'GET') window.sentChanges.push(options.method + ' ' + url);
  return original(url, options);
}; })()`);
const expectFieldError = async (name, field, value, part) => {
  await typeInto(`admin-field-${field}`, value);
  await submitDialog(); await b.wait(100);
  const message = await errorOf(`admin-field-${field}`);
  check(`admin form: ${name}`, (await dialogOpen()) && message.includes(part), message);
};
await rowButton('admin-models', 'Norway', 'Edit'); await b.wait(150);
await expectFieldError('bedrooms must be a whole number', 'bedrooms', '2.5', 'whole number');
await expectFieldError('bedrooms must be in range', 'bedrooms', '21', 'at most 20');
await expectFieldError('a typing mistake in a number is not treated as empty', 'side_room_width_m', '2-3', 'valid value');
await expectFieldError('a price cannot be negative', 'price_1', '-1', 'at least 0');
await expectFieldError('slug format', 'slug', 'Norway House', 'lowercase');
await click('[data-dialog-close]');
await rowButton('admin-models', 'Norway', 'Photos'); await waitUntil(`document.querySelector('[data-admin-dialog]').open`);
await expectFieldError('photo path must be an image in assets/images', 'file_path', '../secret.txt', 'image path');
await click('[data-dialog-close]');
await click('#admin-projects [data-tool]'); await b.wait(150);
await ev(`document.getElementById('admin-field-completed_on').value = '2999-01-01'`);
await submitDialog(); await b.wait(100);
check('admin form: a completed project cannot be in the future', (await errorOf('admin-field-completed_on')).includes('future'));
await click('[data-dialog-close]');
await click('#admin-users [data-tool]'); await b.wait(150);
await expectFieldError('user phone format', 'phone', 'abc', 'valid phone');
await expectFieldError('user password needs a number', 'password', 'longpassword', 'one number');
await expectFieldError('user e-mail format', 'email', 'nobody', 'valid email');
await click('[data-dialog-close]');
await click('#admin-faqs [data-tool]'); await b.wait(150);
await typeInto('admin-field-link_label', 'More');
await expectFieldError('a link text needs a link address', 'link_url', '', 'link address');
await expectFieldError('no javascript: links', 'link_url', 'javascript:alert(1)', 'must start with');
await expectFieldError('position has a maximum', 'sort_order', '1001', 'at most 1000');
await click('[data-dialog-close]');
check('admin form: no wrong value was sent to the API', JSON.stringify(await ev('window.sentChanges')) === '[]', JSON.stringify(await ev('window.sentChanges')));

// Delete it again (the confirm() box is answered with OK by the test helper)
await rowButton('admin-features', 'Sauna', 'Delete');
await waitUntil(`document.querySelector('[data-admin-status]').textContent === 'Feature deleted.'`);
check('admin: delete asks for confirmation first', b.dialogs.some((d) => d.includes('Delete the feature “Sauna”')));
check('admin: feature deleted', !(await text('#admin-features tbody')).includes('Sauna'));

// Edit a model: change its price
await rowButton('admin-models', 'Norway', 'Edit'); await b.wait(150);
check('admin: edit form is filled with the model', (await ev(`document.getElementById('admin-field-name').value`)) === 'Norway' && (await ev(`document.getElementById('admin-field-price_1').value`)) === '22000');
await typeInto('admin-field-price_1', '23500');
await submitDialog();
await waitUntil(`document.querySelector('[data-admin-status]').textContent.startsWith('Model “Norway” saved')`);
check('admin: new price shown in the table', (await text('#admin-models tbody')).includes('€23,500'));
check('admin: new price saved in the database', (await apiGet('/houses/norway')).prices.find((p) => p.package_code === 'roh_bau').price_eur === '23500.00');

// A model with projects cannot be deleted: the API's 409 message is shown
await rowButton('admin-models', 'Atlantic', 'Delete');
await waitUntil(`document.querySelector('[data-admin-status]').classList.contains('admin-status--error')`);
check('admin: deleting a model with projects shows the reason (409)', (await adminStatus()).includes('completed project'), await adminStatus());

// Inquiry: open it and change the status
await rowButton('admin-inquiries', '2026-10-22', 'Open'); await b.wait(150);
check('admin: inquiry dialog shows the whole message', (await text('[data-admin-dialog]')).includes('fireplace and the windows'));
await ev(`document.getElementById('admin-field-status').value = 'answered'`);
await submitDialog();
await waitUntil(`document.querySelector('[data-admin-status]').textContent === 'Inquiry status saved.'`);
check('admin: status changed in the table', (await ev(`[...document.querySelectorAll('#admin-inquiries tbody tr')].find(tr => tr.textContent.includes('2026-10-22')).querySelector('.status').textContent`)) === 'Answered');

// Package items: mark Furniture as included in Turnkey
await rowButton('admin-packages', 'Turnkey', 'Includes'); await b.wait(150);
await ev(`[...document.querySelectorAll('.admin-item-list__item')].find(li => li.textContent.includes('Furniture')).querySelector('[data-toggle-item]').click()`);
await waitUntil(`document.querySelector('[data-admin-status]').textContent === 'Item changed.'`);
check('admin: package items can be changed', (await ev(`[...document.querySelectorAll('#admin-packages tbody tr')].find(tr => tr.textContent.includes('Turnkey')).textContent.includes('6 of 6 items')`)));

// Location without coordinates: look them up (the test backend uses a fake Nominatim)
const missingBefore = await ev(`[...document.querySelectorAll('#admin-locations tbody tr')].filter(tr => tr.textContent.includes('Not found yet')).length`);
await rowButton('admin-locations', 'Bjelašnica', 'Look up');
await waitUntil(`document.querySelector('[data-admin-status]').textContent.startsWith('Coordinates found')`);
check('admin: "Look up" finds the coordinates (external API through our backend)', missingBefore === 1 && (await ev(`[...document.querySelectorAll('#admin-locations tbody tr')].filter(tr => tr.textContent.includes('Not found yet')).length`)) === 0, await adminStatus());

// Company details
await rowButton('admin-company', 'A-Frame Living', 'Edit'); await b.wait(150);
await typeInto('admin-field-phone', '+387 33 111 222');
await submitDialog();
await waitUntil(`document.querySelector('[data-admin-status]').textContent === 'Company details saved.'`);
await b.goto(BASE + '#/contact');
check('admin: changed company phone appears on the Contact page', (await text('[data-company-details]')).includes('+387 33 111 222'));

await b.goto(BASE + '#/admin?section=admin-inquiries');
const top = await ev(`Math.round(document.getElementById('admin-inquiries').getBoundingClientRect().top)`);
check('admin: ?section= scrolls to its section', top >= 0 && top < 160, `top=${top}`);
if (SHOTS) { await b.goto(BASE + '#/admin'); await b.screenshot(`${SHOTS}/d-admin-desktop.png`); }

// =================== The map (external API feature) ===================
await b.goto(BASE + '#/locations');
const leafletLoaded = await waitUntil(`!!window.L && document.querySelectorAll('[data-map] path.leaflet-interactive').length > 0`, 8000);
if (leafletLoaded) {
  check('map: one pin per place with coordinates (14 after the look-up)', (await count('[data-map] path.leaflet-interactive')) === 14, String(await count('[data-map] path.leaflet-interactive')));
  check('map: OpenStreetMap credit is shown', (await text('[data-map] .leaflet-control-attribution')).includes('OpenStreetMap'));
  check('map: no "missing coordinates" note when all places have coordinates', !(await visible('[data-map-note]')));
  await ev(`document.querySelector('[data-model-options] input[value="scandinavia"]').closest('label').click()`); await b.wait(300);
  check('map: the model filter also filters the pins', (await count('[data-map] path.leaflet-interactive')) === 1);
  await ev(`document.querySelector('[data-map] path.leaflet-interactive').dispatchEvent(new MouseEvent('click', { bubbles: true }))`); await b.wait(300);
  check('map: a pin opens a popup with the place and a link to the model', (await text('.leaflet-popup-content')).includes('Rostovo') && (await count('.leaflet-popup-content a[href="#/houses/scandinavia"]')) === 1);
  if (SHOTS) { await ev(`document.querySelector('[data-model-options] input[value=""]').closest('label').click()`); await b.wait(800); await b.screenshot(`${SHOTS}/d-locations-map-desktop.png`, false); }
} else {
  // No internet in the test environment: the page must still work and say so.
  check('map: Leaflet not reachable -> friendly note, cards still shown', (await text('[data-map-note]')).includes('could not be loaded') && (await count('.location-card')) === 14);
  console.log('NOTE  Leaflet could not be loaded (offline?) – map pin checks skipped.');
}

// =================== Mobile ===================
await b.viewport(390, 844, true);
for (const route of ['#/admin', '#/profile', '#/locations', '#/contact']) {
  await b.goto(BASE + route);
  const w = await ev('({ scroll: document.documentElement.scrollWidth, inner: innerWidth })');
  check(`mobile ${route} (logged in): no horizontal overflow`, w.scroll <= 390 && w.inner === 390, JSON.stringify(w));
  if (SHOTS) await b.screenshot(`${SHOTS}/d-${route.slice(2)}-mobile.png`);
}
await b.goto(BASE + '#/admin');
await rowButton('admin-models', 'Norway', 'Edit'); await b.wait(200);
const dialogBox = await ev(`(() => { const r = document.querySelector('[data-admin-dialog]').getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) }; })()`);
check('mobile: the form dialog fits the screen', dialogBox.left >= 0 && dialogBox.right <= 390, JSON.stringify(dialogBox));
if (SHOTS) await b.screenshot(`${SHOTS}/d-admin-dialog-mobile.png`, false);
await click('[data-dialog-close]');
await click('[data-logout]'); await b.waitForNavigation();
for (const route of ['#/login', '#/register']) {
  await b.goto(BASE + route);
  const w = await ev('({ scroll: document.documentElement.scrollWidth, inner: innerWidth })');
  check(`mobile ${route}: no horizontal overflow`, w.scroll <= 390 && w.inner === 390, JSON.stringify(w));
}

check('no JavaScript errors in console', b.errors.length === 0, b.errors.join(' | '));
await b.close();
process.exit(summary() ? 1 : 0);
