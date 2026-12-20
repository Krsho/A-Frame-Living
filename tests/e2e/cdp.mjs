/*
 * Minimal Chrome DevTools Protocol helper for the browser tests.
 * No npm packages: uses Node's built-in fetch and WebSocket (Node 22+).
 * run-all.mjs starts the web server and a headless Edge/Chrome first.
 */
import { writeFileSync, mkdirSync } from 'node:fs';

// Settings shared by all suites (run-all.mjs sets them; defaults work too).
export const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8000/';
// The test backend (run-all.mjs starts it on the test database).
export const API = process.env.API_URL ?? 'http://127.0.0.1:8124';
export const SHOTS = process.env.SCREENSHOTS || null; // folder for screenshots, or null to skip them
const DEBUG_PORT = Number(process.env.DEBUG_PORT ?? 9222);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

export async function connect(port = DEBUG_PORT) {
  // Each suite gets its own fresh tab. Sharing one tab would build up a long
  // history (browsers keep at most 50 entries), which breaks Back/Forward tests.
  const page = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  const errors = [];
  const dialogs = []; // messages of confirm()/alert() boxes that were answered
  const networkErrors = []; // failed requests and HTTP errors, shown if a page does not render
  const requestUrls = new Map();
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method === 'Network.requestWillBeSent') {
      requestUrls.set(msg.params.requestId, msg.params.request.url);
    } else if (msg.method === 'Network.loadingFailed') {
      networkErrors.push(`${msg.params.errorText} ${requestUrls.get(msg.params.requestId) ?? ''}`);
    } else if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
      networkErrors.push(`HTTP ${msg.params.response.status} ${msg.params.response.url}`);
    } else if (msg.method === 'Page.javascriptDialogOpening') {
      // window.confirm("Delete …?") in the admin dashboard: answer "OK" automatically.
      dialogs.push(msg.params.message);
      ws.send(JSON.stringify({ id: ++id, method: 'Page.handleJavaScriptDialog', params: { accept: true } }));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const msgId = ++id;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  await send('Runtime.enable');
  await send('Page.enable');

  // Point the site at the test backend before any page script runs (see frontend/js/config.js).
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.APP_CONFIG = { apiBaseUrl: ${JSON.stringify(API)} };`,
  });
  // Every suite starts logged out (the browser profile is shared by all suites).
  await send('Storage.clearDataForOrigin', { origin: new URL(BASE).origin, storageTypes: 'local_storage' });

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
    return res.result.value;
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const viewport = (width, height, mobile = false) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  // Waits until the SPA has rendered a view: page loaded, a heading in <main>, and the
  // router has marked <main data-ready="true"> (the page has received its API data).
  // A fixed sleep was flaky on busy machines.
  const waitForView = async (timeoutMs = 10000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ready = await evaluate(`document.readyState === 'complete'
        && !!document.querySelector('#app h1')
        && document.querySelector('#app').dataset.ready === 'true'`).catch(() => false);
      if (ready) return true;
      await wait(100);
    }
    return false;
  };
  const goto = async (url) => {
    // Go via about:blank so each goto is a real page load (a hash-only change would keep old JS).
    await send('Page.navigate', { url: 'about:blank' }); await wait(150);
    networkErrors.length = 0;
    await send('Page.navigate', { url });
    if (!(await waitForView())) {
      const state = await evaluate(`({ readyState: document.readyState, main: document.querySelector('#app')?.textContent.trim().slice(0, 80) })`).catch((e) => e.message);
      throw new Error(`Page did not render: ${url}\n  state: ${JSON.stringify(state)}\n  network: ${networkErrors.slice(0, 5).join(' | ') || 'no failed requests'}\n  console: ${errors.slice(-3).join(' | ') || 'none'}`);
    }
    await wait(400); // let images and late scripts settle
  };
  await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  const screenshot = async (path, fullPage = true) => {
    let clip;
    if (fullPage) {
      const { cssContentSize } = await send('Page.getLayoutMetrics');
      clip = { x: 0, y: 0, width: cssContentSize.width, height: Math.min(cssContentSize.height, 6000), scale: 1 };
    }
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
    writeFileSync(path, Buffer.from(data, 'base64'));
  };
  const close = async () => {
    ws.close();
    await fetch(`http://127.0.0.1:${port}/json/close/${page.id}`).catch(() => {});
  };
  // After a click that changes the page (e.g. a login that redirects): wait until the
  // address has changed (max. 5 s) and the new page is ready.
  const waitForNavigation = async () => {
    const before = await evaluate('location.hash');
    const start = Date.now();
    while (Date.now() - start < 5000 && (await evaluate('location.hash')) === before) await wait(50);
    await wait(100);
    if (!(await waitForView())) throw new Error(`Page did not render after navigation: ${await evaluate('location.href')}`);
  };

  /**
   * Logs in through the API and stores the session like the login page does
   * (localStorage "aframe.session"). Faster than typing in the form; the login form
   * itself is tested in phase-d.test.mjs.
   */
  const loginAs = async (email, password) => {
    const response = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) throw new Error(`Test login failed for ${email}: HTTP ${response.status}`);
    const session = await response.json();
    await goto(BASE);
    await evaluate(`localStorage.setItem('aframe.session', ${JSON.stringify(JSON.stringify({ token: session.token, user: session.user }))})`);
    return session;
  };
  const logout = () => evaluate(`localStorage.removeItem('aframe.session')`);

  return { send, evaluate, wait, viewport, goto, screenshot, errors, dialogs, close, waitForView, waitForNavigation, loginAs, logout };
}

// Tiny assertion collector
export function makeChecker() {
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push({ name, ok: Boolean(ok), detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  };
  const summary = () => {
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} checks passed`);
    return failed;
  };
  return { check, summary };
}
