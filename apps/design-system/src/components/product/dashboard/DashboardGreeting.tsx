import { CURRENT_ACCOUNT } from '@/data/current-account';

/** The title of every console's dashboard: a welcome to the signed-in user, with their name the strongest part. */
export function DashboardGreeting() {
  return (
    <>
      <span className="font-normal">Welcome to your dashboard,</span> <span className="font-emphasis">{CURRENT_ACCOUNT.firstName}</span>{' '}
      <span aria-hidden="true">👋</span>
    </>
  );
}
