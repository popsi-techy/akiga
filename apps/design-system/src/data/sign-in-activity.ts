import { seedOf } from '@/lib/seed';

/**
 * Days since an account last signed in, fixed per account. `gone` is an account nobody should be
 * using: its user identity is inactive or suspended, or it has none. One reading for the whole
 * prototype, so an application's Overview and License Governance call the same account dormant.
 */
export function daysSinceSignIn(accountId: string, gone: boolean): number {
  if (gone) return 120 + (seedOf(accountId) % 200);
  const h = seedOf(accountId) % 100;
  // Most of a tenant signs in daily; a tail drifts.
  return h < 82 ? h % 14 : h < 94 ? 31 + (h % 50) : 95 + (h % 120);
}
