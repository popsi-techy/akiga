'use client';

import * as React from 'react';
import AddIcon from '@mui/icons-material/Add';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { StatusChip, IconButton, Pressable } from '@ds/components';
import type { PolicyNode, PolicyBranch, ConditionGroup } from '@/data/automation-types';
import { addElseIf, removeBranch, setBranchCondition, isConditionGroupValid } from '@/lib/policy-tree';
import { flattenRules } from './condition-format';
import { ConditionPreviewChip } from '@/components/product/ConditionPreviewChip';
import { policyRuleParts } from '@/data/policy-conditions';
import { GroupLabel } from './config-kit';
import { PolicyConditionDrawer } from './PolicyConditionDrawer';

/** Quiet uppercase section label (the one heading style across the builders). */
export function ConditionalBranchConfig({ node, onPatchNode }: { node: PolicyNode; onPatchNode: (patch: Partial<PolicyNode>) => void }) {
  const [editing, setEditing] = React.useState<string | null>(null);
  const branches = node.branches ?? [];
  const editingBranch = branches.find((b) => b.id === editing);

  const setBranches = (next: PolicyBranch[]) => onPatchNode({ branches: next });

  const condBranches = branches.filter((b) => b.kind === 'if' || b.kind === 'elseif');
  const elseBranch = branches.find((b) => b.kind === 'else');
  const configuredCount = condBranches.filter((b) => b.condition && isConditionGroupValid(b.condition)).length;
  const firstIf = condBranches[0];

  /** Append an ELSE IF branch and immediately open its condition builder. */
  const addAndEdit = () => {
    const before = new Set(branches.map((b) => b.id));
    const next = addElseIf(branches);
    setBranches(next);
    const added = next.find((b) => !before.has(b.id));
    if (added) setEditing(added.id);
  };

  return (
    <div className="space-y-6">
      {/* Condition branches */}
      <div>
        <GroupLabel>Condition Branches</GroupLabel>

        {configuredCount === 0 && firstIf ? (
          // First view — a single prompt to build the first (IF) condition.
          <Pressable
            look="dashed"
            corner="xl"
            onClick={() => setEditing(firstIf.id)}
            className="flex w-full flex-col items-center gap-2 px-6 py-6"
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-subtle text-icon">
              <AddIcon sx={{ fontSize: 22 }} />
            </span>
            <span className="text-body-strong text-text-primary">Add Condition</span>
            <span className="text-caption leading-snug text-text-secondary">Build rules from request, user, and relationship attributes.</span>
          </Pressable>
        ) : (
          <div className="space-y-2">
            {condBranches.map((b) => {
              const valid = b.condition ? isConditionGroupValid(b.condition) : false;
              const rules = b.condition ? flattenRules(b.condition) : [];
              return (
                <div key={b.id} className="rounded-lg border border-border bg-surface px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-pill bg-[var(--ds-color-status-info-subtle)] px-2.5 py-0.5 text-caption-medium tracking-wide text-[var(--ds-color-status-info-fg)]">{b.label}</span>
                    <div className="flex items-center gap-0.5">
                      {!valid && <StatusChip intent="warning" label="Not Set" />}
                      <IconButton
                        label="Edit Conditions"
                        icon={<EditOutlined />}
                        onClick={() => setEditing(b.id)}
                      />
                      {b.kind === 'elseif' && (
                        <IconButton
                          tone="danger"
                          label="Remove Branch"
                          icon={<DeleteOutline />}
                          onClick={() => setBranches(removeBranch(branches, b.id))}
                        />
                      )}
                    </div>
                  </div>
                  {valid && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <ConditionPreviewChip {...policyRuleParts(rules[0])} />
                      {rules.length > 1 && (
                        <span className="inline-flex shrink-0 items-center rounded-md bg-subtle px-1.5 py-1 text-caption-strong text-text-secondary">+{rules.length - 1}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Add another path — shown once the first condition exists. */}
            <Pressable
              look="dashed"
              corner="lg"
              onClick={addAndEdit}
              className="flex w-full items-center justify-center gap-1.5 px-3 py-2.5 text-body-sm-strong"
            >
              <AddIcon sx={{ fontSize: 16 }} /> Add ELSE IF
            </Pressable>
          </div>
        )}
      </div>

      {/* Fallback */}
      <div>
        <GroupLabel>Fallback Branch</GroupLabel>
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5">
          <span className="rounded-pill bg-[var(--ds-color-status-info-subtle)] px-2.5 py-0.5 text-caption-medium tracking-wide text-[var(--ds-color-status-info-fg)]">{elseBranch?.label ?? 'ELSE'}</span>
          <span className="text-body-sm text-text-secondary">All Other Requests</span>
        </div>
      </div>

      {editingBranch && (
        <PolicyConditionDrawer
          open={editing !== null}
          onClose={() => setEditing(null)}
          title={`Conditions — ${editingBranch.label}`}
          subtitle="Requests matching these conditions follow this path."
          group={editingBranch.condition}
          onApply={(group: ConditionGroup) => setBranches(setBranchCondition(branches, editingBranch.id, group))}
        />
      )}
    </div>
  );
}

export default ConditionalBranchConfig;
