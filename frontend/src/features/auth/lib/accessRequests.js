import { formatRelative } from '../../../lib/dates.js';

const newestFirst = (field) => (a, b) =>
  String(b[field] || '').localeCompare(String(a[field] || ''));

// People who signed in with Google and are not approved. An unused invitation never asked for anything.
export function groupRequests(accounts) {
  const people = accounts.filter((account) => account.kind === 'employee' && account.claimed);
  return {
    waiting: people.filter((a) => a.status === 'Pending').sort(newestFirst('requestedAt')),
    declined: people.filter((a) => a.status === 'Rejected').sort(newestFirst('reviewedAt')),
  };
}

// The server only lets a request join the active profile that already has its email.
export const matchingProfile = (account, employees) =>
  employees.find(
    (employee) =>
      employee.active !== false && employee.email?.toLowerCase() === account.email.toLowerCase(),
  );

export function askedLabel(value, now) {
  const when = formatRelative(value, now);
  if (!when) return '';
  if (when === 'Now') return 'asked just now';
  if (when === 'Yesterday') return 'asked yesterday';
  return /^\d+[mhd]$/.test(when) ? `asked ${when} ago` : `asked ${when}`;
}
