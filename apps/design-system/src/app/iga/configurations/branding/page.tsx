import { redirect } from 'next/navigation';

/** Branding moved to the live-preview page; old links land there. */
export default function Page() {
  redirect('/iga/configurations/branding-v2');
}
