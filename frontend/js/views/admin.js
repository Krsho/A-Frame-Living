/*
 * Admin dashboard – manage every entity through the REST API (admins only).
 *
 * How this file is organised:
 *   1. initAdmin()          loads the data and draws every section
 *   2. General helpers      used by all sections:
 *        section()            a heading, an "Add" button and a table with Edit/Delete buttons
 *        openForm()           a form in the dialog, built from a list of fields
 *        run()                calls the API, shows "Saved." or the error message
 *   3. One block per entity (models, packages, features, locations, projects,
 *      inquiries, users, FAQ, company). Each block says which columns its table has,
 *      which fields its form has and which API function saves it.
 *
 * Every button sends an AJAX request through js/services/… (never fetch() directly).
 * After a change the section is loaded again from the API, so the table always shows
 * what is really in the database. The backend checks the admin role on every request.
 */

import * as houseApi from '../services/houses.js';
import * as packageApi from '../services/packages.js';
import * as projectApi from '../services/projects.js';
import * as contentApi from '../services/content.js';
import * as inquiryApi from '../services/inquiries.js';
import * as userApi from '../services/users.js';
import { getUser } from '../services/session.js';
import { escapeHtml, formatPrice, statusBadge } from '../components.js';
import {
  attachValidation, required, email, maxLength, minLength, pattern, numberBetween,
  notInFuture, requiredWith, phone, passwordRules, showServerErrors,
} from '../validation.js';
import { FAQ_CATEGORIES } from './faq.js';

const INQUIRY_STATUSES = { new: 'New', in_progress: 'In progress', answered: 'Answered', closed: 'Closed' };
const FEATURE_CATEGORIES = { room: 'Room', construction: 'Construction', equipment: 'Equipment' };

// Everything the dashboard needs while it is open (filled by the load functions).
let page = null;

export async function initAdmin({ outlet }) {
  page = {
    outlet,
    dialog: outlet.querySelector('[data-admin-dialog]'),
    status: outlet.querySelector('[data-admin-status]'),
    data: {},
  };

  outlet.querySelector('[data-dialog-close]').addEventListener('click', () => page.dialog.close());

  // Load the lists every section needs at the same time.
  await reloadAll();
}

/** Loads everything from the API and draws all sections and the key numbers. */
async function reloadAll() {
  const [houses, packages, features, locations, projects, inquiries, users, faqs, company] = await Promise.all([
    houseApi.fetchHouses({ includeInactive: true }),
    packageApi.fetchPackages(),
    contentApi.fetchFeatures(),
    projectApi.fetchLocations(),
    projectApi.fetchProjects(),
    inquiryApi.fetchInquiries(),
    userApi.fetchUsers(),
    contentApi.fetchFaqs(),
    contentApi.fetchCompany(),
  ]);
  page.data = { houses, packages, features, locations, projects, inquiries, users, faqs, company };

  renderStats();
  renderModels();
  renderPackages();
  renderFeatures();
  renderLocations();
  renderProjects();
  renderInquiries();
  renderUsers();
  renderFaqs();
  renderCompany();
}

function renderStats() {
  const { houses, projects, inquiries, users } = page.data;
  const open = inquiries.filter((i) => i.status === 'new' || i.status === 'in_progress');
  const set = (name, value) => (page.outlet.querySelector(`[data-stat="${name}"]`).textContent = value);
  set('models', houses.length);
  set('projects', projects.length);
  set('open-inquiries', open.length);
  set('users', users.length);
}

// =====================================================================
// General helpers
// =====================================================================

/**
 * Draws one dashboard section into <div data-section="name">.
 * @param {object} options
 *   name, title, intro   heading and optional explanation
 *   addLabel, onAdd      the "+ Add …" button (optional)
 *   tools                extra buttons next to "Add": [{ label, onClick }]
 *   columns              table headings
 *   rows                 [{ id, cells: [html, …], actions: [{ label, onClick, danger? }] }]
 */
