'use client';

import { NavGroupPage } from '@/components/product/NavGroupPage';
import { listBusinessRoleRows, listTechnicalRoleRows } from '@/data/directory';
import { listMiningRuns } from '@/data/role-mining';

const counts = () => ({
  'technical-roles': listTechnicalRoleRows().length,
  'business-roles': listBusinessRoleRows().length,
  'role-mining': listMiningRuns().length,
});

/** `/iga/roles` — what Roles in the sidebar opens. */
export default function RolesPage() {
  return <NavGroupPage groupId="roles" counts={counts} />;
}
