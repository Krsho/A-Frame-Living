/*
 * Entry point of the frontend.
 * Registers all routes, sets up the header navigation (which depends on who is
 * logged in), loads the footer links and starts the router.
 */

import { startRouter } from './router.js';
import { handleImageError, escapeHtml } from './components.js';
import { getUser, isLoggedIn, isAdmin, onSessionChange } from './services/session.js';
import { logout } from './services/auth.js';
import { fetchHouses } from './services/houses.js';
import { initHome } from './views/home.js';
import { initCatalogue } from './views/catalogue.js';
import { initHouseDetail } from './views/house-detail.js';
import { initLocations } from './views/locations.js';
import { initHowToBuy } from './views/how-to-buy.js';
import { initFaq } from './views/faq.js';
import { initContact } from './views/contact.js';
import { initLogin, initRegister } from './views/auth.js';
import { initProfile } from './views/profile.js';
import { initAdmin } from './views/admin.js';

// access: who may open the page – 'user' = any logged-in user, 'admin' = admins only.
// (The backend checks the same rules again on every API request; this only keeps
// visitors away from pages they cannot use.)
const routes = [
  { path: '/', view: 'home', init: initHome },
  { path: '/houses', view: 'houses', title: 'Models', init: initCatalogue },
  { path: '/houses/:slug', view: 'house-detail', title: 'Model', init: initHouseDetail },
  { path: '/locations', view: 'locations', title: 'Locations', init: initLocations },
  { path: '/how-to-buy', view: 'how-to-buy', title: 'How to buy', init: initHowToBuy },
  { path: '/faq', view: 'faq', title: 'FAQ', init: initFaq },
  { path: '/contact', view: 'contact', title: 'Contact', init: initContact },
  { path: '/login', view: 'login', title: 'Log in', init: initLogin },
  { path: '/register', view: 'register', title: 'Register', init: initRegister },
  { path: '/profile', view: 'profile', title: 'My account', init: initProfile, access: 'user' },
  { path: '/admin', view: 'admin', title: 'Admin dashboard', init: initAdmin, access: 'admin' },
];

const notFound = { view: 'not-found', title: 'Page not found' };
const forbidden = { view: 'forbidden', title: 'No access' };

/** Asked by the router before a page opens. */
function checkAccess(route, { path, query }) {
  if (!route.access) return {};
  if (!isLoggedIn()) {
    // Not logged in: go to the login page and come back here afterwards.
    const current = path + (query.toString() ? `?${query}` : '');
    return { redirect: `#/login?next=${encodeURIComponent(current)}` };
  }
  if (route.access === 'admin' && !isAdmin()) return { forbidden: true };
  return {};
}

// ---------- Header ----------

const navToggle = document.querySelector('[data-nav-toggle]');
const siteNav = document.getElementById('site-nav');

function setMenuOpen(isOpen) {
  navToggle.setAttribute('aria-expanded', String(isOpen));
  siteNav.classList.toggle('is-open', isOpen);
}

navToggle.addEventListener('click', () => {
  setMenuOpen(navToggle.getAttribute('aria-expanded') !== 'true');
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenuOpen(false);
});

// Close the mobile menu when a link in it is tapped – also when it is the
// current page, where the URL does not change and no navigation happens.
siteNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenuOpen(false);
});

/** The buttons on the right of the header: depend on who is logged in. */
function renderAccountNav() {
  const container = document.querySelector('[data-account-nav]');
  const user = getUser();
  const inquire = '<a class="btn btn--primary btn--sm" href="#/contact">Inquire</a>';

  if (!user) {
    container.innerHTML = `<a class="btn btn--ghost btn--sm" href="#/login" data-nav="login">Log in</a>${inquire}`;
    return;
  }
  // Admins get a link to the dashboard; customers keep the "Inquire" button.
  container.innerHTML = `
    ${user.role === 'admin' ? '<a class="btn btn--ghost btn--sm" href="#/admin" data-nav="admin">Admin</a>' : ''}
    <a class="btn btn--ghost btn--sm" href="#/profile" data-nav="profile"
      title="Logged in as ${escapeHtml(user.email)}">My account</a>
    <button class="btn btn--ghost btn--sm" type="button" data-logout>Log out</button>
    ${user.role === 'admin' ? '' : inquire}`;
}

document.querySelector('[data-account-nav]').addEventListener('click', (event) => {
  if (!event.target.closest('[data-logout]')) return;
  logout();
  setMenuOpen(false);
  location.hash = '#/';
});

// Highlight the nav link of the current section, e.g. "#/houses/norway" -> "houses".
function updateActiveNav({ segments }) {
  const section = segments[0] ?? 'home';
  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.dataset.nav === section) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
  setMenuOpen(false);
}

// ---------- Footer: model links from the API ----------

async function renderFooterModels() {
  const list = document.querySelector('[data-footer-models]');
  try {
    const houses = await fetchHouses();
    list.innerHTML = houses
      .map((house) => `<li><a href="#/houses/${encodeURIComponent(house.slug)}">${escapeHtml(house.name)}</a></li>`)
      .join('');
  } catch {
    list.innerHTML = '<li><a href="#/houses">All models</a></li>'; // the API is not reachable
  }
}

// ---------- Start ----------

// The skip link focuses <main> directly so it does not change the route.
document.querySelector('[data-skip-link]').addEventListener('click', (event) => {
  event.preventDefault();
  document.getElementById('app').focus();
});

// Image "error" events do not bubble, so listen in the capture phase.
document.addEventListener('error', handleImageError, true);

document.querySelector('[data-year]').textContent = new Date().getFullYear();

renderAccountNav();
renderFooterModels();

const router = startRouter({
  outlet: document.getElementById('app'),
  routes,
  notFound,
  forbidden,
  siteName: 'A-Frame Living',
  onNavigate: updateActiveNav,
  beforeEnter: checkAccess,
});

// Logging in or out changes the header. After logging out on a protected page
// (Profile, Admin), the page is checked again, so the visitor is sent to the login page.
onSessionChange((user) => {
  renderAccountNav();
  const current = location.hash.replace(/^#/, '');
  if (!user && (current.startsWith('/profile') || current.startsWith('/admin'))) router.refresh();
});
