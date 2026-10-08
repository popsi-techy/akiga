'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { Avatar, Tooltip } from '@ds/components';
import type { GovernanceTeamRow } from '@/data/directory';

/**
 * A governance team, one hover away — the same shape as `IdentityTip`, so a team and a
 * person read alike wherever they are picked. The card carries its own link out, so
 * reading and navigating stay separate decisions.
 */
export function GovernanceTeamTip({ team, onOpen }: { team: GovernanceTeamRow; onOpen: () => void }) {
  return (
    <Tooltip variant="card" placement="top" title={<TeamCard team={team} onOpen={onOpen} />}>
      {/* A `span`, not a button: this sits inside selectable table rows, and a button
          inside a clickable row would also toggle the row. */}
      <span
        tabIndex={0}
        aria-label={`Details for ${team.name}`}
        onClick={(e) => e.stopPropagation()}
        className="inline-grid shrink-0 cursor-help place-items-center rounded-full align-middle text-icon-subtle transition-colors hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <InfoOutlined sx={{ fontSize: 14 }} />
      </span>
    </Tooltip>
  );
}

function TeamCard({ team, onOpen }: { team: GovernanceTeamRow; onOpen: () => void }) {
  return (
    <div className="w-[288px] text-left">
      <div className="flex items-center gap-2.5 px-3.5 pb-3 pt-3.5">
        <Avatar name={team.name} size="md" kind="entity" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-h5 leading-tight text-text-primary">{team.name}</span>
          <span className="block truncate text-caption text-text-tertiary">Governance Team</span>
        </span>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open ${team.name}’s team page`}
          title="Open team page"
          className="-mr-1 shrink-0 rounded-md p-1 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand"
        >
          <OpenInNewOutlined sx={{ fontSize: 16 }} />
        </button>
      </div>
      <div className="space-y-3 border-t border-border-subtle px-3.5 py-3">
        <p className="text-body-sm text-text-secondary">{team.description}</p>
        <dl>
          <dt className="text-caption text-text-tertiary">Reviewers</dt>
          <dd className="text-body-sm-strong tabular-nums text-text-primary">{team.reviewerCount}</dd>
        </dl>
      </div>
    </div>
  );
}
