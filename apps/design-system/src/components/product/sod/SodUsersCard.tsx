'use client';

import * as React from 'react';
import Groups from '@mui/icons-material/Groups';
import { Avatar, Card, CardLink, StatusChip } from '@ds/components';
import { sodUsers } from '@/data/dashboard';

/**
 * User identities with an open SoD review, most conflicts first — the people whose access
 * conflicts today. One card, shown on the main Dashboard and on All Identities.
 */
export function SodUsersCard() {
  const data = sodUsers();
  return (
    <Card
      hoverElevate
      title="User Identities With SoD Violations"
      icon={<Groups />}
      action={<CardLink href="/iga/reviewer/sod-resolution-v3" label="SoD Resolution" count={data.total} />}
      padding="none"
    >
      <div>
        {data.top.map((u) => (
          // 4px in from the card's hairlines, like every card list row.
          <div key={u.id} className="flex items-center gap-3 border-b border-border-subtle px-1 py-3 last:border-0">
            <Avatar name={u.name} size="sm" kind="person" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-body-medium text-text-primary">{u.name}</div>
              <div className="truncate text-caption text-text-secondary">{u.policies}</div>
            </div>
            <StatusChip intent="danger" dot={false} label={`${u.violations} ${u.violations === 1 ? 'Violation' : 'Violations'}`} />
          </div>
        ))}
      </div>
    </Card>
  );
}

export default SodUsersCard;
