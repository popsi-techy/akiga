'use client';

import * as React from 'react';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import { Button, Card, DataTable, Drawer, SegmentedControl, StatusChip, TextAction, type Column } from '@ds/components';
import { ApplicationCell } from '@/components/product/directory/appResources';
import type { AccessRequest } from '@/data/access-request-types';
import type { MyEntitlement } from '@/data/my-assets';
import { requestSodConflicts, type ConflictingAccess, type RequestSodConflict } from '@/data/request-sod';
import { getActiveRuleset, getSodPolicy } from '@/data/sod-policies';
import { AccessChip, SeverityChip } from '@/components/product/sod/labels';
import type { SodAccessRef, SodRuleNode } from '@/data/sod-types';

/** Where a piece of conflicting access comes from, as a short tag. */
function sourceTag(a: ConflictingAccess) {
  if (a.roleName) return <StatusChip intent="danger" dot={false} label={`From ${a.roleName}`} />;
  if (a.extended) return <StatusChip intent="danger" dot={false} label="Extending" />;
  if (a.itemId) return <StatusChip intent="danger" dot={false} label="Requested" />;
  return <StatusChip intent="neutral" dot={false} label="Already Held" />;
}

export interface SodRemoval {
  itemId: string;
  name: string;
  /** How many of the violated policies this removal clears. */
  count: number;
}

/**
 * The fewest requested items whose removal clears every violation, most effective first: the
 * request-side version of the resolution workspace's Smart Suggestion. Greedy, re-checking the
 * policies after each pick, since one removal can clear several policies at once.
 */
export function suggestSodRemovals(request: AccessRequest, held: MyEntitlement[]): SodRemoval[] {
  const picks: SodRemoval[] = [];
  let items = request.items ?? [];
  for (let guard = 0; guard < 20; guard++) {
    const conflicts = requestSodConflicts({ ...request, items }, held);
    if (!conflicts.length) return picks;
    const tally = new Map<string, { name: string; count: number }>();
    for (const c of conflicts) {
      for (const id of new Set(c.access.map((a) => a.itemId).filter((x): x is string => Boolean(x)))) {
        const name = items.find((i) => i.entitlementId === id)?.entitlementName ?? id;
        tally.set(id, { name, count: (tally.get(id)?.count ?? 0) + 1 });
      }
    }
    const best = [...tally.entries()].sort((a, b) => b[1].count - a[1].count)[0];
    if (!best) return picks;
    picks.push({ itemId: best[0], name: best[1].name, count: best[1].count });
    items = items.filter((i) => i.entitlementId !== best[0]);
  }
  return picks;
}

/**
 * The SoD policies a request breaks (BR-SOD), in one outlined strip: each policy is a chip that opens its
 * access and rules. On the items step a second row offers the fewest removals that clear them all. It
 * warns and never blocks: the approver sees the same violations.
 */