function section({ name, title, intro = '', addLabel = null, onAdd = null, tools = [], columns, rows }) {
  const container = page.outlet.querySelector(`[data-section="${name}"]`);
  const id = `admin-${name}`;
  const toolButtons = [...tools, ...(addLabel ? [{ label: `+ ${addLabel}`, onClick: onAdd, primary: true }] : [])];

  container.innerHTML = `
    <section class="admin-section anchor-target" id="${id}" aria-labelledby="${id}-title">
      <div class="admin-section__header">
        <h2 class="admin-section__title" id="${id}-title">${escapeHtml(title)} <span class="admin-section__count">${rows.length}</span></h2>
        <div class="admin-section__tools">
          ${toolButtons.map((tool, i) => `<button class="btn ${tool.primary ? 'btn--primary' : 'btn--outline'} btn--sm" type="button" data-tool="${i}">${escapeHtml(tool.label)}</button>`).join('')}
        </div>
      </div>
      ${intro ? `<p class="admin-section__intro">${escapeHtml(intro)}</p>` : ''}
      <div class="table-scroll" tabindex="0" role="region" aria-label="${escapeHtml(title)}">
        <table class="data-table">
          <caption class="visually-hidden">${escapeHtml(title)}</caption>
          <thead>
            <tr>${columns.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join('')}<th scope="col"><span class="visually-hidden">Actions</span></th></tr>
          </thead>
          <tbody>
            ${rows.map((row, r) => `
              <tr data-row-id="${escapeHtml(row.id)}">
                ${row.cells.map((cell) => `<td>${cell}</td>`).join('')}
                <td class="data-table__actions">
                  ${row.actions.map((action, a) => `<button class="btn ${action.danger ? 'btn--danger' : 'btn--ghost'} btn--sm" type="button" data-row="${r}" data-action="${a}">${escapeHtml(action.label)}</button>`).join('')}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>`;

  // One click listener for the whole section ("event delegation"): it finds out
  // which button was clicked from its data-tool / data-row / data-action attributes.
  container.onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.tool !== undefined) toolButtons[Number(button.dataset.tool)].onClick();
    if (button.dataset.action !== undefined) rows[Number(button.dataset.row)].actions[Number(button.dataset.action)].onClick();
  };
}

/** Shows a short message under the dashboard heading, e.g. "Model saved." */
function announce(message, isError = false) {
  page.status.textContent = message;
  page.status.classList.toggle('admin-status--error', isError);
  page.status.hidden = false;
}

/**
 * Runs an API call (e.g. a delete), then reloads the dashboard and announces the result.
 * Errors from the API (e.g. 409 "This model has 11 completed projects…") are shown as they are.
 */
async function run(apiCall, successMessage) {
  try {
    const result = await apiCall();
    await reloadAll();
    announce(typeof successMessage === 'function' ? successMessage(result) : successMessage);
  } catch (error) {
    announce(error.message, true);
  }
}

/** Asks before deleting. window.confirm shows the browser's own Yes/No box. */
function confirmDelete(what, then) {
  if (window.confirm(`Delete ${what}? This cannot be undone.`)) then();
}

/**
 * Opens the dialog with a form built from a list of fields.
 * @param {object} options
 *   title        dialog heading
 *   fields       [{ name, label, type, required, minLength, maxLength, min, max, whole, options, help, rules }]
 *                type: text | email | tel | password | number | textarea | select | checkbox | checkboxes | date
 *                whole: true = only whole numbers; rules: extra rules from js/validation.js
 *   values       the current values (when editing), e.g. { name: 'Norway' }
 *   submitLabel  text of the save button
 *   onSubmit     async function(values) – saves through the API; throw to show an error
 *   extraHtml    optional HTML shown above the form (e.g. a list of photos)
 */
function openForm({ title, fields, values = {}, submitLabel = 'Save', onSubmit, extraHtml = '' }) {
  const body = page.dialog.querySelector('[data-dialog-body]');
  page.dialog.querySelector('[data-dialog-title]').textContent = title;

  body.innerHTML = `
    ${extraHtml}
    <form class="form admin-form" novalidate>
      <div class="notice notice--error" data-form-summary role="alert" hidden></div>
      <div class="notice notice--error" data-form-status role="alert" hidden></div>
      ${fields.map((field) => fieldHtml(field, values[field.name])).join('')}
      <div class="form__footer">
        <button class="btn btn--primary" type="submit" data-submit>${escapeHtml(submitLabel)}</button>
        <button class="btn btn--ghost" type="button" data-cancel>Cancel</button>
      </div>
    </form>`;

  const form = body.querySelector('form');
  const status = form.querySelector('[data-form-status]');
  form.querySelector('[data-cancel]').addEventListener('click', () => page.dialog.close());

  // Browser-side checks built from the field list (the backend checks everything again).
  const schema = Object.fromEntries(fields.filter((f) => f.type !== 'checkboxes').map((f) => [f.name, rulesFor(f)]));

  attachValidation(form, schema, {
    summary: form.querySelector('[data-form-summary]'),
    async onValid() {
      status.hidden = true;
      const submit = form.querySelector('[data-submit]');
      submit.disabled = true;
      try {
        await onSubmit(readForm(form, fields));
        page.dialog.close();
      } catch (error) {
        if (!([400, 409].includes(error.status) && showServerErrors(form, error.details))) {
          status.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
          status.hidden = false;
        }
      } finally {
        submit.disabled = false;
      }
    },
  });

  page.dialog.showModal();
  form.querySelector('input, select, textarea')?.focus();
  return body;
}

function rulesFor(field) {
  const rules = [];
  if (field.required) rules.push(required(`Please fill in “${field.label}”.`));
  if (field.type === 'email') rules.push(email());
  if (field.maxLength) rules.push(maxLength(field.maxLength));
  if (field.minLength) rules.push(minLength(field.minLength));
  if (field.type === 'number') rules.push(numberBetween(field.min, field.max, field.whole));
  if (field.pattern) rules.push(pattern(field.pattern, field.patternMessage));
  return [...rules, ...(field.rules ?? [])];
}

function fieldHtml(field, value) {
  const id = `admin-field-${field.name}`;
  const describedBy = `${field.help ? `${id}-hint ` : ''}${id}-error`;
  const common = `id="${id}" name="${field.name}" aria-describedby="${describedBy}" ${field.required ? 'required' : ''}`;
  const current = value ?? '';
  let input;

  switch (field.type) {
    case 'textarea':
      input = `<textarea class="input input--textarea" rows="4" ${common} ${field.maxLength ? `maxlength="${field.maxLength}"` : ''}>${escapeHtml(current)}</textarea>`;
      break;
    case 'select':
      input = `<select class="input" ${common}>
        ${field.required ? '' : '<option value="">—</option>'}
        ${field.options.map((o) => `<option value="${escapeHtml(o.value)}" ${String(o.value) === String(current) ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
      </select>`;
      break;
    case 'checkbox':
      return `
        <div class="form-field">
          <label class="checkbox" for="${id}">
            <input type="checkbox" id="${id}" name="${field.name}" ${value ? 'checked' : ''}>
            <span>${escapeHtml(field.label)}</span>
          </label>
          <p class="field-error" id="${id}-error"></p>
        </div>`;
    case 'checkboxes': {
      const chosen = new Set((value ?? []).map(String));
      return `
        <fieldset class="form-field admin-form__checkboxes">
          <legend class="form-field__label">${escapeHtml(field.label)}</legend>
          ${field.options.map((o, i) => `
            <label class="checkbox" for="${id}-${i}">
              <input type="checkbox" id="${id}-${i}" name="${field.name}" value="${escapeHtml(o.value)}" ${chosen.has(String(o.value)) ? 'checked' : ''}>
              <span>${escapeHtml(o.label)}</span>
            </label>`).join('')}
        </fieldset>`;
    }
    default: {
      const extra = field.type === 'number'
        ? `step="${field.whole ? 1 : 'any'}" ${field.min !== undefined ? `min="${field.min}"` : ''} ${field.max !== undefined ? `max="${field.max}"` : ''} inputmode="decimal"`
        : `${field.maxLength ? `maxlength="${field.maxLength}"` : ''} ${field.type === 'password' ? 'autocomplete="new-password"' : ''}`;
      input = `<input class="input" type="${field.type ?? 'text'}" value="${escapeHtml(current)}" ${common} ${extra}>`;
    }
  }

  return `
    <div class="form-field">
      <label class="form-field__label" for="${id}">${escapeHtml(field.label)}${field.required ? '' : ' <span class="text-muted">(optional)</span>'}</label>
      ${input}
      ${field.help ? `<p class="form-field__hint" id="${id}-hint">${escapeHtml(field.help)}</p>` : ''}
      <p class="field-error" id="${id}-error"></p>
    </div>`;
}

/**
 * Reads the form into an object for the API:
 * numbers become numbers, checkboxes true/false, a list of ticked boxes an array,
 * and an empty optional field becomes null ("no value").
 */
function readForm(form, fields) {
  const values = {};
  for (const field of fields) {
    if (field.type === 'checkboxes') {
      values[field.name] = [...form.querySelectorAll(`input[name="${field.name}"]:checked`)].map((box) => Number(box.value));
      continue;
    }
    const element = form.elements.namedItem(field.name);
    if (field.type === 'checkbox') {
      values[field.name] = element.checked;
    } else if (element.value.trim() === '') {
      values[field.name] = null;
    } else if (field.type === 'number' || field.numeric) {
      values[field.name] = Number(element.value);
    } else {
      values[field.name] = element.value.trim();
    }
  }
  return values;
}

/** Keeps only the given keys of an object, e.g. pick(values, ['name']). */
function pick(values, keys) {
  return Object.fromEntries(keys.filter((key) => key in values).map((key) => [key, values[key]]));
}

const yesNo = (value) => (value ? 'Yes' : '<span class="text-muted">No</span>');

// =====================================================================
// House models (with prices, features and photos)
// =====================================================================

const MODEL_FIELDS = [
  { name: 'name', label: 'Name', required: true, maxLength: 100 },
  { name: 'slug', label: 'Slug (used in the address, e.g. norway)', required: true, maxLength: 60, pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/, patternMessage: 'Use lowercase letters, digits and dashes.' },
  { name: 'summary', label: 'Summary', type: 'textarea', maxLength: 2000 },
  { name: 'area_m2', label: 'Living area (m²)', type: 'number', required: true, min: 1, max: 9999.99 },
  { name: 'bedrooms', label: 'Bedrooms', type: 'number', required: true, min: 0, max: 20, whole: true },
  { name: 'bathrooms', label: 'Bathrooms', type: 'number', required: true, min: 0, max: 20, whole: true },
  { name: 'footprint_width_m', label: 'Footprint width (m)', type: 'number', required: true, min: 0.5, max: 9999.99 },
  { name: 'footprint_length_m', label: 'Footprint length (m)', type: 'number', required: true, min: 0.5, max: 9999.99 },
  { name: 'side_room_width_m', label: 'Side room width (m)', type: 'number', min: 0.5, max: 9999.99 },
  { name: 'side_room_length_m', label: 'Side room length (m)', type: 'number', min: 0.5, max: 9999.99 },
  { name: 'height_m', label: 'Height (m)', type: 'number', required: true, min: 0.5, max: 9999.99 },
  { name: 'is_active', label: 'Visible on the website', type: 'checkbox' },
];

function renderModels() {
  const { houses, packages } = page.data;
  section({
    name: 'models',
    title: 'House models',
    addLabel: 'Add model',
    onAdd: () => editModel(null),
    columns: ['Model', 'Area', 'Bed / bath', ...packages.map((p) => p.name), 'Photos', 'Visible'],
    rows: houses.map((house) => ({
      id: house.id,
      cells: [
        `<a href="#/houses/${encodeURIComponent(house.slug)}">${escapeHtml(house.name)}</a>`,
        `${house.area} m²`,
        `${house.bedrooms} / ${house.bathrooms}`,
        ...packages.map((p) => (house.prices[p.key] !== undefined ? formatPrice(house.prices[p.key]) : '<span class="text-muted">—</span>')),
        house.imageCount,
        yesNo(house.isActive),
      ],
      actions: [
        { label: 'Edit', onClick: () => editModel(house) },
        { label: 'Photos', onClick: () => managePhotos(house) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete(`the model “${house.name}”`, () => run(() => houseApi.deleteHouse(house.id), 'Model deleted.')) },
      ],
    })),
  });
}

/** The model form also contains its prices (one field per package) and its features. */
function editModel(house) {
  const { packages, features } = page.data;
  const priceFields = packages.map((p) => ({ name: `price_${p.id}`, label: `Price ${p.name} (EUR)`, type: 'number', min: 0, max: 99999999.99 }));
  const featureField = {
    name: 'feature_ids',
    label: 'Rooms and features',
    type: 'checkboxes',
    options: features.map((f) => ({ value: f.id, label: `${f.name} (${FEATURE_CATEGORIES[f.category] ?? f.category})` })),
  };

  const values = house
    ? {
      ...house.raw,
      is_active: house.isActive,
      feature_ids: house.featureIds,
      ...Object.fromEntries(packages.map((p) => [`price_${p.id}`, house.prices[p.key]])),
    }
    : { is_active: true };

  openForm({
    title: house ? `Edit ${house.name}` : 'Add a model',
    fields: [...MODEL_FIELDS, ...priceFields, featureField],
    values,
    onSubmit: async (form) => {
      const modelData = pick(form, MODEL_FIELDS.map((f) => f.name));
      const saved = house ? await houseApi.updateHouse(house.id, modelData) : await houseApi.createHouse(modelData);

      // Prices: set the ones that are filled in, remove the ones that were emptied.
      for (const pkg of packages) {
        const price = form[`price_${pkg.id}`];
        if (price !== null) {
          await houseApi.setPrice(saved.id, pkg.id, price);
        } else if (house && house.prices[pkg.key] !== undefined) {
          await houseApi.deletePrice(saved.id, pkg.id);
        }
      }

      // Features: add the newly ticked ones, remove the unticked ones.
      const before = new Set(house?.featureIds ?? []);
      const after = new Set(form.feature_ids);
      for (const id of after) if (!before.has(id)) await houseApi.addFeature(saved.id, id);
      for (const id of before) if (!after.has(id)) await houseApi.removeFeature(saved.id, id);

      await reloadAll();
      announce(`Model “${saved.name}” saved.`);
    },
  });
}

/** Photos of a model: a list with "Main photo" / "Delete", and a form to add one. */
async function managePhotos(house) {
  let photos;
  try {
    photos = await houseApi.fetchImages(house.id);
  } catch (error) {
    announce(error.message, true);
    return;
  }
  const list = photos.length
    ? `<ul class="admin-photo-list">
        ${photos.map((photo) => `
          <li class="admin-photo-list__item">
            <img src="${escapeHtml(photo.file_path)}" alt="" loading="lazy" data-placeholder>
            <span class="admin-photo-list__text">
              <strong>${photo.sort_order === 0 ? 'Main photo' : `#${photo.sort_order}`}</strong>
              ${escapeHtml(photo.alt_text)}<br><span class="text-muted">${escapeHtml(photo.file_path)}</span>
            </span>
            <span class="admin-photo-list__actions">
              ${photo.sort_order === 0 ? '' : `<button class="btn btn--ghost btn--sm" type="button" data-main-photo="${photo.id}">Make main</button>`}
              <button class="btn btn--danger btn--sm" type="button" data-delete-photo="${photo.id}">Delete</button>
            </span>
          </li>`).join('')}
      </ul>`
    : '<p class="text-muted">This model has no photos yet.</p>';

  const body = openForm({
    title: `Photos of ${house.name}`,
    extraHtml: `${list}<h3 class="admin-form__subtitle">Add a photo</h3>`,
    fields: [
      {
        name: 'file_path',
        label: 'File path',
        required: true,
        maxLength: 255,
        pattern: /^assets\/images\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\.(jpe?g|png|webp)$/i,
        patternMessage: 'Please enter an image path such as assets/images/norway/norway1.JPG.',
        help: 'The file must already be in frontend/assets/images/, e.g. assets/images/norway/norway1.JPG',
      },
      { name: 'alt_text', label: 'Description (alt text)', required: true, maxLength: 255 },
      { name: 'sort_order', label: 'Position (0 = main photo)', type: 'number', min: 0, max: 1000, whole: true },
    ],
    values: { file_path: `assets/images/${house.slug}/`, sort_order: photos.length ? Math.max(...photos.map((p) => p.sort_order)) + 1 : 0 },
    submitLabel: 'Add photo',
    onSubmit: async (form) => {
      await houseApi.addImage(house.id, form);
      await reloadAll();
      announce('Photo added.');
    },
  });

  body.querySelector('.admin-photo-list')?.addEventListener('click', async (event) => {
    const mainId = event.target.closest('[data-main-photo]')?.dataset.mainPhoto;
    const deleteId = event.target.closest('[data-delete-photo]')?.dataset.deletePhoto;
    if (!mainId && !deleteId) return;
    page.dialog.close();
    if (mainId) {
      // The current main photo moves to the end, the chosen one becomes position 0.
      const current = photos.find((p) => p.sort_order === 0);
      const last = Math.max(...photos.map((p) => p.sort_order)) + 1;
      await run(async () => {
        if (current) await houseApi.updateImage(current.id, { sort_order: last });
        await houseApi.updateImage(Number(mainId), { sort_order: 0 });
      }, 'Main photo changed.');
    } else {
      confirmDelete('this photo (the file stays on the server)', () => run(() => houseApi.deleteImage(Number(deleteId)), 'Photo deleted.'));
    }
  });
}

// =====================================================================
// Packages (with what they include)
// =====================================================================

const PACKAGE_FIELDS = [
  { name: 'name', label: 'Name', required: true, maxLength: 60 },
  { name: 'code', label: 'Code (e.g. roh_bau)', required: true, maxLength: 30, pattern: /^[a-z][a-z0-9_]*$/, patternMessage: 'Use lowercase letters, digits and _.' },
  { name: 'description', label: 'Description', type: 'textarea', maxLength: 2000 },
];

function renderPackages() {
  section({
    name: 'packages',
    title: 'Packages',
    intro: 'A package with prices cannot be deleted. "Includes" is the "who does what" table on the How to buy page.',
    addLabel: 'Add package',
    onAdd: () => editPackage(null),
    columns: ['Package', 'Code', 'Description', 'Includes'],
    rows: page.data.packages.map((pkg) => ({
      id: pkg.id,
      cells: [
        escapeHtml(pkg.name),
        `<code>${escapeHtml(pkg.code)}</code>`,
        escapeHtml(pkg.description),
        `${pkg.items.filter((i) => i.included).length} of ${pkg.items.length} items`,
      ],
      actions: [
        { label: 'Edit', onClick: () => editPackage(pkg) },
        { label: 'Includes', onClick: () => managePackageItems(pkg) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete(`the package “${pkg.name}”`, () => run(() => packageApi.deletePackage(pkg.id), 'Package deleted.')) },
      ],
    })),
  });
}

function editPackage(pkg) {
  openForm({
    title: pkg ? `Edit ${pkg.name}` : 'Add a package',
    fields: PACKAGE_FIELDS,
    values: pkg ?? {},
    onSubmit: async (form) => {
      await (pkg ? packageApi.updatePackage(pkg.id, form) : packageApi.createPackage(form));
      await reloadAll();
      announce('Package saved.');
    },
  });
}

function managePackageItems(pkg) {
  const list = pkg.items.length
    ? `<ul class="admin-item-list">
        ${pkg.items.map((item) => `
          <li class="admin-item-list__item">
            <span>${item.included ? '✓' : '—'} ${escapeHtml(item.item)}</span>
            <span>
              <button class="btn btn--ghost btn--sm" type="button" data-toggle-item="${item.id}" data-included="${item.included ? 1 : 0}">${item.included ? 'Mark as not included' : 'Mark as included'}</button>
              <button class="btn btn--danger btn--sm" type="button" data-delete-item="${item.id}">Delete</button>
            </span>
          </li>`).join('')}
      </ul>`
    : '<p class="text-muted">No items yet.</p>';

  const body = openForm({
    title: `What ${pkg.name} includes`,
    extraHtml: `${list}<h3 class="admin-form__subtitle">Add an item</h3>`,
    fields: [
      { name: 'item', label: 'Item, e.g. "Kitchen"', required: true, maxLength: 100 },
      { name: 'is_included', label: 'Included in this package (done by us)', type: 'checkbox' },
    ],
    values: { is_included: true },
    submitLabel: 'Add item',
    onSubmit: async (form) => {
      await packageApi.addPackageItem(pkg.id, { ...form, sort_order: pkg.items.length + 1 });
      await reloadAll();
      announce('Item added.');
    },
  });

  body.querySelector('.admin-item-list')?.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-toggle-item]');
    const remove = event.target.closest('[data-delete-item]');
    if (toggle) {
      page.dialog.close();
      run(() => packageApi.updatePackageItem(Number(toggle.dataset.toggleItem), { is_included: toggle.dataset.included !== '1' }), 'Item changed.');
    } else if (remove) {
      page.dialog.close();
      confirmDelete('this item', () => run(() => packageApi.deletePackageItem(Number(remove.dataset.deleteItem)), 'Item deleted.'));
    }
  });
}

