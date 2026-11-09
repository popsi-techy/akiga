'use client';

import { SodViolationsList } from '@/components/product/sod/SodViolationsList';

/** The administrator's SoD view: every violation in the organization, whoever it is assigned to. */
export default function SodPolicyViolationsAdminPage() {
  return (
    <SodViolationsList
      scope="all"
      basePath="/iga/sod-policy-violations"
      filterLayout="inline"
      description="Track SoD policy violations across the organization and the reviewers assigned to resolve them."
    />
  );
}