export function RequestSodViolations({
  conflicts,
  removals,
  onRemove,
}: {
  conflicts: RequestSodConflict[];
  /** The suggested fix. Leave out where the request cannot change, as on the preview. */
  removals?: SodRemoval[];
  /** Removes requested items. Leave out to show the violations read-only. */
  onRemove?: (itemIds: string[]) => void;
}) {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [showAll, setShowAll] = React.useState(false);
  if (!conflicts.length) return null;
  const open = conflicts.find((c) => c.policyId === openId) ?? null;
  const fix = removals && onRemove && removals.length > 0 ? removals : null;

  const shownPolicies = showAll ? conflicts : conflicts.slice(0, 2);
  const hidden = conflicts.length - shownPolicies.length;

  return (
    <section role="status" aria-label="SoD violations">
      <Card padding="md">
      <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ReportProblemOutlined sx={{ fontSize: 20 }} className="shrink-0 text-[var(--ds-color-status-danger-fg)]" aria-hidden />
        <h2 className="text-h5 text-text-primary">SoD Violations ({conflicts.length})</h2>
        <span className="ml-auto text-caption text-text-secondary">You can still submit. The approver sees the same violations.</span>
      </div>

      {/* One chip per policy: the name is what the reader recognises; the access and rules sit behind it. */}
      <div className="flex flex-wrap items-center gap-2">
        {shownPolicies.map((c) => (
          <button
            key={c.policyId}
            type="button"
            onClick={() => setOpenId(c.policyId)}
            className="inline-flex items-center gap-1.5 rounded-pill border border-[var(--ds-color-status-danger-border)] bg-surface py-1 pl-2 pr-1.5 text-body-sm-medium text-text-primary transition-colors hover:border-[var(--ds-color-status-danger-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <PolicyOutlined sx={{ fontSize: 16 }} className="text-[var(--ds-color-status-danger-fg)]" aria-hidden />
            {c.policyName}
            <ChevronRightOutlined sx={{ fontSize: 16 }} className="text-icon" aria-hidden />
          </button>
        ))}
        {hidden > 0 && <TextAction onClick={() => setShowAll(true)}>+{hidden} More</TextAction>}
      </div>

      {fix && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)] px-3 py-2.5">
          <AutoAwesomeOutlined sx={{ fontSize: 18 }} className="shrink-0 text-[var(--ds-color-status-info-fg)]" aria-hidden />
          <span className="text-body-sm-strong text-[var(--ds-color-status-info-fg)]">Suggested Fix</span>
          <span className="text-body-sm text-text-secondary">
            Remove {fix.length === 1 ? 'this item' : `these ${fix.length} items`} to clear every violation:
          </span>
          {fix.map((f) => (
            <button
              key={f.itemId}
              type="button"
              onClick={() => onRemove!([f.itemId])}
              title={`Remove ${f.name}, which clears ${f.count} ${f.count === 1 ? 'policy' : 'policies'}`}
              className="inline-flex items-center gap-1.5 rounded-pill border border-[var(--ds-color-status-info-border)] bg-surface px-2.5 py-0.5 text-caption text-text-primary transition-colors hover:border-[var(--ds-color-status-info-fg)]"
            >
              <span className="font-emphasis">{f.name}</span>
              <span className="tabular-nums text-text-tertiary">×{f.count}</span>
            </button>
          ))}
          <span className="ml-auto">
            <Button variant="secondary" size="sm" onClick={() => onRemove!(fix.map((f) => f.itemId))}>
              Remove {fix.length === 1 ? 'It' : 'All'}
            </Button>
          </span>
        </div>
      )}

      </div>
      </Card>
      <SodPolicyDrawer conflict={open} onClose={() => setOpenId(null)} onRemove={onRemove} />
    </section>
  );
}

/** Every combination a ruleset forbids: AND joins its children's combinations, OR lists them side by side. */
function combinations(node: SodRuleNode): SodAccessRef[][] {
  if (node.kind === 'access') return [[node]];
  const parts = node.children.map(combinations).filter((c) => c.length);
  if (!parts.length) return [];
  if (node.combinator === 'OR') return parts.flat();
  return parts.reduce<SodAccessRef[][]>((acc, part) => acc.flatMap((a) => part.map((b) => [...a, ...b])), [[]]);
}

const keyOf = (app: string | undefined, name: string) => `${app ?? ''}/${name}`;

/**
 * One violated policy, in the shape of the SoD resolution workspace: the access in conflict, with a way
 * to drop what this request adds, and the rules as combination cards, the broken ones marked.
 */