// =====================================================================
// Features
// =====================================================================

const FEATURE_FIELDS = [
  { name: 'name', label: 'Name', required: true, maxLength: 100 },
  { name: 'category', label: 'Category', type: 'select', required: true, options: Object.entries(FEATURE_CATEGORIES).map(([value, label]) => ({ value, label })) },
];

function renderFeatures() {
  section({
    name: 'features',
    title: 'Rooms and features',
    intro: 'Rooms are listed for every model; construction and equipment features appear as filters on the Models page. Deleting one also removes it from every model.',
    addLabel: 'Add feature',
    onAdd: () => editFeature(null),
    columns: ['Name', 'Category'],
    rows: page.data.features.map((feature) => ({
      id: feature.id,
      cells: [escapeHtml(feature.name), escapeHtml(FEATURE_CATEGORIES[feature.category] ?? feature.category)],
      actions: [
        { label: 'Edit', onClick: () => editFeature(feature) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete(`the feature “${feature.name}”`, () => run(() => contentApi.deleteFeature(feature.id), 'Feature deleted.')) },
      ],
    })),
  });
}

function editFeature(feature) {
  openForm({
    title: feature ? `Edit ${feature.name}` : 'Add a feature',
    fields: FEATURE_FIELDS,
    values: feature ?? {},
    onSubmit: async (form) => {
      await (feature ? contentApi.updateFeature(feature.id, form) : contentApi.createFeature(form));
      await reloadAll();
      announce('Feature saved.');
    },
  });
}

