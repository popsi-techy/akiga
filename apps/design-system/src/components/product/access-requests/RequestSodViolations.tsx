'use client';

import * as React from 'react';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { Accordion, Avatar, Button, Card, DataTable, Drawer, Section, SegmentedControl, Tooltip, type Column } from '@ds/components';
import { EntityAvatar } from '@/components/product/directory';
import { EntitlementNameWithInfo } from '@/components/product/sod/AccessDetails';
import { sodAccess, sodRuleCode } from '@/data/sod-seed';
import { ApplicationCell } from '@/components/product/directory/appResources';
import type { AccessRequest } from '@/data/access-request-types';
import type { MyEntitlement } from '@/data/my-assets';
import { requestSodConflicts, type ConflictingAccess, type RequestSodConflict } from '@/data/request-sod';
import { getActiveRuleset, getSodPolicy } from '@/data/sod-policies';
import { AccessChip, SeverityChip } from '@/components/product/sod/labels';
import { SmartSuggestion } from '@/components/product/sod/SmartSuggestion';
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
 * The SoD policies a request breaks (BR-SOD), then the suggested fix, as two separate cards; the details
 * open in a drawer. It warns and never blocks: the approver sees the same violations.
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
  const appOf = (itemId: string) => conflicts.flatMap((c) => c.access).find((a) => a.itemId === itemId)?.applicationName ?? '';

  return (
    <section role="status" aria-label="SoD violations" className="flex flex-col gap-3">
      {/* Red for the problem, blue for the way out: one shared callout, two tones. */}
      <SmartSuggestion
        tone="danger"
        icon={<GppMaybeOutlined />}
        title={`SoD Violations (${conflicts.length})`}
        subtitle="You can still submit. The approver sees the same violations."
        action={{ label: 'View Violations', onClick: () => setOpen(true) }}
      />

      {fix && (
        // The resolution workspace's Smart Suggestion, shared: each chip removes one item, ×n is how many
        // violations that removal clears.
        <SmartSuggestion
          title="Suggested Fix"
          subtitle={`Removing ${fix.length} ${fix.length === 1 ? 'entitlement' : 'entitlements'} clears every violation`}
          items={fix.map((f) => ({ id: f.itemId, name: f.name, count: f.count, access: { appName: appOf(f.itemId), type: 'entitlement' as const } }))}
          onItem={(id) => onRemove!([id])}
          action={{ label: 'Remove All', onClick: () => onRemove!(fix.map((f) => f.itemId)) }}
        />
      )}

      <SodViolationsDrawer open={open} conflicts={conflicts} onRemove={onRemove} onClose={() => setOpen(false)} />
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
 * One violated policy as an accordion: the header carries its name, description, severity and rule count;
 * opened, it shows each rule this request breaks as a card under its code, as the SoD resolution
 * workspace numbers them (SOD-FIN-01).
 */
function ViolatedPolicy({ conflict, defaultOpen }: { conflict: RequestSodConflict; defaultOpen?: boolean }) {
  const policy = getSodPolicy(conflict.policyId);
  const ruleset = getActiveRuleset(conflict.policyId);
  const has = new Set(conflict.access.map((a) => keyOf(a.applicationName, a.name)));
  const rules = (ruleset ? combinations(ruleset.root) : [])
    .map((combo, i) => ({ combo, code: sodRuleCode(conflict.policyId, i + 1) }))
    .filter(({ combo }) => combo.every((ref) => has.has(keyOf(ref.appName, ref.name))));
  return (
    <Accordion
      title={conflict.policyName}
      lead={<Avatar name={conflict.policyName} size="sm" kind="entity" />}
      description={policy?.description}
      summary={
        <>
          {policy ? <SeverityChip severity={policy.severity} /> : null}
          <span className="tabular-nums">
            {rules.length} {rules.length === 1 ? 'Rule' : 'Rules'} Violated
          </span>
        </>
      }
      defaultOpen={defaultOpen}
    >
      <div className="flex flex-col gap-4">
        <Section title={`Violated Rules (${rules.length})`}>
          <div className="flex flex-col gap-3">
            {rules.map(({ combo, code }) => (
              <Card key={code} padding="sm">
                <div className="mb-2 text-caption font-emphasis text-text-primary">{code}</div>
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
    </Accordion>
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
            width: 88,
            align: 'right' as const,
            // The same remove icon as the items table behind the drawer.
            render: (a: EntRow) => (
              <Tooltip title={`Remove ${a.name}`}>
                <button
                  type="button"
                  aria-label={`Remove ${a.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove([a.itemId!]);
                  }}
                  className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-[var(--ds-color-status-danger-subtle)] hover:text-[var(--ds-color-status-danger-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  <DeleteOutline sx={{ fontSize: 18 }} />
                </button>
              </Tooltip>
            ),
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
          conflicts.map((c, i) => <ViolatedPolicy key={c.policyId} conflict={c} defaultOpen={i === 0} />)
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
