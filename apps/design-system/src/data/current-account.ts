import type { AccountUser } from '@/components/product/AccountSettingsModal';

/** The signed-in user (single prototype account across personas). */
export const CURRENT_ACCOUNT: AccountUser = {
  name: 'Amelia Ford',
  email: 'amelia.ford@acme.com',
  firstName: 'Amelia',
  lastName: 'Ford',
  username: 'amelia.ford',
  jobTitle: 'Access Reviewer',
  department: 'Governance',
  location: '',
};