// =====================================================================
// Locations (coordinates from OpenStreetMap Nominatim – the external API)
// =====================================================================

const LOCATION_FIELDS = [
  { name: 'city', label: 'City / place', required: true, maxLength: 100 },
  { name: 'region', label: 'Region', maxLength: 100 },
  { name: 'country', label: 'Country', required: true, maxLength: 100 },
];

function renderLocations() {
  const missing = page.data.locations.filter((l) => l.latitude === null).length;
  section({
    name: 'locations',
    title: 'Locations',
    intro: 'When a location is saved, the server looks up its map coordinates with OpenStreetMap Nominatim (at most one request per second). A location with projects cannot be deleted.',
    addLabel: 'Add location',
    onAdd: () => editLocation(null),
    tools: missing ? [{ label: `Look up ${missing} missing coordinates`, onClick: geocodeMissing }] : [],
    columns: ['City', 'Region', 'Country', 'Coordinates'],
    rows: page.data.locations.map((location) => ({
      id: location.id,
      cells: [
        escapeHtml(location.city),
        escapeHtml(location.region ?? '—'),
        escapeHtml(location.country),
        location.latitude !== null
          ? `${Number(location.latitude).toFixed(4)}, ${Number(location.longitude).toFixed(4)}`
          : '<span class="text-muted">Not found yet</span>',
      ],
      actions: [
        { label: 'Edit', onClick: () => editLocation(location) },
        { label: 'Look up', onClick: () => run(() => projectApi.geocodeLocation(location.id), (result) => result.geocoding.message) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete(`the location “${location.city}”`, () => run(() => projectApi.deleteLocation(location.id), 'Location deleted.')) },
      ],
    })),
  });
}

