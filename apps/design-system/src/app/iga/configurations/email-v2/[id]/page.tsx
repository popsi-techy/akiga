'use client';

import { useParams } from 'next/navigation';
import { EmailTypeVariantsTable } from '@/components/product/settings/email';

/** One email's templates, as a table. */
export default function Page() {
  return <EmailTypeVariantsTable id={String(useParams().id)} />;
}
