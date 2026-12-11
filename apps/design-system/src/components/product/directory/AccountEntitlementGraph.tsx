'use client';

/**
 * An app account's entitlements as a graph that opens step by step: the account, then the
 * entitlements assigned to it, and each card's count opens its children in the next column, so the
 * reader follows exactly the branch they care about. View-only, like the entitlement page's graph,
 * and built from the same parts: RelationshipCanvas, the same card and the same level toggle.
 *
 * Columns read left to right as how the access arrives: App Account, Assigned, then Inherited.
 * An entitlement appears once, in the first column that reaches it.
 */

import * as React from 'react';
import { Avatar, RelationshipCanvas, type CanvasEdge, type CanvasNode } from '@ds/components';
import { listEntitlementRows, type EntitlementRow } from '@/data/directory';
import { listLinks } from '@/data/entitlement-links';
import { entitlementMeta } from './appResources';
import { LevelToggle, MAX_DRAWN } from './EntitlementHierarchy';
import { EntitlementTip } from './EntitlementTip';

const ACCOUNT = '__account';

export function AccountEntitlementGraph({
  accountName,
  avatarKind,
  entitlements,
}: {
  accountName: string;
  avatarKind: 'person' | 'entity';
  /** The entitlements assigned to the account. */
  entitlements: EntitlementRow[];
}) {
  const ents = React.useMemo(() => new Map(listEntitlementRows().map((e) => [e.id, e])), []);
  const childrenOf = React.useMemo(() => {
    const out = new Map<string, string[]>();
    for (const l of listLinks()) {
      if (l.kind !== 'gives') continue;
      out.set(l.parentId, [...(out.get(l.parentId) ?? []), l.childId]);
    }
    return out;
  }, []);
  // Cards whose children are open. Reset View closes them all again.
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // Each entitlement's column: 1 for assigned, then one further per open level, first reach wins.
  const column = new Map<string, number>(entitlements.map((e) => [e.id, 1]));
  const queue = entitlements.map((e) => e.id);
  while (queue.length) {
    const id = queue.shift() as string;
    if (!expanded.has(id)) continue;
    for (const c of childrenOf.get(id) ?? []) {
      if (column.has(c) || !ents.has(c)) continue;
      column.set(c, (column.get(id) as number) + 1);
      queue.push(c);
    }
  }

  const nodes: CanvasNode[] = [{ id: ACCOUNT, column: 0 }, ...[...column].map(([id, c]) => ({ id, column: c }))];
  const edges: CanvasEdge[] = [
    // The common line, so its word shows on hover only.
    ...entitlements.map((e) => ({ id: `a-${e.id}`, source: ACCOUNT, target: e.id, label: 'Assigned', quiet: true, directed: true })),
    ...[...expanded].flatMap((p) =>
      (childrenOf.get(p) ?? []).filter((c) => column.has(c)).map((c) => ({ id: `${p}-${c}`, source: p, target: c, label: 'Child', quiet: true, directed: true })),
    ),
  ];
  const maxColumn = Math.max(1, ...column.values());
  const columnLabels = Array.from({ length: maxColumn + 1 }, (_, c) => (c === 0 ? 'App Account' : c === 1 ? 'Assigned' : 'Inherited'));

  return (
    <div className="flex h-full min-h-0 flex-1">
      <div className="min-w-0 flex-1 overflow-hidden rounded-xl">
        <RelationshipCanvas
          ariaLabel={`Entitlements of ${accountName}`}
          nodes={nodes}
          edges={edges}
          frameNodeId={ACCOUNT}
          columnLabels={columnLabels}
          onReset={() => setExpanded(new Set())}
          allowFullscreen={false}
          nodeHeight={72}
          renderNode={(node, ctx) => {
            if (node.id === ACCOUNT)
              return (
                <div className="flex h-full items-center gap-2.5 rounded-lg border border-brand bg-surface pl-3 pr-2">
                  <Avatar name={accountName} size="s" kind={avatarKind} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body-sm-medium text-text-primary" title={accountName}>
                      {accountName}
                    </div>
                    <div className="truncate text-caption text-text-secondary">App Account</div>
                  </div>
                </div>
              );
            const e = ents.get(node.id);
            if (!e) return null;
            const count = childrenOf.get(e.id)?.length ?? 0;
            return (
              <div
                className={[
                  'relative flex h-full items-center gap-2.5 rounded-lg border bg-surface pl-3 transition-colors',
                  // Room for the half of the level toggle that sits inside the card.
                  count ? 'pr-4' : 'pr-2',
                  ctx.selected || ctx.hovered ? 'border-border-strong' : 'border-border',
                  ctx.dimmed ? 'opacity-40' : '',
                ].join(' ')}
              >
                <Avatar name={e.name} size="s" kind="entity" />
                <div className="min-w-0 flex-1">
                  {/* Details on hover, beside the name: the canvas keeps its full width, no side panel. */}
                  <div className="flex min-w-0 items-center gap-1">
                    <span className="truncate text-body-sm-medium text-text-primary" title={e.name}>
                      {e.name}
                    </span>
                    <EntitlementTip entitlement={e} />
                  </div>
                  <div className="truncate text-caption text-text-secondary">{entitlementMeta(e.id, e.name).type}</div>
                </div>
                {count > 0 ? (
                  <LevelToggle count={count} side="children" name={e.name} open={expanded.has(e.id)} tooMany={count > MAX_DRAWN} onToggle={() => toggle(e.id)} />
                ) : null}
              </div>
            );
          }}
        />
      </div>
    </div>
  );
}