function editLocation(location) {
  openForm({
    title: location ? `Edit ${location.city}` : 'Add a location',
    fields: LOCATION_FIELDS,
    values: location ?? { country: 'Bosnia and Herzegovina' },
    onSubmit: async (form) => {
      const saved = location ? await projectApi.updateLocation(location.id, form) : await projectApi.createLocation(form);
      await reloadAll();
      // e.g. "Location saved. Coordinates found: Kupres, …" or "…saved without coordinates…"
      announce(`Location saved. ${saved.geocoding?.status === 'skipped' ? '' : saved.geocoding?.message ?? ''}`, saved.geocoding?.status === 'failed');
    },
  });
}

async function geocodeMissing() {
  announce('Looking up coordinates… (one place per second)');
  await run(() => projectApi.geocodeMissingLocations(), (r) => `Coordinates: ${r.found} found, ${r.not_found} not found, ${r.failed} failed.`);
}

// =====================================================================
// Projects
// =====================================================================

function renderProjects() {
  section({
    name: 'projects',
    title: 'Completed projects',
    addLabel: 'Add project',
    onAdd: () => editProject(null),
    columns: ['Model', 'Location', 'Setting', 'Completed'],
    rows: page.data.projects.map((project) => ({
      id: project.id,
      cells: [
        escapeHtml(project.model_name),
        escapeHtml(project.city),
        escapeHtml(project.setting ?? '—'),
        escapeHtml(project.completed_on ?? '—'),
      ],
      actions: [
        { label: 'Edit', onClick: () => editProject(project) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete(`the project in ${project.city}`, () => run(() => projectApi.deleteProject(project.id), 'Project deleted.')) },
      ],
    })),
  });
}

