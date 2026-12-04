// A small "signed in" flag for the landing page on setx.in.
// The real session cookies are private to www.setx.in, so the landing page cannot see them.
// This flag holds no data, only which app to open ("founder" or "employee"), and lasts as long as the login.
const NAME = 'setx_in';
const LIFETIME = { founder: 28800, employee: 604800 }; // seconds; same as the server's session cookies

export const flagDomain = (hostname) => (/(^|\.)setx\.in$/i.test(hostname || '') ? '.setx.in' : null);

const hasFlag = (doc, role) => new RegExp(`(?:^|;\\s*)${NAME}=${role}(?:;|$)`).test(doc.cookie || '');
const attrs = (domain) => `Domain=${domain}; Path=/; SameSite=Lax; Secure`;

// Call whenever the app's sign-in state changes. Other states ("checking", "load-failed") leave the flag alone.
export function syncSignedInFlag(state, role, doc = globalThis.document, hostname = globalThis.location?.hostname) {
  const domain = flagDomain(hostname);
  if (!doc || !domain || !LIFETIME[role]) return; // local development, Railway and *.vercel.app never set it
  const present = hasFlag(doc, role);
  // Written once per login, so it cannot outlive the session it describes.
  if (state === 'signed-in' && !present) doc.cookie = `${NAME}=${role}; ${attrs(domain)}; Max-Age=${LIFETIME[role]}`;
  else if (state === 'signed-out' && present) doc.cookie = `${NAME}=; ${attrs(domain)}; Max-Age=0`;
}
