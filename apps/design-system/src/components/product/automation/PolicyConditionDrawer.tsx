'use client';

import * as React from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import { Drawer, Button, Select } from '@ds/components';
import type { ConditionGroup, ConditionNode, ConditionRule, ConditionOperator } from '@/data/automation-types';
import { newConditionRule, emptyPolicyConditionGroup } from '@/lib/policy-tree';
import {
  POLICY_SUBJECTS,
  POLICY_SUBJECT_OPTIONS,
  POLICY_ATTRIBUTES,
  POLICY_OPERATORS,
  POLICY_RIGHT_MODES,
  parseOperandParts,
  encodeOperand,
  isPolicyOperand,
  isPolicyLiteral,
  defaultPolicyRule,
  valuesForAttribute,
  POLICY_CONDITION_SUGGESTIONS,
  isBlankPolicyRule,
  type PolicyConditionSuggestion,
  type PolicyAttribute,
  type PolicyRightMode,
  type PolicySubject,
} from '@/data/policy-conditions';

const SUBJECT_IDS = new Set(POLICY_SUBJECTS.map((s) => s.value));

function inferRightMode(value?: string): PolicyRightMode | '' {
  if (isPolicyLiteral(value)) return 'values';
  if (isPolicyOperand(value)) return parseOperandParts(value).subject;
  if (value && SUBJECT_IDS.has(value as PolicySubject)) return value as PolicySubject;
  return '';
}

/** Encode left/right drafts: subject-only until attribute is chosen, then `subject.attribute`. */
function encodeParts(subject: PolicySubject | '', attribute: PolicyAttribute | ''): string | undefined {
  if (!subject && !attribute) return undefined;
  if (subject && attribute) return encodeOperand({ subject, attribute });
  if (subject) return subject;
  return undefined;
}

/** One condition row — User · Attribute · Operator · (Values · Value | User · Attribute). */
function RuleRow({ rule, onChange, onRemove, removeDisabled = false }: { rule: ConditionRule; onChange: (r: ConditionRule) => void; onRemove: () => void; removeDisabled?: boolean }) {
  const left = parseOperandParts(rule.attribute);
  const inferredMode = inferRightMode(rule.value);
  const [rightMode, setRightModeState] = React.useState<PolicyRightMode | ''>(inferredMode);
  React.useEffect(() => {
    setRightModeState(inferRightMode(rule.value));
  }, [rule.id, rule.value]);

  const literal = rightMode === 'values';
  const right = literal ? { subject: '' as const, attribute: '' as const } : parseOperandParts(rule.value);
  const valueOptions = left.attribute
    ? valuesForAttribute(left.attribute).map((v) => ({ value: v, label: v }))
    : [];
  const literalValue = literal && rule.value && valueOptions.some((o) => o.value === rule.value) ? rule.value : '';

  const setLeftSubject = (subject: PolicySubject) =>
    onChange({ ...rule, attribute: encodeParts(subject, left.attribute) });

  const setLeftAttribute = (attribute: PolicyAttribute) => {
    const nextAttr = encodeParts(left.subject, attribute);
    if (literal) {
      onChange({ ...rule, attribute: nextAttr, value: undefined });
      return;
    }
    const rightSubject = (right.subject || rightMode || '') as PolicySubject | '';
    onChange({
      ...rule,
      attribute: nextAttr,
      value: encodeParts(rightSubject, attribute),
    });
  };

  const chooseRightMode = (mode: PolicyRightMode) => {
    setRightModeState(mode);
    if (mode === 'values') {
      onChange({ ...rule, value: undefined });
      return;
    }
    onChange({
      ...rule,
      value: encodeParts(mode, left.attribute || right.attribute),
    });
  };

  const setRightAttribute = (attribute: PolicyAttribute) => {
    const subject = (right.subject || rightMode || '') as PolicySubject | '';
    onChange({ ...rule, value: encodeParts(subject, attribute) });
  };

  const subjectOptions = POLICY_SUBJECT_OPTIONS.map((s) => ({ value: s.value, label: s.label }));
  const attributeOptions = POLICY_ATTRIBUTES.map((a) => ({ value: a.value, label: a.label }));
  const rightModeOptions = POLICY_RIGHT_MODES.map((m) => ({ value: m.value, label: m.label }));

  return (
    <div>
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <Select
          options={subjectOptions}
          value={left.subject}
          placeholder="Select user"
          onChange={(v) => setLeftSubject(v as PolicySubject)}
        />
      </div>
      <div className="min-w-0 flex-1">
        <Select
          options={attributeOptions}
          value={left.attribute}
          placeholder="Select attribute"
          onChange={(v) => setLeftAttribute(v as PolicyAttribute)}
        />
      </div>
      <div className="min-w-0 flex-1">
        <Select
          options={POLICY_OPERATORS}
          value={rule.operator ?? ''}
          placeholder="Select operator"
          onChange={(v) => onChange({ ...rule, operator: v as ConditionOperator })}
        />
      </div>
      <div className="min-w-0 flex-1">
        <Select
          options={rightModeOptions}
          value={rightMode}
          placeholder="Select comparison"
          onChange={(v) => chooseRightMode(v as PolicyRightMode)}
        />
      </div>
      <div className="min-w-0 flex-1">
        {literal ? (
          <Select
            options={valueOptions}
            value={literalValue}
            placeholder="Select value"
            onChange={(v) => onChange({ ...rule, value: v })}
          />
        ) : (
          <Select
            options={attributeOptions}
            value={right.attribute}
            placeholder="Select attribute"
            onChange={(v) => setRightAttribute(v as PolicyAttribute)}
          />
        )}
      </div>
      <button type="button" onClick={onRemove} disabled={removeDisabled} aria-label="Remove Condition" className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-danger disabled:pointer-events-none disabled:opacity-40">
        <DeleteOutline sx={{ fontSize: 18 }} />
      </button>
    </div>
    </div>
  );
}