function editProject(project) {
  const { houses, locations } = page.data;
  openForm({
    title: project ? `Edit the project in ${project.city}` : 'Add a project',
    fields: [
      { name: 'model_id', label: 'Model', type: 'select', required: true, numeric: true, options: houses.map((h) => ({ value: h.id, label: h.name })) },
      { name: 'location_id', label: 'Location', type: 'select', required: true, numeric: true, options: locations.map((l) => ({ value: l.id, label: l.city })), help: 'A new place? Add it under Locations first.' },
      { name: 'setting', label: 'Setting (e.g. Mountain)', maxLength: 60 },
      { name: 'completed_on', label: 'Completed on', type: 'date', rules: [notInFuture()] },
    ],
    values: project ?? {},
    onSubmit: async (form) => {
      await (project ? projectApi.updateProject(project.id, form) : projectApi.createProject(form));
      await reloadAll();
      announce('Project saved.');
    },
  });
}

// =====================================================================
// Inquiries
// =====================================================================

function renderInquiries() {
  section({
    name: 'inquiries',
    title: 'Inquiries',
    columns: ['Date', 'From', 'Subject', 'Model', 'Status'],
    rows: page.data.inquiries.map((inquiry) => ({
      id: inquiry.id,
      cells: [
        escapeHtml(inquiry.created_at.slice(0, 10)),
        `${escapeHtml(inquiry.name)}<br><span class="text-muted">${escapeHtml(inquiry.email)}${inquiry.user_id ? '' : ' · guest'}</span>`,
        escapeHtml(inquiry.subject),
        escapeHtml(inquiry.model_name ?? '—'),
        statusBadge(inquiry.status),
      ],
      actions: [
        { label: 'Open', onClick: () => openInquiry(inquiry) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete(`the inquiry “${inquiry.subject}”`, () => run(() => inquiryApi.deleteInquiry(inquiry.id), 'Inquiry deleted.')) },
      ],
    })),
  });
}

