export {
  rolesOf,
  hasRole,
  matchesRole,
  roleText,
  isStaff,
} from '../../../../../backend/roles.js';

// The roles a founder can pick when adding or approving someone.
export const employeeRoles = [
  'Designer',
  'Site supervisor',
  'Project admin',
  'Site team',
  'Contractor',
  'Trade worker',
  'Other',
];