function SodPolicyDrawer({
  conflict,
  onClose,
  onRemove,
}: {
  conflict: RequestSodConflict | null;
  onClose: () => void;
  onRemove?: (itemIds: string[]) => void;
}) {
  // Kept while the drawer slides out, so it does not empty as it closes.
  const [shown, setShown] = React.useState<RequestSodConflict | null>(conflict);
  const [tab, setTab] = React.useState<'access' | 'rules'>('access');
  React.useEffect(() => {
    if (conflict) setShown(conflict);
  }, [conflict]);
  React.useEffect(() => {
    if (conflict?.policyId) setTab('access');
  }, [conflict?.policyId]);

  const policy = shown ? getSodPolicy(shown.policyId) : null;
  const ruleset = shown ? getActiveRuleset(shown.policyId) : null;
  const byKey = new Map((shown?.access ?? []).map((a) => [keyOf(a.applicationName, a.name), a]));
  const combos = ruleset ? combinations(ruleset.root) : [];
  const requestedIds = [...new Set((shown?.access ?? []).map((a) => a.itemId).filter((x): x is string => Boolean(x)))];
  const tabs = [
    { value: 'access' as const, label: `Access in Conflict (${shown?.access.length ?? 0})` },
    { value: 'rules' as const, label: `Rules (${combos.length})` },
  ];
  const accessRows = (shown?.access ?? []).map((a) => ({ ...a, id: keyOf(a.applicationName, a.name) }));
  const accessColumns: Column<(typeof accessRows)[number]>[] = [
    { id: 'name', header: 'Access', width: 200, render: (a) => <span className="truncate text-body-sm-strong text-text-primary">{a.name}</span> },
    { id: 'app', header: 'Application', width: 210, render: (a) => <ApplicationCell name={a.applicationName} /> },
    { id: 'source', header: 'Source', width: 136, render: (a) => sourceTag(a) },
    ...(onRemove
      ? [
          {
            id: 'actions',
            header: 'Actions',
            width: 96,
            align: 'right' as const,
            render: (a: (typeof accessRows)[number]) =>
              a.itemId && !a.roleName ? <TextAction onClick={() => onRemove([a.itemId!])}>Remove</TextAction> : null,
          },
        ]
      : []),
  ];

  return (
    <Drawer
      open={Boolean(conflict)}
      onClose={onClose}
      title={shown?.policyName ?? ''}
      subtitle={policy?.description}
      icon={<PolicyOutlined sx={{ fontSize: 22, color: 'var(--ds-color-status-danger-fg)' }} />}
      width={720}

      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {onRemove && requestedIds.length > 0 && (
            <Button onClick={() => onRemove(requestedIds)}>
              Remove Requested Access ({requestedIds.length})
            </Button>
          )}
        </>
      }
    >
      {shown && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <SegmentedControl variant="compact" ariaLabel="Policy details" value={tab} onChange={setTab} options={tabs} />
            {policy && (
              <span className="ml-auto flex items-center gap-2">
                <span className="text-body-sm text-text-secondary">Severity</span>
                <SeverityChip severity={policy.severity} />
              </span>
            )}
          </div>

          {tab === 'access' ? (
            <DataTable rows={accessRows} columns={accessColumns} paginated={false} />
          ) : (
            <>
              <p className="text-body-sm text-text-secondary">
                One person may not hold every access in a rule. Highlighted access is what this person would hold.
              </p>
              {combos.map((combo, i) => {
                const violated = combo.every((ref) => byKey.has(keyOf(ref.appName, ref.name)));
                return (
                  <Card key={combo.map((r) => r.id).join('+')} padding="sm">
                    <div className="mb-2 flex items-center gap-2 text-caption">
                      <span className="font-emphasis text-text-primary">Rule {i + 1}</span>
                      <span className="ml-auto shrink-0">
                        {violated ? (
                          <StatusChip intent="danger" label="Violated" />
                        ) : (
                          <StatusChip intent="neutral" label="Not Violated" />
                        )}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {combo.map((ref, j) => (
                        <React.Fragment key={ref.id}>
                          {j > 0 && <span className="text-caption-strong text-text-tertiary">AND</span>}
                          <AccessChip
                            appName={ref.appName ?? 'Technical Role'}
                            name={ref.name}
                            type={ref.accessType === 'technicalRole' ? 'technicalRole' : undefined}
                            danger={byKey.has(keyOf(ref.appName, ref.name))}
                          />
                        </React.Fragment>
                      ))}
                    </div>
                  </Card>
                );
              })}
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}