/** Shows the whole message and lets the admin change the status. */
function openInquiry(inquiry) {
  openForm({
    title: inquiry.subject,
    extraHtml: `
      <dl class="admin-inquiry">
        <div><dt>From</dt><dd>${escapeHtml(inquiry.name)} (<a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a>)${inquiry.user_id ? '' : ' – guest'}</dd></div>
        <div><dt>Sent</dt><dd>${escapeHtml(inquiry.created_at)}</dd></div>
        <div><dt>Model</dt><dd>${escapeHtml(inquiry.model_name ?? '—')}</dd></div>
        <div><dt>Message</dt><dd class="admin-inquiry__message">${escapeHtml(inquiry.message)}</dd></div>
      </dl>`,
    fields: [
      { name: 'status', label: 'Status', type: 'select', required: true, options: Object.entries(INQUIRY_STATUSES).map(([value, label]) => ({ value, label })) },
    ],
    values: { status: inquiry.status },
    submitLabel: 'Save status',
    onSubmit: async (form) => {
      await inquiryApi.updateInquiry(inquiry.id, { status: form.status });
      await reloadAll();
      announce('Inquiry status saved.');
    },
  });
}

// =====================================================================
// Users
// =====================================================================

function renderUsers() {
  const me = getUser();
  section({
    name: 'users',
    title: 'Users',
    intro: 'The last admin account cannot be deleted or made a customer.',
    addLabel: 'Add user',
    onAdd: () => editUser(null),
    columns: ['Name', 'Email', 'Role', 'Registered'],
    rows: page.data.users.map((user) => ({
      id: user.id,
      cells: [
        `${escapeHtml(user.first_name)} ${escapeHtml(user.last_name)}${user.id === me?.id ? ' <span class="text-muted">(you)</span>' : ''}`,
        escapeHtml(user.email),
        `<span class="role role--${escapeHtml(user.role)}">${user.role === 'admin' ? 'Admin' : 'Customer'}</span>`,
        escapeHtml(user.created_at.slice(0, 10)),
      ],
      actions: [
        { label: 'Edit', onClick: () => editUser(user) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete(`the account of ${user.first_name} ${user.last_name} (their inquiries are kept)`, () => run(() => userApi.deleteUser(user.id), 'User deleted.')) },
      ],
    })),
  });
}

