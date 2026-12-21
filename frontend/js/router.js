/*
 * A small hash-based router for the single-page application.
 *
 * URLs look like  index.html#/houses/norway?ref=home
 * Only the part after "#" changes when the user clicks a link, so the
 * browser never reloads the page. On every change we:
 *   1. find the route that matches the path,
 *   2. load its HTML fragment from views/ (cached after the first load),
 *   3. put the fragment into <main>,
 *   4. run the route's init() function to fill in data and add events.
 *
 * A route looks like:
 *   { path: '/houses/:slug', view: 'house-detail', title: 'Model', init(ctx) {...} }
 * ":slug" is a parameter; its value is passed to init() as ctx.params.slug.
 * init() may return { title } to override the page title, or
 * { notFound: true } to show the "page not found" view instead.
 * init() may be async (load data from the API first); the router waits for it.
 *
 * beforeEnter(route) (from app.js) is asked before a page opens. It can return
 * { redirect: '#/login?next=…' } (not logged in) or { forbidden: true } (wrong role).
 *
 * When a page is completely shown (data loaded), <main> gets data-ready="true".
 * The browser tests wait for this before they check the page.
 */

const fragmentCache = new Map();

async function loadFragment(name) {
  if (!fragmentCache.has(name)) {
    const response = await fetch(`views/${name}.html`);
    if (!response.ok) {
      throw new Error(`Could not load view "${name}" (HTTP ${response.status})`);
    }
    fragmentCache.set(name, await response.text());
  }
  return fragmentCache.get(name);
}

function parseHash(hash) {
  const raw = hash.replace(/^#/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  return { segments, path: `/${segments.join('/')}`, query: new URLSearchParams(queryPart) };
}

function matchRoute(routes, segments) {
  for (const route of routes) {
    const routeSegments = route.path.split('/').filter(Boolean);
    if (routeSegments.length !== segments.length) continue;

    const params = {};
    const isMatch = routeSegments.every((part, i) => {
      if (part.startsWith(':')) {
        params[part.slice(1)] = decodeURIComponent(segments[i]);
        return true;
      }
      return part === segments[i];
    });

    if (isMatch) return { route, params };
  }
  return null;
}

export function startRouter({ outlet, routes, notFound, forbidden, siteName, onNavigate, beforeEnter }) {
  let latestNavigation = 0;
  let isFirstRender = true;

  async function showView(route, context) {
    const html = await loadFragment(route.view);
    outlet.innerHTML = html;
    // "await" waits for async init functions (API data); "?? {}" covers init functions that return nothing.
    const result = route.init ? await route.init(context) : undefined;
    return result ?? {};
  }

  async function render() {
    // Ignore plain anchors such as "#app"; only "#/..." are routes.
    if (location.hash && !location.hash.startsWith('#/')) return;

    const navigationId = ++latestNavigation;
    outlet.dataset.ready = 'false';
    const { segments, path, query } = parseHash(location.hash);
    const match = matchRoute(routes, segments);
    let route = match ? match.route : notFound;
    const context = { outlet, params: match ? match.params : {}, query };

    // Login and role check for protected pages (Profile, Admin).
    const guard = beforeEnter?.(route, { path, query }) ?? {};
    if (guard.redirect) {
      location.hash = guard.redirect; // starts a new render()
      return;
    }
    if (guard.forbidden) route = forbidden;

    let result;
    try {
      await loadFragment(route.view);
      // If the user clicked another link while this view was loading, stop.
      if (navigationId !== latestNavigation) return;
      result = await showView(route, context);
      // The user clicked another link while this page loaded its data: drop this one.
      if (navigationId !== latestNavigation) return;
      if (result.notFound) {
        route = notFound;
        result = await showView(route, context);
      }
    } catch (error) {
      if (navigationId !== latestNavigation) return;
      console.warn('Page could not be loaded:', error);
      // error.status comes from ApiError (js/services/api.js); 0 = the API did not answer.
      const reason = error.status === 0
        ? 'The server cannot be reached right now. Please try again in a moment.'
        : 'This page could not be loaded. Please try again in a moment.';
      outlet.innerHTML = `
        <section class="container section message-page">
          <h1>Something went wrong</h1>
          <p data-error-message></p>
          <a class="btn btn--primary" href="#/">Back to home</a>
        </section>`;
      outlet.querySelector('[data-error-message]').textContent = reason;
      result = { title: 'Error' };
    }

    const title = result.title ?? route.title;
    document.title = title ? `${title} | ${siteName}` : siteName;
    onNavigate?.({ path, segments });

    // "?section=compare" scrolls to the element with id="compare"; otherwise start at the top.
    const section = query.get('section');
    const target = section ? document.getElementById(section) : null;
    if (target) {
      target.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
    // Move keyboard/screen-reader focus to the new page heading (not on first load).
    if (!isFirstRender) {
      const heading = outlet.querySelector('h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }
    isFirstRender = false;
    outlet.dataset.ready = 'true';
  }

  window.addEventListener('hashchange', render);
  render();

  // Shows the current page again, e.g. after logging out on a protected page.
  return { refresh: render };
}
