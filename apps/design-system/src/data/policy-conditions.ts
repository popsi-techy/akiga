/**
 * Approval-policy condition vocabulary — the Conditional Branch builder compares
 * one person's attribute against either another person's attribute or a fixed value:
 *
 *   User → Attribute → Operator → User → Attribute
 *   e.g. "Requester Department = Target User Department"
 *
 *   User → Attribute → Operator → Values → Value
 *   e.g. "Requester Department = Engineering"
 *
 * Subject comparisons store `"<subject>.<attribute>"` on both sides; literal
 * comparisons store the plain value string in `value`. Workflow filters keep
 * their own generic attribute model.
 */
import {
  APPROVER_TYPE_LABEL,
  type ApproverType,
  type ConditionRule,
  OPERATOR_SYMBOL,
} from './automation-types';
import { newConditionRule } from '@/lib/policy-tree';

export interface PolicyOperator {
  value: string;
  label: string;
}

/** Whose attribute is being compared — Requester, Target User, then every
    approver type available on Approval Level (same labels / order). */
export type PolicySubject = 'requester' | 'targetUser' | ApproverType;
export const POLICY_SUBJECTS: { value: PolicySubject; label: string }[] = [
  { value: 'requester', label: 'Requester' },
  { value: 'targetUser', label: 'Target User' },
  ...(Object.entries(APPROVER_TYPE_LABEL) as [ApproverType, string][]).map(([value, label]) => ({
    value,
    label,
  })),
];

/**
 * The people a condition can be written about. A Specific User Identity is one fixed person, so
 * their department is a constant (write the value instead), and a Governance Team is a group with
 * no single department or location: neither is offered. Saved rules still read through the full list.
 */
export const POLICY_SUBJECT_OPTIONS = POLICY_SUBJECTS.filter((s) => s.value !== 'user' && s.value !== 'governanceTeam');

/** Right-hand mode: compare to a fixed value catalog, or to another subject's attribute. */
export type PolicyRightMode = 'values' | PolicySubject;
export const POLICY_RIGHT_MODES: { value: PolicyRightMode; label: string }[] = [
  { value: 'values', label: 'Values' },
  ...POLICY_SUBJECT_OPTIONS,
];

/** Which attribute of that person. */
export type PolicyAttribute = 'department' | 'location' | 'jobRole' | 'profileId';
export const POLICY_ATTRIBUTES: { value: PolicyAttribute; label: string }[] = [
  { value: 'department', label: 'Department' },
  { value: 'location', label: 'Location' },
  { value: 'jobRole', label: 'Job Role' },
  { value: 'profileId', label: 'Identity ID' },
];

/** Fixed answers offered when the right-hand mode is Values (keyed by left attribute). */
export const POLICY_ATTRIBUTE_VALUES: Record<PolicyAttribute, string[]> = {
  department: ['Engineering', 'Finance', 'Legal', 'HR'],
  location: ['New York', 'London', 'Bangalore', 'Berlin', 'Remote'],
  jobRole: ['Engineer', 'Manager', 'Analyst', 'Director'],
  profileId: ['PRF-001', 'PRF-002', 'PRF-003', 'PRF-004'],
};

export const POLICY_OPERATORS: PolicyOperator[] = [
  { value: 'equals', label: 'Equals (=)' },
  { value: 'notEquals', label: 'Not Equals (≠)' },
];

const SUBJECT_LABEL: Record<string, string> = Object.fromEntries(POLICY_SUBJECTS.map((s) => [s.value, s.label]));
const ATTRIBUTE_LABEL: Record<string, string> = Object.fromEntries(POLICY_ATTRIBUTES.map((a) => [a.value, a.label]));

export interface PolicyOperand {
  subject: PolicySubject;
  attribute: PolicyAttribute;
}

/** `{ requester, department }` → `"requester.department"`. */
export function encodeOperand(o: PolicyOperand): string {
  return `${o.subject}.${o.attribute}`;
}
/** Parse a stored operand id into subject/attribute parts. Missing or unknown
    pieces stay empty so the row can show placeholders instead of inventing defaults. */
export function parseOperandParts(id?: string): { subject: PolicySubject | ''; attribute: PolicyAttribute | '' } {
  if (!id) return { subject: '', attribute: '' };
  if (!id.includes('.')) {
    return {
      subject: id in SUBJECT_LABEL ? (id as PolicySubject) : '',
      attribute: '',
    };
  }
  const [s, a] = id.split('.');
  return {
    subject: s in SUBJECT_LABEL ? (s as PolicySubject) : '',
    attribute: a in ATTRIBUTE_LABEL ? (a as PolicyAttribute) : '',
  };
}
/** `"requester.department"` → `{ requester, department }`; unknown/missing parts
    fall back to the first option so summaries always render something readable. */
export function decodeOperand(id?: string): PolicyOperand {
  const parts = parseOperandParts(id);
  return {
    subject: parts.subject || POLICY_SUBJECTS[0].value,
    attribute: parts.attribute || POLICY_ATTRIBUTES[0].value,
  };
}
/** True when an id is a real `<subject>.<attribute>` operand — distinguishes an
    approval-policy rule from a workflow-filter rule (which uses plain attribute ids). */
