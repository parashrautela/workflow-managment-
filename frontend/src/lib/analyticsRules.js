// What product analytics is allowed to see. Pure functions, so the privacy rules can be tested.

// Only these successful requests become events. Event names are fixed words:
// no ids, names or message text ever go into an event.
const ACTIONS = [
  ['POST', /^\/api\/auth\/google\/sign-in$/, 'signed_in'],
  ['POST', /^\/api\/founder\/projects$/, 'project_created'],
  ['POST', /^\/api\/founder\/telegram-groups\/[^/]+\/create-project$/, 'project_created'],
  ['POST', /^\/api\/founder\/projects\/[^/]+\/workflow\/start$/, 'plan_started'],
  ['POST', /^\/api\/founder\/projects\/[^/]+\/tasks$/, 'task_added'],
  ['POST', /^\/api\/founder\/projects\/[^/]+\/schedule\/apply$/, 'schedule_changed'],
  ['POST', /^\/api\/founder\/projects\/[^/]+\/employees$/, 'employee_assigned'],
  ['POST', /^\/api\/founder\/projects\/[^/]+\/complete$/, 'project_completed'],
  ['POST', /^\/api\/founder\/employees$/, 'employee_added'],
  ['POST', /^\/api\/founder\/decision-requests\/[^/]+\/(approve|reject|accept|publish)$/, 'decision_$1'],
  ['POST', /^\/api\/(?:founder|employee)\/projects\/[^/]+\/team-chat$/, 'team_chat_sent'],
  ['POST', /^\/api\/founder\/assistant$/, 'assistant_asked'],
  ['POST', /^\/api\/founder\/drive\/connect$/, 'drive_connected'],
];

export function actionFor(method, pathname) {
  for (const [verb, pattern, name] of ACTIONS) {
    const hit = verb === method && pattern.exec(pathname);
    if (hit) return name.replace('$1', hit[1] || '');
  }
  return null;
}

// Page addresses keep only the screen (section, tab). Project, task and conversation ids
// and any #fragment stay out; a client link token is masked even though /c/ is never tracked.
export function cleanUrl(href) {
  try {
    const url = new URL(href);
    const keep = new URLSearchParams();
    for (const key of ['section', 'tab']) {
      if (url.searchParams.has(key)) keep.set(key, url.searchParams.get(key));
    }
    url.search = keep.toString();
    url.hash = '';
    url.pathname = url.pathname.replace(/^\/c\/[^/]+/, '/c/[token]');
    return url.toString();
  } catch {
    return href; // not a URL, e.g. "$direct"
  }
}

const URL_KEYS = ['$current_url', '$referrer', '$initial_current_url', '$session_entry_url', '$initial_referrer'];

function scrub(bag) {
  if (!bag || typeof bag !== 'object') return;
  for (const key of URL_KEYS) if (typeof bag[key] === 'string') bag[key] = cleanUrl(bag[key]);
}

// PostHog's before_send hook: runs on every event before it leaves the browser.
export function cleanEvent(event) {
  if (!event) return event;
  const props = event.properties;
  for (const bag of [props, props?.$set, props?.$set_once, event.$set, event.$set_once]) scrub(bag);
  return event;
}