/** Ready-made conditions to start from, as one compact block of short buttons. One click fills a row. */
function SuggestedConditions({ onPick }: { onPick: (s: PolicyConditionSuggestion) => void }) {
  return (
    <section aria-labelledby="suggested-conditions" className="rounded-md border border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)] px-3 py-2.5">
      <p id="suggested-conditions" className="flex items-center gap-2 text-body-sm text-[var(--ds-color-status-info-fg)]">
        <LightbulbOutlined sx={{ fontSize: 18 }} aria-hidden />
        <span>
          <strong className="font-emphasis">Start with a suggestion</strong> or write your own conditions below.
        </span>
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {POLICY_CONDITION_SUGGESTIONS.map((sug) => (
          <li key={sug.id}>
            <button
              type="button"
              onClick={() => onPick(sug)}
              className="inline-flex h-7 items-center gap-1 rounded-pill border border-border bg-surface px-2.5 text-caption-medium text-text-primary transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <AddIcon sx={{ fontSize: 14 }} className="text-icon-subtle" aria-hidden />
              {sug.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface PolicyConditionDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** Undefined when the lane has never been set (opens with one blank row). */
  group?: ConditionGroup;
  onApply: (group: ConditionGroup) => void;
}

/** The builder always shows at least one row, so a lane never opens (or ends up) with nothing to fill. */
const withOneRow = (g: ConditionGroup): ConditionGroup =>
  g.children.some((c) => c.kind === 'rule') ? g : { ...g, children: [defaultPolicyRule()] };
/** Approval-policy condition builder — a flat list of attribute-to-attribute
    comparisons joined by AND/OR. (No nested groups; scoped to approval policies.) */
export function PolicyConditionDrawer({ open, onClose, title = 'Conditions', subtitle, group, onApply }: PolicyConditionDrawerProps) {
  const [working, setWorking] = React.useState<ConditionGroup>(() => withOneRow(group ?? emptyPolicyConditionGroup()));
  // Load the saved condition each time the drawer opens; a lane with nothing in it opens with one blank row.
  React.useEffect(() => {
    if (open) setWorking(withOneRow(group ?? emptyPolicyConditionGroup()));
  }, [open, group]);

  const rules = working.children.filter((c): c is ConditionRule => c.kind === 'rule');
  const setCombinator = (c: 'AND' | 'OR') => setWorking((w) => ({ ...w, combinator: c }));
  const updateRule = (id: string, next: ConditionRule) =>
    setWorking((w) => ({ ...w, children: w.children.map((c) => (c.id === id ? next : c)) as ConditionNode[] }));
  // Removing the only remaining row clears it back to a blank row (the builder never goes empty).
  const removeRule = (id: string) =>
    setWorking((w) => withOneRow({ ...w, children: w.children.filter((c) => c.id !== id) }));
  const onlyBlankRow = rules.length === 1 && isBlankPolicyRule(rules[0]);
  const addRule = () => setWorking((w) => ({ ...w, children: [...w.children, defaultPolicyRule()] }));
  const pickSuggestion = (sug: PolicyConditionSuggestion) =>
    setWorking((w) => {
      const rule: ConditionRule = { ...newConditionRule(), ...sug.rule };
      const blank = w.children.find((c) => c.kind === 'rule' && isBlankPolicyRule(c));
      return blank
        ? { ...w, children: w.children.map((c) => (c.id === blank.id ? rule : c)) as ConditionNode[] }
        : { ...w, children: [...w.children, rule] };
    });

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      icon={<RuleOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      width={900}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => { onApply(working); onClose(); }}>Apply</Button>
        </>
      }
    >
      <div className="space-y-4">
        <SuggestedConditions onPick={pickSuggestion} />

        {/* combinator */}
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-md bg-subtle p-0.5 text-caption-strong">
            {(['AND', 'OR'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCombinator(c)}
                className={['rounded-[5px] px-3 py-1 transition-colors', working.combinator === c ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary'].join(' ')}
              >
                {c}
              </button>
            ))}
          </div>
          <span className="text-caption text-text-tertiary">
            {working.combinator === 'AND' ? 'All conditions must match' : 'Any condition can match'}
          </span>
        </div>

        {/* conditions */}
        <div className="space-y-2">
          {rules.map((r) => (
            <RuleRow key={r.id} rule={r} onChange={(next) => updateRule(r.id, next)} onRemove={() => removeRule(r.id)} removeDisabled={onlyBlankRow} />
          ))}
        </div>

        <Button variant="secondary" size="sm" startIcon={<AddIcon />} onClick={addRule}>
          Add Condition
        </Button>

      </div>
    </Drawer>
  );
}

export default PolicyConditionDrawer;