function editUser(user) {
  openForm({
    title: user ? `Edit ${user.first_name} ${user.last_name}` : 'Add a user',
    fields: [
      { name: 'first_name', label: 'First name', required: true, maxLength: 60 },
      { name: 'last_name', label: 'Last name', required: true, maxLength: 60 },
      { name: 'email', label: 'Email', type: 'email', required: true, maxLength: 150 },
      { name: 'phone', label: 'Phone', type: 'tel', maxLength: 20, rules: [phone(20)] },
      { name: 'role', label: 'Role', type: 'select', required: true, options: [{ value: 'customer', label: 'Customer' }, { value: 'admin', label: 'Admin' }] },
      {
        name: 'password',
        label: user ? 'New password (leave empty to keep it)' : 'Password',
        type: 'password',
        required: !user,
        maxLength: 72,
        rules: passwordRules(),
        help: 'At least 8 characters with a letter and a number.',
      },
    ],
    values: user ?? { role: 'customer' },
    onSubmit: async (form) => {
      const data = { ...form };
      if (!data.password) delete data.password; // empty = keep the old password
      await (user ? userApi.updateUser(user.id, data) : userApi.createUser(data));
      await reloadAll();
      announce('User saved.');
    },
  });
}

// =====================================================================
// FAQ
// =====================================================================

function renderFaqs() {
  section({
    name: 'faqs',
    title: 'FAQ',
    addLabel: 'Add question',
    onAdd: () => editFaq(null),
    columns: ['Category', 'Question', 'Position'],
    rows: page.data.faqs.map((faq) => ({
      id: faq.id,
      cells: [escapeHtml(FAQ_CATEGORIES[faq.category] ?? faq.category), escapeHtml(faq.question), faq.sort_order],
      actions: [
        { label: 'Edit', onClick: () => editFaq(faq) },
        { label: 'Delete', danger: true, onClick: () => confirmDelete('this question', () => run(() => contentApi.deleteFaq(faq.id), 'Question deleted.')) },
      ],
    })),
  });
}

function editFaq(faq) {
  openForm({
    title: faq ? 'Edit question' : 'Add a question',
    fields: [
      { name: 'category', label: 'Category', type: 'select', required: true, options: Object.entries(FAQ_CATEGORIES).map(([value, label]) => ({ value, label })) },
      { name: 'question', label: 'Question', required: true, minLength: 5, maxLength: 255 },
      { name: 'answer', label: 'Answer', type: 'textarea', required: true, minLength: 5, maxLength: 5000 },
      { name: 'link_label', label: 'Link text', maxLength: 100, rules: [requiredWith('link_url', 'Please also fill in the link text.')] },
      {
        name: 'link_url',
        label: 'Link address',
        maxLength: 255,
        pattern: /^(#\/|https?:\/\/)\S*$/,
        patternMessage: 'The address must start with #/ or https://.',
        rules: [requiredWith('link_label', 'Please also fill in the link address.')],
        help: 'A page of this site such as #/contact, or a full https:// address. Fill in both link fields or neither.',
      },
      { name: 'sort_order', label: 'Position in the category', type: 'number', min: 0, max: 1000, whole: true },
    ],
    values: faq ?? {},
    onSubmit: async (form) => {
      await (faq ? contentApi.updateFaq(faq.id, form) : contentApi.createFaq(form));
      await reloadAll();
      announce('Question saved.');
    },
  });
}

// =====================================================================
// Company contact details (one record)
// =====================================================================

function renderCompany() {
  const company = page.data.company;
  section({
    name: 'company',
    title: 'Company contact details',
    intro: 'Shown on the Contact page.',
    columns: ['Name', 'Email', 'Phone', 'Office', 'Opening hours'],
    rows: [{
      id: 1,
      cells: [
        escapeHtml(company.name),
        escapeHtml(company.email),
        escapeHtml(company.phone),
        `${escapeHtml(company.city)}, ${escapeHtml(company.country)}`,
        `Mon–Fri ${escapeHtml(company.hours_weekdays ?? 'closed')}<br>Sat ${escapeHtml(company.hours_saturday ?? 'closed')}`,
      ],
      actions: [{ label: 'Edit', onClick: editCompany }],
    }],
  });
}

function editCompany() {
  openForm({
    title: 'Edit the company details',
    fields: [
      { name: 'name', label: 'Company name', required: true, maxLength: 100 },
      { name: 'email', label: 'Email', type: 'email', required: true, maxLength: 150 },
      { name: 'phone', label: 'Phone', type: 'tel', required: true, maxLength: 30, rules: [phone(30)] },
      { name: 'city', label: 'City', required: true, maxLength: 100 },
      { name: 'country', label: 'Country', required: true, maxLength: 100 },
      { name: 'hours_weekdays', label: 'Opening hours Monday – Friday', maxLength: 60, help: 'e.g. 8:00 – 16:00; leave empty if closed' },
      { name: 'hours_saturday', label: 'Opening hours Saturday', maxLength: 60 },
    ],
    values: page.data.company,
    onSubmit: async (form) => {
      await contentApi.updateCompany(form);
      await reloadAll();
      announce('Company details saved.');
    },
  });
}
