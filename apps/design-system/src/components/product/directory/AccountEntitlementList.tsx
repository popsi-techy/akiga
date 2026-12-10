'use client';

/**
 * An app account's entitlements as cards (Entitlements V3): one card per assigned entitlement, no
 * column headers, so every value carries its own meaning. Same rules and data as V2
 * (`AccountEntitlementTree`).
 *
 *   [logo] Name  [Risk] [Status]                             [🗑]  [⧉ 3 Child Entitlements ⌄]
 *          Description
 *          Type Role · Application Okta · Assigned Directly · Access Permanent
 *   ─────────────────────────────────────────────────────────────────────────────── (expanded)
 *       The child entitlements table: searchable, paged, with Linked Through.
 *
 * - The header line is the name with its risk and status chips; the type is a fact below.
 * - The mark is the application's logo, so which application it belongs to is seen before it is
 *   read: an app account can hold entitlements of other applications too.
 * - The facts line is how the account holds it, written like the access request header
 *   ("Requested by Priya Shah · Submitted …"): the lead-in words grey, the value dark, middle dots
 *   between. "Assigned Directly", or "Granted by Sales Ops (Business Role)" when a role grants it.
 * - Right: Remove as a bare bin (the card's only destructive action), then the Child
 *   Entitlements toggle at the edge, where a disclosure's chevron is expected. It opens the card
 *   in place on its children's table; several cards can be open at once.
 *
 * Page search reaches inherited entitlements too: a card whose children match stays, and its
 * toggle opens the table on the matches.
 */
import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import UnfoldMoreOutlined from '@mui/icons-material/UnfoldMoreOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import { AppIcon, Button, EmptyState, RowActions, TextAction, Tooltip } from '@ds/components';
import { EntitlementStatusChip, appTypeOf, entitlementMeta } from './appResources';
import { RiskScoreChip } from './RiskScoreChip';
import { InheritedTable, MissingPrerequisiteMark, buildGroups, fmt, heldIds, linkCount, linkSummary, missingPrerequisites } from './AccountEntitlementTree';
import { grantingRoles, type EntitlementRow, type GrantingRole } from '@/data/directory';

const ROLE_KIND: Record<GrantingRole['kind'], string> = { technical: 'Technical Role', business: 'Business Role' };

/** One fact on a card's facts line, as the access request header writes it: grey lead-in, dark value. */
function Fact({ lead, children }: { lead: string; children: React.ReactNode }) {
  return (
    <span className="min-w-0 truncate">
      {lead} <span className="text-text-primary">{children}</span>
    </span>
  );
}

const Dot = () => (
  <span aria-hidden className="text-text-tertiary">
    ·
  </span>
);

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
  // The cards opened on their children, each with the search it opened on.
  const [open, setOpen] = React.useState<Map<string, string>>(new Map());
  const toggle = (id: string, initial: string) =>
    setOpen((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id);
      else next.set(id, initial);
      return next;
    });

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
          const expanded = open.has(e.id);
          const panelId = `children-of-${e.id}`;
          return (
            <li key={e.id} className="overflow-hidden rounded-lg border border-border-subtle bg-surface">
              <div className="flex items-start gap-4 px-4 py-3">
                <AppIcon app={e.applicationName} logoFrom={appTypeOf(e.applicationId)} size={32} variant="outlined" />
                <div className="min-w-0 flex-1">
                  {/* What it is. */}
                  <div className="flex min-w-0 items-center gap-2">
                    <button type="button" onClick={() => onOpen(e)} className="min-w-0 truncate p-0 text-left" title={e.name}>
                      <span className="text-body-medium text-text-primary underline-offset-[3px] hover:underline">{e.name}</span>
                    </button>
                    <span className="shrink-0">
                      <RiskScoreChip score={e.risk} />
                    </span>
                    <span className="shrink-0">
                      <EntitlementStatusChip active={!g.inactive} />
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-caption text-text-secondary" title={e.description}>
                    {e.description || 'No description.'}
                  </p>
                  {/* How the account holds it. */}
                  <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-body-sm text-text-secondary">
                    <Fact lead="Type">{entitlementMeta(e.id, e.name).type}</Fact>
                    <Dot />
                    <Fact lead="Application">{e.applicationName}</Fact>
                    <Dot />
                    <GrantedFact roles={grantingRoles(identityId, e.id)} />
                    <Dot />
                    {/* No end date is stored on an assignment, so it reads as permanent. */}
                    <Fact lead="Access">Permanent</Fact>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-center">
                  <MissingPrerequisiteMark missing={missingPrerequisites(g, held)} />
                  <RowActions removeAs="button" onRemove={() => onRemove(e)} removeLabel={`Remove ${e.name}`} removeTooltip="Remove Entitlement" />
                  {n > 0 ? (
                    <Tooltip title={linkSummary(g)}>
                      <span className="inline-flex">
                        <Button
                          variant="secondary"
                          size="sm"
                          startIcon={<AccountTreeOutlined sx={{ fontSize: 16 }} />}
                          endIcon={
                            <ExpandMoreOutlined
                              sx={{ fontSize: 18, transform: expanded ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }}
                            />
                          }
                          aria-expanded={expanded}
                          aria-controls={panelId}
                          onClick={() => toggle(e.id, filtered ? query : '')}
                        >
                          {filtered ? `${fmt(g.hits.length)} Matching Children` : `${fmt(n)} Child ${n === 1 ? 'Entitlement' : 'Entitlements'}`}
                        </Button>
                      </span>
                    </Tooltip>
                  ) : (
                    <span className="px-2 text-caption text-text-tertiary">No Child Entitlements</span>
                  )}
                </div>
              </div>

              {expanded && (
                <div id={panelId} className="border-t border-border-subtle bg-subtle px-4 py-4">
                  {/* On the page itself, not in a drawer, so a name opens the entitlement's side panel. */}
                  <InheritedTable key={e.id} group={g} initialQuery={open.get(e.id) ?? ''} held={held} onOpen={onOpen} />
                </div>
              )}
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
    </div>
  );
}

/** Where the assignment comes from: directly, or the role that grants it (all of them on hover). */
function GrantedFact({ roles }: { roles: GrantingRole[] }) {
  if (roles.length === 0) return <Fact lead="Assigned">Directly</Fact>;
  const r = roles[0];
  const all = roles.map((x) => `${x.name} (${ROLE_KIND[x.kind]}${x.through ? `, through ${x.through}` : ''})`).join(', ');
  return (
    <Tooltip title={`Granted by ${all}.`}>
      <span className="inline-flex min-w-0">
        <Fact lead="Granted by">
          {r.name}
          <span className="text-text-secondary">
            {` (${ROLE_KIND[r.kind]})`}
            {roles.length > 1 && ` +${roles.length - 1}`}
          </span>
        </Fact>
      </span>
    </Tooltip>
  );
}
