'use client';

import * as React from 'react';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { Button, Card, DataTable, Drawer, InfoRow, InfoRowGroup, Section, SegmentedControl, TextAction, type Column } from '@ds/components';
import { formatDate } from '@/lib/datetime';
import { infoIcon } from '@/components/product/directory/infoIcons';
import { EntityAvatar } from '@/components/product/directory';
import { EntitlementNameWithInfo } from '@/components/product/sod/AccessDetails';
import { sodAccess } from '@/data/sod-seed';
import { ApplicationCell } from '@/components/product/directory/appResources';
import type { AccessRequest } from '@/data/access-request-types';
import type { MyEntitlement } from '@/data/my-assets';
import { requestSodConflicts, type ConflictingAccess, type RequestSodConflict } from '@/data/request-sod';
import { getActiveRuleset, getSodPolicy } from '@/data/sod-policies';
import { AccessChip, SeverityChip } from '@/components/product/sod/labels';
import type { SodAccessRef, SodRuleNode } from '@/data/sod-types';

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
 * The SoD policies a request breaks (BR-SOD), as a one-line count; the details open in a drawer. It warns
 * and never blocks: the approver sees the same violations.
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
  const [open, setOpen] = React.useState(false);
  if (!conflicts.length) return null;
  const fix = removals && onRemove && removals.length > 0 ? removals : null;

  return (
    <section role="status" aria-label="SoD violations">
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <ReportProblemOutlined sx={{ fontSize: 20 }} className="shrink-0 text-[var(--ds-color-status-danger-fg)]" aria-hidden />
          <h2 className="text-h5 text-text-primary">SoD Violations ({conflicts.length})</h2>
          <span className="text-body-sm text-text-secondary">You can still submit. The approver sees the same violations.</span>
          <span className="ml-auto">
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
              View Violations
            </Button>
          </span>
        </div>
          {fix && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)] px-3 py-2.5">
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
      </Card>
      <SodViolationsDrawer
        open={open}
        conflicts={conflicts}
        onRemove={onRemove}
        onClose={() => setOpen(false)}
      />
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

/** One violated policy: its basic details, then the rules this request breaks. */
function ViolatedPolicy({ conflict }: { conflict: RequestSodConflict }) {
  const policy = getSodPolicy(conflict.policyId);
  const ruleset = getActiveRuleset(conflict.policyId);
  const has = new Set(conflict.access.map((a) => keyOf(a.applicationName, a.name)));
  const rules = (ruleset ? combinations(ruleset.root) : []).filter((combo) =>
    combo.every((ref) => has.has(keyOf(ref.appName, ref.name))),
  );
  return (
    <div className="flex flex-col gap-3">
      <Section title={conflict.policyName} boxed>
        <div className="px-4">
          <InfoRowGroup>
            <InfoRow icon={infoIcon.item} label="Description" valueWrap value={policy?.description || '—'} />
            <InfoRow icon={infoIcon.risk} label="Severity" value={policy ? <SeverityChip severity={policy.severity} /> : '—'} />
            <InfoRow icon={infoIcon.updated} label="Last Updated" value={policy ? formatDate(policy.updatedOn) : '—'} />
          </InfoRowGroup>
        </div>
      </Section>
      <Section title={`Violated Rules (${rules.length})`}>
        <div className="flex flex-col gap-3">
          {rules.map((combo, i) => (
            <Card key={combo.map((r) => r.id).join('+')} padding="sm">
              <div className="mb-2 text-caption font-emphasis text-text-primary">Rule {i + 1}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {combo.map((ref, j) => (
                  <React.Fragment key={ref.id}>
                    {j > 0 && <span className="text-caption-strong text-text-tertiary">AND</span>}
                    <AccessChip
                      appName={ref.appName ?? 'Technical Role'}
                      name={ref.name}
                      type={ref.accessType === 'technicalRole' ? 'technicalRole' : undefined}
                    />
                  </React.Fragment>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  );
}

type EntRow = ConflictingAccess & { id: string; policies: string[] };

/**
 * Every violation of the request in one drawer: the violated policies with their details and rules, and
 * the entitlements involved, each with the policies it breaks. On the items step the entitlements can be
 * removed, one at a time, in bulk, or as the suggested fix.
 */
function SodViolationsDrawer({
  open,
  conflicts,
  onRemove,
  onClose,
}: {
  open: boolean;
  conflicts: RequestSodConflict[];
  onRemove?: (itemIds: string[]) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = React.useState<'policies' | 'entitlements'>('policies');
  const [picked, setPicked] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (open) {
      setTab('policies');
      setPicked([]);
    }
  }, [open]);
  // The last removal clears every violation: nothing is left to show.
  React.useEffect(() => {
    if (open && !conflicts.length) onClose();
  }, [open, conflicts.length, onClose]);

  const rows = React.useMemo(() => {
    const byKey = new Map<string, EntRow>();
    for (const c of conflicts) {
      for (const a of c.access) {
        const id = keyOf(a.applicationName, a.name);
        const row = byKey.get(id) ?? { ...a, id, policies: [] };
        row.policies.push(c.policyName);
        byKey.set(id, row);
      }
    }
    // Only what this request adds: access already held, or bundled in a requested role, cannot be removed here.
    return [...byKey.values()].filter((a) => a.itemId && !a.roleName);
  }, [conflicts]);

  const pickedItems = rows.filter((a) => picked.includes(a.id)).map((a) => a.itemId!);
  const tabs = [
    { value: 'policies' as const, label: `Violated Policies (${conflicts.length})` },
    { value: 'entitlements' as const, label: `Conflicting Entitlements (${rows.length})` },
  ];

  const columns: Column<EntRow>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      width: 280,
      render: (a) => {
        const info = sodAccess.find((x) => x.name === a.name && x.appName === a.applicationName);
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <EntityAvatar kind="entitlement" name={a.name} />
            <EntitlementNameWithInfo
              id={info?.id ?? a.id}
              name={a.name}
              appId={info?.appId}
              appName={a.applicationName}
              description={info?.description}
              risk={info?.risk}
              insideControl
            />
          </span>
        );
      },
    },
    { id: 'app', header: 'Application', width: 200, render: (a) => <ApplicationCell name={a.applicationName} /> },
    {
      id: 'policies',
      header: 'Violated Policy',
      wrap: true,
      render: (a) => <span className="text-body-sm text-text-primary">{a.policies.join(', ')}</span>,
    },
    ...(onRemove
      ? [
          {
            id: 'actions',
            header: 'Actions',
            width: 96,
            align: 'right' as const,
            render: (a: EntRow) => <TextAction onClick={() => onRemove([a.itemId!])}>Remove</TextAction>,
          },
        ]
      : []),
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`SoD Violations (${conflicts.length})`}
      subtitle="With this request, one person would hold access these policies keep apart."
      icon={<PolicyOutlined sx={{ fontSize: 22, color: 'var(--ds-color-status-danger-fg)' }} />}
      width={900}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <>
        <SegmentedControl variant="compact" ariaLabel="Violation details" value={tab} onChange={setTab} options={tabs} />

        {tab === 'policies' ? (
          conflicts.map((c) => <ViolatedPolicy key={c.policyId} conflict={c} />)
        ) : (
          <>
            <DataTable
              rows={rows}
              columns={columns}
              selectable={Boolean(onRemove)}
              selectedIds={picked}
              onSelectionChange={setPicked}
              selectionToolbar={
                <Button variant="tertiary" size="sm" startIcon={<DeleteOutline />} onClick={() => onRemove?.(pickedItems)}>
                  Remove
                </Button>
              }
            />
          </>
        )}
      </>
    </Drawer>
  );
}
