'use client';

import * as React from 'react';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import type { SodAccessRef, SodRuleGroup, SodRuleNode } from '@/data/sod-types';

/** Marks access in the ruleset, e.g. what a person holds or asks for. Returns the tag to show, or nothing. */
type Mark = (node: SodAccessRef) => React.ReactNode;

/**
 * Read-only rendering of a saved ruleset.
 *
 * The same shape as the builder minus every control, so moving between them
 * costs no re-reading. The joining word sits on a rule line down the left of
 * each group rather than between rows: with three or more items, a word repeated
 * between every pair invites the reader to check whether they all say the same
 * thing, when by construction they must.
 */
export function SodRulesetPreview({ root, mark }: { root: SodRuleGroup; mark?: Mark }) {
  return <GroupView group={root} isRoot mark={mark} />;
}

function GroupView({ group, isRoot = false, mark }: { group: SodRuleGroup; isRoot?: boolean; mark?: Mark }) {
  if (group.children.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-body-sm text-text-tertiary">
        Nothing in This Group
      </p>
    );
  }

  return (
    <div className={isRoot ? '' : 'rounded-lg border border-border bg-canvas p-3'}>
      <div className="flex gap-3">
        {/* The joining word, stated once for the whole group. */}
        {group.children.length > 1 && (
          <div className="flex shrink-0 flex-col items-center">
            <span className="rounded-pill bg-subtle px-2 py-0.5 text-caption-medium text-text-secondary">
              {group.combinator}
            </span>
            <span className="mt-1 w-px flex-1 bg-border" aria-hidden />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          {group.children.map((child) =>
            child.kind === 'access' ? (
              <AccessView key={child.id} node={child} mark={mark} />
            ) : (
              <GroupView key={child.id} group={child} mark={mark} />
            ),
          )}
        </div>
      </div>
    </div>
  );
}

function AccessView({ node, mark }: { node: Extract<SodRuleNode, { kind: 'access' }>; mark?: Mark }) {
  const tag = mark?.(node);
  return (
    <div
      className={[
        'flex items-center gap-2.5 rounded-lg border bg-surface px-3 py-2.5',
        tag ? 'border-[var(--ds-color-status-danger-border)]' : 'border-border',
      ].join(' ')}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-subtle text-icon">
        {node.accessType === 'technicalRole' ? (
          <LaptopOutlined sx={{ fontSize: 16 }} />
        ) : (
          <ShieldOutlined sx={{ fontSize: 16 }} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-sm-strong text-text-primary">{node.name}</span>
        <span className="block truncate text-caption text-text-secondary">
          {node.accessType === 'technicalRole' ? 'Technical Role' : node.appName ?? 'Entitlement'}
        </span>
      </span>
      {tag ? <span className="shrink-0">{tag}</span> : null}
    </div>
  );
}
