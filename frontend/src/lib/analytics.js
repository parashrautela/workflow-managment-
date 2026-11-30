import { actionFor, cleanEvent } from './analyticsRules.js';

// Public, write-only project key: it is meant to be in the page. PostHog US cloud,
// reached through our own /ingest proxy (frontend/vercel.json) so ad blockers do not hide it.
const KEY = 'phc_osZG6XWwicpsMpMLnHc7tWQHVTE6CNiRpR6LKEVTT7ix';

// PostHog's own code loads from /ingest/static/array.js after the page is up, so it adds nothing
// to app.js. Until it arrives, calls queue on this stand-in for PostHog's official loader snippet.
// array.js then REPLACES window.posthog, so always call window.posthog at the moment of use:
// a reference kept from before the swap points at the dead stub and loses every later event.
function loadPostHog() {
  const ph = (window.posthog = window.posthog || []);
  if (ph.__SV) return ph;
  ph._i = [];
  ph.init = (key, config, name) => {
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `${config.api_host}/static/array.js`;
    document.head.appendChild(script);
    ph._i.push([key, config, name]);
  };
  for (const method of ['capture', 'register', 'identify', 'reset']) {
    ph[method] = (...args) => ph.push([method, ...args]);
  }
  ph.__SV = 1;
  return ph;
}

export function initAnalytics() {
  const { hostname, pathname } = window.location;
  // The client portal (/c/<token>) and local development are never tracked.
  if (pathname.startsWith('/c/') || hostname === 'localhost' || hostname === '127.0.0.1') return;

  loadPostHog().init(KEY, {
    api_host: '/ingest',
    ui_host: 'https://us.posthog.com',
    person_profiles: 'identified_only',
    autocapture: false, // clicks carry button and link text, which can hold client names
    capture_pageview: 'history_change', // this app navigates with pushState
    persistence: 'localStorage',
    respect_dnt: true,
    disable_surveys: true,
    advanced_disable_feature_flags: true,
    disable_web_experiments: true,
    // PostHog's project settings can switch these on remotely. This app needs none of them,
    // and each can carry page text, request URLs or console output.
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    capture_exceptions: false,
    enable_recording_console_log: false,
    // Replay shows layout, clicks and scrolling, but never text or what people type.
    session_recording: { maskAllInputs: true, maskTextSelector: '*' },
    before_send: cleanEvent,
  });
  window.posthog.register({ app: pathname.startsWith('/employee') ? 'employee' : 'founder' });
  watchApi();
}

// One place sees every API call, so no feature code needs edits: successful calls on the
// allowlist in analyticsRules.js become events, and the profile calls say who is signed in.
function watchApi() {
  const original = window.fetch;
  window.fetch = async (input, init) => {
    const response = await original(input, init);
    try {
      if (response.ok) record(input, init, response);
    } catch {
      // analytics must never break the app
    }
    return response;
  };
}

function record(input, init, response) {
  const isRequest = typeof Request !== 'undefined' && input instanceof Request;
  const method = (init?.method || (isRequest ? input.method : 'GET')).toUpperCase();
  const url = new URL(isRequest ? input.url : String(input), window.location.href);
  if (url.origin !== window.location.origin) return;

  if (method === 'GET' && url.pathname === '/api/founder/profile') {
    response.clone().json().then((data) => identify(data.founder?.id, 'founder'));
  } else if (method === 'GET' && url.pathname === '/api/employee/me') {
    response.clone().json().then((data) => identify(data.employee?.id, 'employee'));
  } else if (method === 'POST' && /^\/api\/(founder|employee)\/logout$/.test(url.pathname)) {
    window.posthog.reset();
  } else {
    const name = actionFor(method, url.pathname);
    if (name) window.posthog.capture(name);
  }
}

// Internal ids only: no name or email. 'founder' is the fallback id before Google accounts exist.
function identify(id, role) {
  if (id && id !== 'founder') window.posthog.identify(String(id), { role });
}