export function isPolicyOperand(id?: string): boolean {
  if (!id) return false;
  const [s, a] = id.split('.');
  return Boolean(s && a && s in SUBJECT_LABEL && a in ATTRIBUTE_LABEL);
}
/** True when the right-hand side is a fixed Values pick (not another subject). */
export function isPolicyLiteral(value?: string): boolean {
  return Boolean(value?.trim()) && !isPolicyOperand(value) && !(value! in SUBJECT_LABEL);
}
/** Value options for the left-hand attribute when right mode is Values. */
export function valuesForAttribute(attribute: PolicyAttribute): string[] {
  return POLICY_ATTRIBUTE_VALUES[attribute] ?? [];
}
/** Default / first value for an attribute, or empty when the catalog is empty. */
export function defaultValueForAttribute(attribute: PolicyAttribute): string {
  return valuesForAttribute(attribute)[0] ?? '';
}
/** `"requester.department"` → `"Requester Department"`. */
export function operandLabel(id?: string): string {
  const { subject, attribute } = decodeOperand(id);
  return `${SUBJECT_LABEL[subject]} ${ATTRIBUTE_LABEL[attribute]}`;
}

/** A fresh empty policy condition — selects stay on placeholders until the user picks. */
export function defaultPolicyRule(): ConditionRule {
  return newConditionRule();
}

/** Structured parts for hierarchical policy condition previews. */
export function policyRuleParts(r: ConditionRule): { attribute: string; operator: string; value: string } {
  return {
    attribute: operandLabel(r.attribute),
    operator: r.operator ? (OPERATOR_SYMBOL[r.operator] ?? r.operator) : '?',
    value: isPolicyOperand(r.value) ? operandLabel(r.value) : (r.value ?? '…'),
  };
}

/** One policy rule as plain text, e.g. "Requester Department = Engineering". */
export function policyRuleText(r: ConditionRule): string {
  const p = policyRuleParts(r);
  return `${p.attribute} ${p.operator} ${p.value}`;
}

// ---- Guidance (no AI): ready-made conditions, the next step, and a plain reading -------------

/** A ready-made condition: a name, what it means, and the rule it fills in. */
export interface PolicyConditionSuggestion {
  id: string;
  title: string;
  description: string;
  rule: Pick<ConditionRule, 'attribute' | 'operator' | 'value'>;
}

/** The conditions approval policies use most, offered as a starting point. */
export const POLICY_CONDITION_SUGGESTIONS: PolicyConditionSuggestion[] = [
  {
    id: 'same-department',
    title: "Requester's Department Same as Target User's",
    description: 'The requester and the target user work in the same department.',
    rule: { attribute: 'requester.department', operator: 'equals', value: 'targetUser.department' },
  },
  {
    id: 'cross-department',
    title: "Requester's Department Differs From Target User's",
    description: 'The requester asks for access for someone in another department.',
    rule: { attribute: 'requester.department', operator: 'notEquals', value: 'targetUser.department' },
  },
  {
    id: 'requester-is-resource-owner',
    title: 'Requester Is the Resource Owner',
    description: 'The person asking owns the resource being requested.',
    rule: { attribute: 'requester.profileId', operator: 'equals', value: 'resourceOwner.profileId' },
  },
  {
    id: 'target-finance',
    title: "Target User's Department Is Finance",
    description: 'The access is for someone in the Finance department.',
    rule: { attribute: 'targetUser.department', operator: 'equals', value: 'Finance' },
  },
  {
    id: 'requester-manager',
    title: "Requester's Job Role Is Manager",
    description: 'The person asking holds the Manager job role.',
    rule: { attribute: 'requester.jobRole', operator: 'equals', value: 'Manager' },
  },
  {
    id: 'remote-requester',
    title: "Requester's Location Is Remote",
    description: 'The requester works remotely.',
    rule: { attribute: 'requester.location', operator: 'equals', value: 'Remote' },
  },
  {
    id: 'different-location',
    title: "Requester's Location Differs From Target User's",
    description: 'The requester and the target user work in different locations.',
    rule: { attribute: 'requester.location', operator: 'notEquals', value: 'targetUser.location' },
  },
];

/** True when a row has nothing picked yet, so a suggestion can fill it in place. */
export function isBlankPolicyRule(r: ConditionRule): boolean {
  return !r.attribute && !r.operator && !r.value;
}

/** The one thing to pick next on a half-built row, in plain words; null once it is complete. */
export function policyRuleNextStep(r: ConditionRule, rightMode: PolicyRightMode | ''): string | null {
  const left = parseOperandParts(r.attribute);
  if (!left.subject) return 'Start with whose attribute to check, for example the Requester.';
  if (!left.attribute) return `Select which attribute of the ${SUBJECT_LABEL[left.subject]} to check, for example Department.`;
  if (!r.operator) return 'Select how to compare: Equals or Not Equals.';
  if (!rightMode) return 'Compare it with a fixed value, or with the same kind of attribute of another person.';
  if (rightMode === 'values') {
    return isPolicyLiteral(r.value) ? null : `Select the ${ATTRIBUTE_LABEL[left.attribute].toLowerCase()} to match, for example ${defaultValueForAttribute(left.attribute)}.`;
  }
  return isPolicyOperand(r.value) ? null : `Select which attribute of the ${SUBJECT_LABEL[rightMode]} to compare with.`;
}

/** A complete row as a sentence, e.g. "Requester Department is the same as Target User Department". */
export function policyRuleSentence(r: ConditionRule): string | null {
  if (!isPolicyOperand(r.attribute) || !r.operator || !r.value) return null;
  const left = operandLabel(r.attribute);
  const not = r.operator === 'notEquals' || r.operator === 'isNot';
  if (isPolicyOperand(r.value)) {
    return `${left} is ${not ? 'different from' : 'the same as'} ${operandLabel(r.value)}`;
  }
  return isPolicyLiteral(r.value) ? `${left} is ${not ? 'not ' : ''}${r.value}` : null;
}
