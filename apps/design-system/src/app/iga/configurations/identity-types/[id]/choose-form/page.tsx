'use client';

import { useParams } from 'next/navigation';
import { ChooseFormPage } from '@/components/product/identity-types';

export default function Page() {
  return <ChooseFormPage typeId={String(useParams().id)} />;
}
