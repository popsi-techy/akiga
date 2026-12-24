'use client';

import * as React from 'react';
import Groups from '@mui/icons-material/Groups';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import { Avatar, Card, CardLink, EmptyState, StatusChip } from '@ds/components';
import { sodUsers } from '@/data/dashboard';

/**
 * User identities with an open SoD review, most conflicts first — the people whose access
 * conflicts today. Shown on the main Dashboard.
 */
export function SodUsersCard({ empty = false, title = 'User Identities With SoD Policy Violations' }: { empty?: boolean; title?: string } = {}) {
  // `empty` is for demos of a clean estate; the card also falls back to it when nobody is listed.
  const data = empty ? { total: 0, top: [] as ReturnType<typeof sodUsers>['top'] } : sodUsers();
  return (
    <Card
      hoverElevate
      title={title}
      icon={<Groups />}
      action={data.total > 0 ? <CardLink href="/iga/sod-policy-violations" label="SoD Policy Violation" count={data.total} /> : undefined}
      padding="none"
    >
      {data.top.length === 0 ? (
        <div className="py-8">
          <EmptyState icon={<GppGoodOutlined />} title="No SoD Policy Violations" description="No user identity holds conflicting access." />
        </div>
      ) : (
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
      )}
    </Card>
  );
}

export default SodUsersCard;
