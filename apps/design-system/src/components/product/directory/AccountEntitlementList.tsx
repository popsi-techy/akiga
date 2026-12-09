'use client';

/**
 * An app account's entitlements as cards (Entitlements V3): one card per assigned entitlement, no
 * column headers, so every value carries its own meaning. Same rules and data as V2
 * (`AccountEntitlementTree`).
 *
 *   [A] Name  [Type]  [Risk]                 [Status]  [Permanent Access]  [⧉ 3 Linked Entitlements]  [⋮]
 *       Description
 *
 * - Left, what it is: avatar, name with its type and risk score, the description under it.
 * - Right, how the account holds it, in fixed-width slots so they line up from card to card:
 *   status, access duration as a chip, the linked entitlements button (opens the shared drawer:
 *   searchable, paged, so a thousand is fine), and the row menu.
 *
 * Page search reaches inherited entitlements too: a card whose linked entitlements match stays,
 * and its button opens the drawer on the matches.
 */
import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import UnfoldMoreOutlined from '@mui/icons-material/UnfoldMoreOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import { Avatar, Button, EmptyState, RowActions, StatusChip, TextAction, Tooltip } from '@ds/components';
import { ApplicationCell, EntitlementStatusChip, entitlementMeta } from './appResources';
import { RiskScoreChip } from './RiskScoreChip';
import { GrantedBy, InheritedDrawer, buildGroups, fmt, heldIds, linkCount, linkSummary } from './AccountEntitlementTree';
import { grantingRoles, type EntitlementRow } from '@/data/directory';

/** Cards shown before "Show More". */
const PAGE = 20;

export function AccountEntitlementList({
  entitlements,
  identityId,
  query,
  onOpen,
  onRemove,
}: {
  entitlements: EntitlementRow[];
  /** The account's user identity, whose roles may grant its entitlements. Null for an orphan. */
  identityId: string | null;
  query: string;
  onOpen: (e: EntitlementRow) => void;
  onRemove: (e: EntitlementRow) => void;
}) {
  const groups = React.useMemo(() => buildGroups(entitlements), [entitlements]);
  const held = React.useMemo(() => heldIds(groups), [groups]);
  const multiApp = new Set(entitlements.map((e) => e.applicationId)).size > 1;

  const q = query.trim().toLowerCase();
  const matches = (e: EntitlementRow) => !q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q);
  const view = groups
    .map((g) => {
      const own = matches(g.parent);
      const hits = q && !own ? g.inherited.filter((e) => matches(e.entitlement)) : g.inherited;
      return { ...g, hits, own };
    })
    .filter((g) => !q || g.own || g.hits.length > 0);

  const [limit, setLimit] = React.useState(PAGE);
  const [viewAll, setViewAll] = React.useState<{ group: (typeof view)[number]; query: string } | null>(null);

  if (view.length === 0) {
    return (
      <div className="grid h-full place-items-center">
        <EmptyState size="md" icon={<SearchOffOutlined />} title="No Matching Entitlements" description="No assigned or inherited entitlement matches your search." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3" aria-label="Entitlements">
        {view.slice(0, limit).map((g) => {
          const e = g.parent;
          const filtered = Boolean(q) && !g.own;
          const n = linkCount(g);
          return (
            <li key={e.id} className="group flex items-center gap-4 rounded-lg border border-border-subtle bg-surface px-4 py-3">
              {/* Left: what it is. */}
              <Avatar name={e.name} size="sm" kind="entity" />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <button type="button" onClick={() => onOpen(e)} className="min-w-0 truncate text-left" title={e.name}>
                    <span className="text-body-sm-strong text-text-primary underline-offset-[3px] hover:underline">{e.name}</span>
                  </button>
                  <span className="shrink-0">
                    <StatusChip intent="neutral" dot={false} label={entitlementMeta(e.id, e.name).type} />
                  </span>
                  <span className="shrink-0">
                    <RiskScoreChip score={e.risk} />
                  </span>
                  {multiApp && (
                    <span className="min-w-0 shrink text-caption">
                      <ApplicationCell id={e.applicationId} name={e.applicationName} />
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-caption text-text-secondary" title={e.description}>
                  {e.description || 'No description.'}
                </p>
                {/* Where the assignment comes from: directly, or a role of the account's user identity. */}
                <p className="mt-0.5 flex min-w-0 text-caption text-text-secondary">
                  <GrantedBy inline roles={grantingRoles(identityId, e.id)} />
                </p>
              </div>

              {/* Right: how the account holds it, in fixed slots so cards line up. */}
              <div className="flex w-[96px] shrink-0 justify-start">
                <EntitlementStatusChip active={!g.inactive} />
              </div>
              <div className="flex w-[148px] shrink-0 justify-start">
                {/* No end date is stored on an assignment, so it reads as permanent. */}
                <StatusChip intent="neutral" dot={false} icon={<ScheduleOutlined sx={{ fontSize: 14 }} />} label="Permanent Access" />
              </div>
              <div className="flex w-[200px] shrink-0 justify-start whitespace-nowrap">
                {n > 0 ? (
                  <Tooltip title={linkSummary(g)}>
                    <span className="inline-flex">
                      <Button
                        variant="secondary"
                        size="sm"
                        startIcon={<AccountTreeOutlined sx={{ fontSize: 16 }} />}
                        onClick={() => setViewAll({ group: g, query: filtered ? query : '' })}
                      >
                        {filtered ? `${fmt(g.hits.length)} Matching Linked` : `${fmt(n)} Linked ${n === 1 ? 'Entitlement' : 'Entitlements'}`}
                      </Button>
                    </span>
                  </Tooltip>
                ) : (
                  <span className="text-caption text-text-tertiary">No Linked Entitlements</span>
                )}
              </div>
              <div className="flex w-8 shrink-0 justify-end">
                <RowActions onRemove={() => onRemove(e)} removeLabel={`Remove ${e.name}`} removeTooltip="Remove Entitlement" />
              </div>
            </li>
          );
        })}
      </ul>
      {view.length > limit && (
        <div className="flex justify-center">
          <TextAction icon={<UnfoldMoreOutlined />} onClick={() => setLimit((l) => l + PAGE)}>
            {`Show More (${fmt(view.length - limit)})`}
          </TextAction>
        </div>
      )}
      <InheritedDrawer group={viewAll?.group ?? null} initialQuery={viewAll?.query ?? ''} held={held} onClose={() => setViewAll(null)} onOpen={onOpen} />
    </div>
  );
}
