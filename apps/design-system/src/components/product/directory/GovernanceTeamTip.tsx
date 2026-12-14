'use client';

import * as React from 'react';
import { Avatar, HoverCard, InfoTip } from '@ds/components';
import type { GovernanceTeamRow } from '@/data/directory';

/**
 * A governance team, one hover away — the same shape as `IdentityTip`, so a team and a
 * person read alike wherever they are picked. The card carries its own link out, so
 * reading and navigating stay separate decisions.
 */
export function GovernanceTeamTip({ team, onOpen }: { team: GovernanceTeamRow; onOpen: () => void }) {
  return (
    <InfoTip
      label={`Details for ${team.name}`}
      content={
        <HoverCard
          leading={<Avatar name={team.name} size="md" kind="entity" />}
          title={team.name}
          subtitle="Governance Team"
          onOpen={onOpen}
          openLabel={`Open ${team.name}’s team page`}
          openTitle="Open Team Page"
          facts={[{ label: 'Reviewers', value: <span className="tabular-nums">{team.reviewerCount}</span> }]}
        >
          <p className="text-body-sm text-text-secondary">{team.description}</p>
        </HoverCard>
      }
    />
  );
}
