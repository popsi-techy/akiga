'use client';

import * as React from 'react';
import { InfoRow, InfoRowGroup, OverflowChips } from '@ds/components';
import { getBusinessRoleDetail, getTechnicalRoleDetail, type RoleRow } from '@/data/directory';
import { RiskScoreChip } from './RiskScoreChip';
import { infoIcon } from './infoIcons';

/**
 * A technical or business role's summary, read beside the list that opened it (a user
 * identity's role tabs): what it is, how risky, who holds it and what it grants. The full role
 * page stays one deliberate step away, in the panel's footer. The same idea as
 * AccountDetailsBody, for roles.
 */
export function RoleDetailsBody({ role, kind }: { role: RoleRow; kind: 'technical' | 'business' }) {
  const { members, entitlements, bundled } = React.useMemo(() => {
    if (kind === 'business') {
      const d = getBusinessRoleDetail(role.id);
      return { members: d?.members ?? [], entitlements: d?.entitlements ?? [], bundled: d?.technicalRoles ?? [] };
    }
    const d = getTechnicalRoleDetail(role.id);
    return { members: d?.members ?? [], entitlements: d?.entitlements ?? [], bundled: null };
  }, [role.id, kind]);

  return (
    <InfoRowGroup>
      <InfoRow icon={infoIcon.subject} label="Description" value={role.description || '—'} valueWrap />
      <InfoRow icon={infoIcon.risk} label="Risk" value={<RiskScoreChip score={role.risk} />} valueWrap />
      <InfoRow icon={infoIcon.people} label="Members" value={members.length} />
      {bundled && (
        <InfoRow
          icon={infoIcon.technicalRole}
          label={`Technical Roles (${bundled.length})`}
          valueWrap
          value={<OverflowChips items={bundled} />}
        />
      )}
      <InfoRow
        icon={infoIcon.entitlement}
        label={`Entitlements (${entitlements.length})`}
        valueWrap
        value={<OverflowChips items={entitlements} />}
      />
    </InfoRowGroup>
  );
}

export default RoleDetailsBody;
