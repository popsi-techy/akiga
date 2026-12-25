/**
 * Reports — the one catalogue behind the Reports hub.
 *
 * Three things live here that used to be three modules: the operational registers an
 * administrator runs, the compliance packages an assessor asks for, and the schedules that
 * produce the second on a cadence. They are one module because they are one question asked
 * at three altitudes — *what does our access look like*, *can we prove it*, and *prove it
 * again every quarter without being asked* — and because a compliance package is literally
 * a set of operational registers sealed together.
 *
 * Custom analytics is deliberately **not** here: it already exists as Governance Analytics
 * V2, and the hub reads that module rather than copying its templates into a fourth list.
 *
 * Read-only seed. Nothing on this screen is editable yet except a schedule's enabled flag,
 * so there is no store and no localStorage — when the first write lands, it follows the
 * pattern in `data/connection-events.ts` rather than growing a second one here.
 */

import type { StatusIntent } from '@ds/components';

/* ------------------------------------------------------------------ status */

/**
 * Every state anything in this module can be in, and the chip it renders as.
 *
 * One table, because the alternative is what the screenshots show: "Launched" tinted blue
 * in a campaign list, "Partial" tinted yellow in a clause matrix and "Skipped" tinted grey
 * in a schedule table, each decided at its own call site, and none of them able to tell you
 * why. Here the mapping is a fact about the domain — a run that is going is `info`, a
 * requirement half-covered is `warning`, a thing not built yet is `neutral` — and every
 * table in the hub reads it from the same place.
 *
 * `warning` rather than a literal orange for Partial: the visual language reserves brand
 * orange for selection and the current step (§5.1), so a status may not spend it. The
 * warning token is the amber the rest of the product already uses for "attention, not
 * failure", which is exactly what a partially evidenced clause is.
 */
export type ReportState =
  // operational runs
  | 'launched'
  | 'completed'
  | 'failed'
  // compliance evidence
  | 'evidenced'
  | 'partial'
  | 'notEvidenced'
  // a clause IGA could evidence, but whose register is not available yet
  | 'notAvailable'
  // a clause outside what an IGA platform can evidence (log protection, for one)
  | 'outOfScope'
  // a package's own lifecycle: being sealed, ready to download, or stopped by the reader
  | 'sealing'
  | 'ready'
  | 'canceled'
  // schedules
  | 'enabled'
  | 'paused'
  | 'skipped'
  | 'neverRun'
  // anything catalogued but not built
  | 'comingSoon';

export const REPORT_STATE: Record<ReportState, { label: string; intent: StatusIntent }> = {
  launched: { label: 'Launched', intent: 'info' },
  completed: { label: 'Completed', intent: 'success' },
  failed: { label: 'Failed', intent: 'danger' },

  evidenced: { label: 'Evidenced', intent: 'success' },
  partial: { label: 'Partial', intent: 'warning' },
  notEvidenced: { label: 'Not Evidenced', intent: 'danger' },
  notAvailable: { label: 'Not Available', intent: 'danger' },
  // Neutral, not red: nothing in IGA is failing; the evidence has to come from elsewhere.
  outOfScope: { label: 'Outside Product Scope', intent: 'neutral' },

  sealing: { label: 'In Progress', intent: 'info' },
  ready: { label: 'Ready', intent: 'success' },
  canceled: { label: 'Canceled', intent: 'neutral' },

  enabled: { label: 'Enabled', intent: 'success' },
  paused: { label: 'Paused', intent: 'neutral' },
  skipped: { label: 'Skipped', intent: 'warning' },
  neverRun: { label: 'Never Run', intent: 'neutral' },

  comingSoon: { label: 'Coming Soon', intent: 'neutral' },
};

/* ------------------------------------------------------------ navigation */

/**
 * Where Custom Analytics lives, for the pages that live under it.
 *
 * Governance Analytics V2 kept its own routes when it moved into the hub — the builder, the
 * template gallery and the report view are all still at `/iga/governance-analytics-v2/*`.
 * What it lost was its sidebar entry, and with it any reason for a reader arriving from
 * Reports to be told they are in "Governance Analytics V2": the trail has to lead back to
 * the tab they came from, not to a module that no longer appears in the navigation.
 *
 * Exported as one constant rather than repeated at four call sites, because a trail that
 * disagrees with itself between two screens of the same flow is worse than no trail.
 */
export const CUSTOM_ANALYTICS_CRUMBS = [
  { label: 'Reports', href: '/iga/reports' },
  { label: 'Custom Reports', href: '/iga/reports?tab=custom' },
] as const;

/* ------------------------------------------------- operational registers */

export type ReportCategory = 'access' | 'identity' | 'governance' | 'security';

export const REPORT_CATEGORY_LABEL: Record<ReportCategory, string> = {
  access: 'Access',
  identity: 'Identity',
  governance: 'Governance',
  security: 'Security',
};

export interface OperationalReport {
  id: string;
  name: string;
  description: string;
  category: ReportCategory;
  /** Where it opens. Absent means the register is catalogued but not built. */
  href?: string;
  /** Rows the last run returned — the reader's cue to how big this thing is. */
  rows?: number;
  /**
   * Whether the view carries an evidence header.
   *
   * Only the registers an assessor quotes need one: the provenance block states the
   * definition version, the window, that these are current records rather than a
   * reconstruction, and that the screen is unsealed. A campaign list is read by the person
   * running the campaigns, who needs none of that — and eleven rows of provenance above an
   * operational list is eleven rows they scroll past every time.
   */
  provenance?: boolean;
  /** What kind of report it is and what it is about, shown on its card, e.g. Activity · Access. */
  tags?: string[];
  /**
   * An inventory: read as it stood at one moment ("as at"), or what was created over a period.
   * The page then offers the as-at dates instead of only a reporting period.
   */
  pointInTime?: boolean;
  /**
   * Kept off the Reports tab. Prototype only: a report the compliance mapping still cites while
   * the catalogue is being redefined, so evidence links keep working until it is remapped.
   */
  hidden?: boolean;
}

/**
 * The register catalogue.
 *
 * Two are built — the Access Assignment Register and the Access Certification Campaign
 * Report. The rest are catalogued and keep their place with a Coming soon tag rather than
 * being hidden: an administrator deciding whether IGA can answer a question needs to know
 * what it *will* answer, and a card marked "Coming soon" says that more honestly than an
 * absence — the same rule the Audit Logs landing page already follows.
 *
 * A register earns its `href` when it has a view behind it, and not before. A card that
 * opens a 404 is worse than a card that says it is not ready.
 */
export const OPERATIONAL_REPORTS: OperationalReport[] = [
  {
    id: 'identity-and-account-inventory',
    name: 'Identity and Account Inventory',
    description:
      'Every account governed by the platform with its owning identity, application, status and classification, as at the reporting date.',
    category: 'identity',
    href: '/iga/reports/view/identity-and-account-inventory',
    pointInTime: true,
    tags: ['Inventory', 'Identity'],
  },
  {
    id: 'access-assignment-register',
    name: 'Access Assignment Register',
    description:
      'Every entitlement held on every governed account, with who granted it, when, and on what justification, as at the reporting date.',
    category: 'access',
    href: '/iga/reports/view/access-assignment-register',
    tags: ['Inventory', 'Access'],
  },
  {
    id: 'access-certification',
    name: 'Access Certification',
    description:
      'Reviewer decisions per access item for access certifications closing in the period, with justification and decision time.',
    category: 'governance',
    href: '/iga/reports/view/access-certification',
    tags: ['Activity', 'Access Certification'],
  },
  {
    id: 'access-request-and-approval',
    name: 'Access Request and Approval',
    description:
      'Every access request in the period with its approval chain, decision, justification and service-level attainment.',
    category: 'access',
    href: '/iga/reports/view/access-request-and-approval',
    tags: ['Activity', 'Access Requests'],
  },
  {
    id: 'access-change-and-revocation',
    name: 'Access Change and Revocation',
    description:
      'Entitlement assignments granted, revoked or removed during the reporting period, with who granted them and when each change took effect.',
    category: 'access',
    href: '/iga/reports/view/access-change-and-revocation',
    tags: ['Activity', 'Access'],
  },
  // DEMO ONLY: a report with columns and no rows, to show how an empty report reads in a
  // package and its preview. Remove with its REPORT_CODE, register builder and SAMA row.
  {
    id: 'empty-dummy-report',
    name: 'EmptyDummyReport',
    description: 'Demo report with no rows, to show the empty state in a package and its preview.',
    category: 'access',
    href: '/iga/reports/view/empty-dummy-report',
    tags: ['Activity', 'Access'],
  },
  {
    id: 'access-revocation-timeline',
    name: 'Access Revocation Timeline',
    description:
      'Every revocation instructed during the reporting period, whether the application confirmed it, and how long it took.',
    category: 'access',
    href: '/iga/reports/view/access-revocation-timeline',
    tags: ['Activity', 'Access'],
  },
  {
    id: 'access-exceptions-and-open-items',
    name: 'Access Exceptions and Open Items',
    description:
      'Time-bound entitlement assignments and their expiry dates, including exceptions that remain active past the date they were due to end.',
    category: 'access',
    href: '/iga/reports/view/access-exceptions-and-open-items',
    tags: ['Operational', 'Access'],
  },
  {
    id: 'role-and-entitlement-governance',
    name: 'Role and Entitlement Governance',
    description:
      'Every entitlement, business role and technical role with its owners and whether it is still current.',
    category: 'governance',
    href: '/iga/reports/view/role-and-entitlement-governance',
    pointInTime: true,
    tags: ['Inventory', 'Roles and Entitlements'],
  },
  {
    id: 'orphan-and-dormant-accounts',
    name: 'Orphan and Dormant Accounts',
    description:
      'Accounts not linked to any identity, and accounts that are no longer active.',
    category: 'identity',
    href: '/iga/reports/view/orphan-and-dormant-accounts',
    pointInTime: true,
    tags: ['Operational', 'Identity'],
  },
  {
    id: 'sod-breaches',
    name: 'SoD Breaches Report',
    description:
      'Segregation of duties violations with the conflicting rule, when each was found, and whether remediation is still open.',
    category: 'governance',
    href: '/iga/reports/view/sod-breaches',
    tags: ['SoD'],
  },
  {
    id: 'jml-drift-analysis',
    name: 'JML Drift Analysis',
    description:
      'Access at join compared with access now, surfacing movers who kept entitlements from a role they left behind.',
    category: 'identity',
    hidden: true,
  },
  {
    id: 'privileged-and-remote-access',
    name: 'Privileged and Remote Access',
    description:
      'Privileged access and grants to sensitive or remotely reachable systems, with the classification that brought each into scope.',
    category: 'security',
    hidden: true,
  },
  {
    id: 'admin-audit',
    name: 'Admin Audit Report',
    description:
      'Tenant configuration changes, with who edited each setting, when, and the value before and after the change.',
    category: 'security',
    hidden: true,
  },
];

/* ------------------------------------------------- compliance frameworks */

export interface ComplianceFramework {
  id: string;
  name: string;
  /** The published version being evidenced against — an assessor quotes it back. */
  version: string;
  description: string;
  /** The evidence page's own title and line, saying what the page is for (falls back to name and description). */
  pageTitle?: string;
  pageDescription?: string;
  /** Absent means catalogued, not built. */
  href?: string;
  clausesInScope?: number;
  /**
   * The package is a set of reports with no mapping to the framework's own controls, so its page
   * lists the reports instead of control considerations and counts reports, not controls.
   */
  unmapped?: boolean;
}

export const COMPLIANCE_FRAMEWORKS: ComplianceFramework[] = [
  {
    id: 'sama-csf',
    name: 'SAMA Cyber Security Framework',
    version: 'SAMA CSF 1.0',
    description:
      'Identity and access evidence, mapped to each SAMA CSF clause.',
    pageTitle: 'SAMA CSF Evidence Packages',
    pageDescription: 'Evidence from the product’s reports for clause 3.3.5, Identity and Access Management.',
    href: '/iga/reports/compliance/sama-csf',
    clausesInScope: 15,
  },
  {
    id: 'iso-27001',
    name: 'ISO/IEC 27001:2022',
    version: 'ISO 27001',
    description:
      'Identity and access reports for your ISO/IEC 27001 audit, in one package.',
    pageTitle: 'ISO/IEC 27001 Evidence Packages',
    pageDescription: 'Identity and access governance evidence for your ISO/IEC 27001:2022 audit.',
    href: '/iga/reports/compliance/iso-27001',
    unmapped: true,
  },
  {
    id: 'pci-dss-v4',
    name: 'PCI DSS v4.0',
    version: 'PCI DSS v4.0',
    description:
      'Access and account lifecycle evidence, mapped to PCI DSS requirements.',
  },
];

export const frameworkById = (id: string) => COMPLIANCE_FRAMEWORKS.find((f) => f.id === id) ?? null;

export interface ComplianceClause {
  id: string;
  clause: string;
  subClause: string;
  /** The control consideration in the framework's own numbering, order and words (verbatim). */
  requirement: string;
  /** The parent item the control consideration sits under, e.g. "4.b"; its text is in SAMA_GROUPS. */
  group?: string;
  /** What closes a Not Available gap: the one thing to do in the product. */
  action?: string;
  /** The button that does it, and where it goes, e.g. "Start Access Review". */
  actionLabel?: string;
  actionHref?: string;
  /** For a requirement outside IGA: where its evidence comes from instead. */
  source?: string;
  /** The same, as a short system name for a chip, e.g. "PAM System". */
  sourceSystem?: string;
  ref: string;
  /** The operational register that evidences it, when one does. */
  evidencedBy?: string;
  /** The register's id, so a clause row can open the thing that evidences it. */
  evidencedById?: string;
  state: Extract<ReportState, 'evidenced' | 'partial' | 'notAvailable' | 'outOfScope'>;
  /** Why a Partial clause is only partly answered, in the words an assessor would use. */
  gapNote?: string;
  /** What completes a Partial gap: the one thing to do, said as an instruction. */
  gapFix?: string;
  /** The report looked for problems in the scope and found none: evidence in itself. */
  noneFound?: boolean;
}

/** The ID a framework cites each report by. One per report, the same in every framework. */
export const REPORT_CODE: Record<string, string> = {
  'identity-and-account-inventory': 'E01',
  'access-assignment-register': 'E02',
  'jml-drift-analysis': 'E03',
  'access-request-and-approval': 'E04',
  'access-certification': 'E05',
  'role-and-entitlement-governance': 'E06',
  'privileged-and-remote-access': 'E07',
  'sod-breaches': 'E08',
  'access-exceptions-and-open-items': 'E09',
  'access-change-and-revocation': 'E10',
  'access-revocation-timeline': 'E11',
  'empty-dummy-report': 'E99', // DEMO ONLY
  'orphan-and-dormant-accounts': 'E13',
  'admin-audit': 'E14',
};

/**
 * The clauses of the other frameworks each report is tagged with. Illustrative until those
 * frameworks have their own clause lists: it shows one report serving several frameworks.
 */
export const OTHER_FRAMEWORK_TAGS: Record<string, string[]> = {
  'identity-and-account-inventory': ['ISO 27001 A.5.16'],
  'access-assignment-register': ['ISO 27001 A.5.15', 'PCI DSS 7.2.2'],
  'jml-drift-analysis': ['ISO 27001 A.5.18', 'PCI DSS 8.2.5'],
  'access-request-and-approval': ['ISO 27001 A.5.18', 'PCI DSS 7.2.3'],
  'access-certification': ['ISO 27001 A.5.18', 'PCI DSS 7.2.4'],
  'privileged-and-remote-access': ['ISO 27001 A.8.2'],
  'access-change-and-revocation': ['PCI DSS 8.2.4'],
  'orphan-and-dormant-accounts': ['PCI DSS 8.2.6'],
  'sod-breaches': ['ISO 27001 A.5.3'],
  'admin-audit': ['ISO 27001 A.8.15', 'PCI DSS 10.2.1.2'],
};

/** SAMA CSF domain titles, keyed by number: the context above a subdomain such as 3.3.5. */
export const SAMA_DOMAINS: Record<string, string> = {
  '3.3': 'Cyber Security Operations and Technology',
};

/** The lead-in of a numbered control consideration whose lettered items are listed under it. */
export const SAMA_LEADS: Record<string, string> = {
  '3.3.5 4': 'The identity and access management policy should include:',
};

/**
 * A short name per control consideration and parent item, keyed by its number. The rulebook's own
 * words are long, lower-case fragments; the name is what a reader scans, the verbatim text sits
 * under it for the auditor.
 */
export const SAMA_TITLES: Record<string, string> = {
  '1': 'Access Policy Defined and Approved',
  '2': 'Policy Compliance Monitoring',
  '3': 'Control Effectiveness Evaluation',
  '4': 'Access Policy Contents',
  '4.a': 'Need-to-Know Access Requirements',
  '4.b': 'User Access Management',
  '4.b.1': 'All User Types Covered',
  '4.b.2': 'HR-Initiated Joiner, Mover and Leaver Changes',
  '4.b.3': 'Third-Party Changes by an Accountable Party',
  '4.b.4': 'Formal Access Request Approval',
  '4.b.5': 'Timely Access Changes',
  '4.b.6': 'Periodic Access Review',
  '4.b.7': 'Access Request Audit Trail',
  '4.c': 'Automated Access Management',
  '4.d': 'Centralized Identity and Access Management',
  '4.e': 'Multi-Factor Authentication for Critical Systems',
  '4.f': 'Privileged and Remote Access',
  '4.f.1': 'Restricted Privileged and Remote Access',
  '4.f.2': 'Privileged Account Review',
  '4.f.3': 'Individual Accountability',
  '4.f.4': 'Shared Privileged Accounts',
};

/** Parent items that have numbered items under them, verbatim. */
export const SAMA_GROUPS: Record<string, string> = {
  '4.b': 'user access management (e.g., joiners, movers, leavers)',
  '4.f': 'privileged and remote access management, which should address',
};

export const SAMA_CLAUSES: ComplianceClause[] = [
  {
    id: 'c-1',
    clause: '3.3.5',
    subClause: 'N/A',
    requirement: 'Identity and Access Management',
    ref: 'N/A',
    state: 'outOfScope',
  },
  {
    id: 'c-2',
    clause: '3.3.5',
    subClause: '1',
    requirement:
      'The identity and access management policy, including the responsibilities and accountabilities, should be defined, approved and implemented.',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the approved policy document and its governance records.',
    sourceSystem: 'Policy Document',
  },
  {
    id: 'c-3',
    clause: '3.3.5',
    subClause: '2',
    requirement:
      'The compliance with the identity and access policy should be monitored.',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by compliance monitoring and internal audit records.',
    sourceSystem: 'Internal Audit',
  },
  {
    id: 'c-4',
    clause: '3.3.5',
    subClause: '3',
    requirement:
      'The effectiveness of the cyber security controls within the identity and access management policy should be measured and periodically evaluated.',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by control effectiveness assessments.',
    sourceSystem: 'Control Assessments',
  },
  {
    id: 'c-5',
    clause: '3.3.5',
    subClause: '4.a',
    requirement:
      'business requirements for access control (i.e., need-to-have and need-to-know)',
    ref: 'E02',
    evidencedBy: 'Access Assignment Register',
    evidencedById: 'access-assignment-register',
    state: 'partial',
    gapNote: 'Shows who holds access, not the business need behind it.',
    gapFix: 'Attach the approved requests behind these assignments, or certify them in an access review.',
  },
  {
    id: 'c-5b',
    clause: '3.3.5',
    subClause: '4.a',
    requirement:
      'business requirements for access control (i.e., need-to-have and need-to-know)',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the documented business requirements for access control.',
    sourceSystem: 'Policy Document',
  },
  {
    id: 'c-5c',
    clause: '3.3.5',
    subClause: '4.a',
    requirement:
      'business requirements for access control (i.e., need-to-have and need-to-know)',
    ref: 'E07',
    state: 'outOfScope',
    source: 'Evidenced by the privileged access management system.',
    sourceSystem: 'PAM System',
  },
  {
    id: 'c-6',
    clause: '3.3.5',
    subClause: '4.b.1',
    group: '4.b',
    requirement:
      'all identified user types should be covered (i.e., internal staff, third parties)',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the identity source of record and the workforce registry.',
    sourceSystem: 'Identity Source',
  },
  {
    id: 'c-7',
    clause: '3.3.5',
    subClause: '4.b.2',
    group: '4.b',
    requirement:
      'changes of job status or job positions for internal staff (e.g. joiner, mover and leaver) should be instigated by the human resources department',
    ref: 'N/A',
    state: 'outOfScope',
    source: "Evidenced by the human resources system's joiner, mover and leaver records.",
    sourceSystem: 'HR System',
  },
  {
    id: 'c-8',
    clause: '3.3.5',
    subClause: '4.b.3',
    group: '4.b',
    requirement:
      'changes for external staff or third parties should be instigated by the appointed accountable party',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the third-party onboarding and offboarding records.',
    sourceSystem: 'Third-Party Records',
  },
  {
    id: 'c-9',
    clause: '3.3.5',
    subClause: '4.b.4',
    group: '4.b',
    requirement:
      'user access requests are formally approved in accordance with business and compliance requirements (i.e., need-to-have and need-to-know to avoid unauthorized access and (un)intended data leakage))',
    ref: 'E04',
    evidencedBy: 'Access Request and Approval',
    evidencedById: 'access-request-and-approval',
    state: 'evidenced',
  },
  {
    id: 'c-10',
    clause: '3.3.5',
    subClause: '4.b.5',
    group: '4.b',
    requirement:
      'changes in access rights should be processed in a timely manner',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the change management and provisioning records.',
    sourceSystem: 'Provisioning Records',
  },
  {
    id: 'c-11',
    clause: '3.3.5',
    subClause: '4.b.6',
    group: '4.b',
    requirement:
      'periodically user access rights and profiles should be reviewed',
    ref: 'E05',
    evidencedBy: 'Access Certification',
    evidencedById: 'access-certification',
    state: 'evidenced',
  },
  {
    id: 'c-11b',
    clause: '3.3.5',
    subClause: '4.b.6',
    group: '4.b',
    requirement:
      'periodically user access rights and profiles should be reviewed',
    ref: 'E06',
    evidencedBy: 'Role and Entitlement Governance',
    evidencedById: 'role-and-entitlement-governance',
    state: 'evidenced',
  },
  {
    id: 'c-12',
    clause: '3.3.5',
    subClause: '4.b.7',
    group: '4.b',
    requirement:
      'an audit trail of submitted, approved and processed user access requests and revocation requests should be established',
    ref: 'E04',
    evidencedBy: 'Access Request and Approval',
    evidencedById: 'access-request-and-approval',
    state: 'partial',
    gapNote: 'Records access requests and their approvals, but not revocation requests.',
    gapFix: 'Raise revocations as access requests so each removal has a requester and an approver, or attach the ticket records that do.',
  },
  {
    id: 'c-13',
    clause: '3.3.5',
    subClause: '4.b.7',
    group: '4.b',
    requirement:
      'an audit trail of submitted, approved and processed user access requests and revocation requests should be established',
    ref: 'E10',
    evidencedBy: 'Access Change and Revocation',
    evidencedById: 'access-change-and-revocation',
    state: 'partial',
    gapNote: 'Shows what was removed and when, but not who requested or approved the removal.',
    gapFix: 'Raise revocations as access requests so each removal has a requester and an approver, or attach the ticket records that do.',
  },
  {
    id: 'c-13b',
    clause: '3.3.5',
    subClause: '4.b.7',
    group: '4.b',
    requirement:
      'an audit trail of submitted, approved and processed user access requests and revocation requests should be established',
    ref: 'E11',
    evidencedBy: 'Access Revocation Timeline',
    evidencedById: 'access-revocation-timeline',
    state: 'evidenced',
  },
  // DEMO ONLY: the empty dummy report, on a sub-clause that is already partial so no count moves.
  {
    id: 'c-13-demo-empty',
    clause: '3.3.5',
    subClause: '4.b.7',
    group: '4.b',
    requirement:
      'an audit trail of submitted, approved and processed user access requests and revocation requests should be established',
    ref: 'E99',
    evidencedBy: 'EmptyDummyReport',
    evidencedById: 'empty-dummy-report',
    state: 'evidenced',
  },
  {
    id: 'c-14',
    clause: '3.3.5',
    subClause: '4.c',
    requirement:
      'user access management should be supported by automation',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the identity and access management architecture and operating procedures.',
    sourceSystem: 'IAM Architecture',
  },
  {
    id: 'c-15',
    clause: '3.3.5',
    subClause: '4.d',
    requirement:
      'centralization of the identity and access management function',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the identity and access management architecture and operating procedures.',
    sourceSystem: 'IAM Architecture',
  },
  {
    id: 'c-16',
    clause: '3.3.5',
    subClause: '4.e',
    requirement:
      'multi-factor authentication for sensitive and critical systems and profiles',
    ref: 'E12',
    state: 'outOfScope',
    source: 'Evidenced by the authentication provider.',
    sourceSystem: 'Authentication Provider',
  },
  {
    id: 'c-17',
    clause: '3.3.5',
    subClause: '4.f.1',
    group: '4.f',
    requirement:
      'the allocation and restricted use of privileged and remote access, specifying: (a) multi-factor authentication should be used for all remote access; (b) multi-factor authentication should be used for privilege access on critical systems based on a risk assessment',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the authentication provider and the privileged access management system.',
    sourceSystem: 'Authentication Provider and PAM System',
  },
  {
    id: 'c-18',
    clause: '3.3.5',
    subClause: '4.f.2',
    group: '4.f',
    requirement:
      'the periodic review of users with privileged and remote accounts',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the privileged access management system.',
    sourceSystem: 'PAM System',
  },
  {
    id: 'c-19',
    clause: '3.3.5',
    subClause: '4.f.3',
    group: '4.f',
    requirement:
      'individual accountability',
    ref: 'E04',
    evidencedBy: 'Access Request and Approval',
    evidencedById: 'access-request-and-approval',
    state: 'partial',
    gapNote: 'Ties each grant to a named person, but not the use of shared or privileged accounts.',
    gapFix: 'Attach PAM session logs for shared and privileged accounts.',
  },
  {
    id: 'c-19b',
    clause: '3.3.5',
    subClause: '4.f.3',
    group: '4.f',
    requirement:
      'individual accountability',
    ref: 'E13',
    evidencedBy: 'Orphan and Dormant Accounts',
    evidencedById: 'orphan-and-dormant-accounts',
    state: 'evidenced',
  },
  {
    id: 'c-20a',
    clause: '3.3.5',
    subClause: '4.f.4.a',
    group: '4.f',
    requirement:
      'limitation and monitoring',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the privileged access management system.',
    sourceSystem: 'PAM System',
  },
  {
    id: 'c-20b',
    clause: '3.3.5',
    subClause: '4.f.4.b',
    group: '4.f',
    requirement:
      'confidentiality of passwords',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the privileged access management system.',
    sourceSystem: 'PAM System',
  },
  {
    id: 'c-20c',
    clause: '3.3.5',
    subClause: '4.f.4.c',
    group: '4.f',
    requirement:
      'changing passwords frequently and at the end of each session',
    ref: 'N/A',
    state: 'outOfScope',
    source: 'Evidenced by the privileged access management system.',
    sourceSystem: 'PAM System',
  },
];

/** The reports of the ISO/IEC 27001 package, in Report ID order. */
const ISO_REPORT_IDS = [
  'identity-and-account-inventory',
  'access-assignment-register',
  'access-request-and-approval',
  'access-certification',
  'role-and-entitlement-governance',
  'sod-breaches',
  'access-exceptions-and-open-items',
  'access-change-and-revocation',
  'access-revocation-timeline',
  'orphan-and-dormant-accounts',
];

/** One evidence row per report, so an unmapped package is read and sealed like a mapped one. */
const ISO_REPORTS: ComplianceClause[] = [
  { id: 'iso-reports', clause: 'Reports', subClause: 'N/A', requirement: 'Reports in the Package', ref: 'N/A', state: 'outOfScope' },
  ...ISO_REPORT_IDS.map((id): ComplianceClause => {
    const report = OPERATIONAL_REPORTS.find((r) => r.id === id) as OperationalReport;
    return {
      id: `iso-${id}`,
      clause: 'Reports',
      subClause: REPORT_CODE[id],
      requirement: report.name,
      ref: REPORT_CODE[id],
      evidencedBy: report.name,
      evidencedById: id,
      state: 'evidenced',
    };
  }),
];

export const clausesForFramework = (frameworkId: string): ComplianceClause[] =>
  frameworkId === 'sama-csf' ? SAMA_CLAUSES : frameworkId === 'iso-27001' ? ISO_REPORTS : [];

/** How many clauses sit in each state — the coverage strip, and the readiness KPI. */
export function clauseCoverage(clauses: ComplianceClause[]) {
  return {
    evidenced: clauses.filter((c) => c.state === 'evidenced').length,
    partial: clauses.filter((c) => c.state === 'partial').length,
    notAvailable: clauses.filter((c) => c.state === 'notAvailable').length,
    outOfScope: clauses.filter((c) => c.state === 'outOfScope').length,
    total: clauses.length,
  };
}

/**
 * A gap is a clause an assessor would open the package and fail to find an answer for.
 *
 * Partial counts. A clause evidenced by a register that only holds current state, when the
 * requirement asks about a period, reads as answered right up until someone checks — which
 * is the worst moment to discover it.
 */
export const evidenceGaps = (clauses: ComplianceClause[]) =>
  clauses.filter((c) => c.state === 'notAvailable' || c.state === 'partial');

/**
 * Why a clause is a gap, as one sentence: the reason shown beside its status and in the gap
 * list, so a reader knows what to fix without opening the report.
 */
export function gapReason(clause: ComplianceClause): string | null {
  if (clause.state === 'notAvailable') {
    // A report that exists but holds nothing for the scope; the next step says what fills it.
    return clause.evidencedBy ? `${clause.evidencedBy} (${clause.ref}) has no data in this scope.` : 'No report covers this clause yet.';
  }
  if (clause.state === 'partial') {
    return clause.gapNote ?? 'The attached report answers part of the requirement, usually current state where the clause asks about a period.';
  }
  return null;
}

/** The seal a package would carry if it were sealed right now. */
export function sealOutcome(clauses: ComplianceClause[]): Extract<ReportState, 'evidenced' | 'partial' | 'notEvidenced'> {
  // Only clauses IGA can answer decide the seal; "Outside IGA Scope" does not count.
  const { evidenced, total, outOfScope } = clauseCoverage(clauses);
  const inScope = total - outOfScope;
  if (evidenced === inScope && inScope > 0) return 'evidenced';
  if (evidenced === 0) return 'notEvidenced';
  return 'partial';
}

/**
 * The scope and disclaimer that frames every evidence package for a framework: what the
 * package is, what it is not (a certification — none exists), who stays responsible, and the
 * boundary of the evidence.
 *
 * It lives here, not at a call site, because two surfaces state the same fact and it must
 * read identically in both: the framework detail page states it as provenance the reader sees
 * before trusting the matrix, and the Know More modal states it in full.
 * A disclaimer that is worded two ways is a disclaimer that means neither.
 *
 * `summary` is the InfoBanner copy (~two lines with the title); `full` is the complete statement.
 */
export function scopeOfEvidence(frameworkName: string): { summary: string; full: string } {
  return {
    summary:
      `Governance evidence for your own assessment, not a certification.`,
    full:
      `This package contains identity and access governance evidence generated by this platform to ` +
      `support the organization's own assessment against applicable requirements of the ${frameworkName}. ` +
      `It is not a certification of compliance, and no such certification scheme exists. The organization ` +
      `remains responsible for assessing control effectiveness, determining its maturity level, addressing ` +
      `findings and obtaining required approvals. Evidence is limited to the identity governance scope ` +
      `described in this package and to the systems onboarded to the platform.`,
  };
}

/* ---------------------------------------------------- sealed packages */

/** What one report contributed when a package was generated. Fixed then, whatever the data says later. */
export interface PackagedReport {
  id: string;
  outcome: 'data' | 'noneFound' | 'leftOut';
}

/** The reports of a framework's clauses, as a package generated from them records them. */
export function packagedReports(clauses: ComplianceClause[]): PackagedReport[] {
  const ids = [...new Set(clauses.map((c) => c.evidencedById).filter(Boolean) as string[])];
  return ids.map((id) => {
    const mine = clauses.filter((c) => c.evidencedById === id);
    const outcome = mine.every((c) => c.state === 'notAvailable') ? 'leftOut' : mine.some((c) => c.noneFound) ? 'noneFound' : 'data';
    return { id, outcome };
  });
}

/** Sample record: every report had data, except those named. */
const sampleRecord = (clauses: ComplianceClause[], except: Record<string, PackagedReport['outcome']> = {}) =>
  packagedReports(clauses).map((r) => ({ ...r, outcome: except[r.id] ?? r.outcome }));

export interface SealedPackage {
  id: string;
  frameworkId: string;
  periodFrom: string;
  periodTo: string;
  sealedAt: string;
  generatedBy: string;
  trigger: 'Manual' | 'Scheduled';
  /** Shown in full, not truncated — it is the reference an assessor quotes back. */
  sha256: string;
  state: Extract<ReportState, 'evidenced' | 'partial' | 'notEvidenced'>;
  /** Where the package itself is: still being sealed, ready to download, or canceled. @default 'ready' */
  status?: Extract<ReportState, 'sealing' | 'ready' | 'canceled' | 'failed'>;
  /** What went in and what was left out, recorded when it was generated. */
  reports: PackagedReport[];
}

export const SEALED_PACKAGES: SealedPackage[] = [
  {
    id: 'PKG-1B84C955-D6D',
    frameworkId: 'sama-csf',
    periodFrom: '2026-01-01',
    periodTo: '2026-09-16',
    sealedAt: '2026-09-16T10:03:00.000Z',
    generatedBy: 'catherine.brown@acme.com',
    trigger: 'Manual',
    sha256: 'f7e7d7dc4463a1b0c9d2e5f4a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9',
    state: 'partial',
    reports: sampleRecord(SAMA_CLAUSES),
  },
  {
    id: 'PKG-5A64486B-E98',
    frameworkId: 'sama-csf',
    periodFrom: '2026-01-01',
    periodTo: '2026-09-15',
    sealedAt: '2026-09-15T16:51:00.000Z',
    generatedBy: 'scheduler',
    trigger: 'Scheduled',
    sha256: '76aeb12bcd82f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8',
    state: 'partial',
    reports: sampleRecord(SAMA_CLAUSES),
  },
  {
    id: 'PKG-F6902F6F-3CB',
    frameworkId: 'sama-csf',
    periodFrom: '2026-07-01',
    periodTo: '2026-09-15',
    sealedAt: '2026-09-15T16:26:00.000Z',
    generatedBy: 'catherine.brown@acme.com',
    trigger: 'Manual',
    sha256: '42295a79f48d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f',
    state: 'partial',
    reports: sampleRecord(SAMA_CLAUSES, { 'access-certification': 'leftOut' }),
  },
  {
    id: 'PKG-9C41E7A2-7F3',
    frameworkId: 'iso-27001',
    periodFrom: '2026-04-01',
    periodTo: '2026-06-30',
    sealedAt: '2026-07-06T09:20:00.000Z',
    generatedBy: 'catherine.brown@acme.com',
    trigger: 'Manual',
    sha256: '9c41e7a27f3b8d05e6a1c4f2b7d9083e5a6c1f4d2b8e7093a5d6c4f1e2b3a798',
    state: 'partial',
    reports: sampleRecord(ISO_REPORTS, { 'access-certification': 'leftOut', 'sod-breaches': 'noneFound' }),
  },
];

export const packagesForFramework = (frameworkId: string) =>
  SEALED_PACKAGES.filter((p) => p.frameworkId === frameworkId);

/**
 * The package sealed most recently, across every framework.
 *
 * "Last delivered" is a fact about the tenant, not about a framework, so it is not scoped:
 * a reader arriving at the hub wants to know whether anything has come out of here lately,
 * and which framework it belonged to is the second question, answered by where it links.
 */
export function latestSealedPackage(packages: SealedPackage[] = SEALED_PACKAGES): SealedPackage | null {
  return packages.slice().sort((a, b) => b.sealedAt.localeCompare(a.sealedAt))[0] ?? null;
}

/* --------------------------------------------------------- schedules */

export type Cadence = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Annual';

export interface ReportSchedule {
  id: string;
  name: string;
  frameworkId: string;
  frameworkLabel: string;
  cadence: Cadence;
  /** The window each run covers, stored as a rule rather than as dates. */
  covers: string;
  timezone: string;
  lastRunAt?: string;
  lastRunState: Extract<ReportState, 'completed' | 'failed' | 'skipped' | 'neverRun'>;
  /** The next firing, as an instant. Drives the hub's first KPI. */
  nextRunAt: string;
  enabled: boolean;
  recipients: string[];
}

export const REPORT_SCHEDULES: ReportSchedule[] = [
  {
    id: 'sch-1',
    name: 'SAMA_Quarterly_Package',
    frameworkId: 'sama-csf',
    frameworkLabel: 'SAMA CSF',
    cadence: 'Quarterly',
    covers: 'Previous calendar quarter',
    timezone: 'Asia/Kolkata',
    lastRunAt: '2026-09-09T02:00:00.000Z',
    lastRunState: 'skipped',
    nextRunAt: '2026-10-01T02:00:00.000Z',
    enabled: true,
    recipients: ['compliance@xecurify.com'],
  },
  {
    id: 'sch-2',
    name: 'SAMA_Annual_Package',
    frameworkId: 'sama-csf',
    frameworkLabel: 'SAMA CSF',
    cadence: 'Annual',
    covers: 'Previous calendar year',
    timezone: 'Asia/Kolkata',
    lastRunState: 'neverRun',
    nextRunAt: '2027-01-01T02:00:00.000Z',
    enabled: true,
    recipients: ['compliance@xecurify.com', 'ciso@xecurify.com'],
  },
  {
    id: 'sch-3',
    name: 'Monthly_Access_Review_Pack',
    frameworkId: 'sama-csf',
    frameworkLabel: 'SAMA CSF',
    cadence: 'Monthly',
    covers: 'Previous calendar month',
    timezone: 'America/New_York',
    lastRunAt: '2026-09-01T06:00:00.000Z',
    lastRunState: 'completed',
    nextRunAt: '2026-10-01T06:00:00.000Z',
    enabled: false,
    recipients: ['it-governance@xecurify.com'],
  },
];

/** Email delivery for an operational or custom report (not a sealed compliance package). */
export type ReportDeliveryTarget = 'operational' | 'custom';

export interface ReportDeliverySchedule {
  id: string;
  name: string;
  target: ReportDeliveryTarget;
  targetId: string;
  cadence: Cadence;
  covers: string;
  timezone: string;
  lastRunAt?: string;
  lastRunState: Extract<ReportState, 'completed' | 'failed' | 'skipped' | 'neverRun'>;
  nextRunAt: string;
  enabled: boolean;
  recipients: string[];
}

export const REPORT_DELIVERY_SCHEDULES: ReportDeliverySchedule[] = [
  {
    id: 'rdel-1',
    name: 'Access Assignment Register delivery',
    target: 'operational',
    targetId: 'access-assignment-register',
    cadence: 'Weekly',
    covers: 'Previous calendar week',
    timezone: 'Asia/Kolkata',
    lastRunAt: '2026-09-22T02:00:00.000Z',
    lastRunState: 'completed',
    nextRunAt: '2026-09-29T02:00:00.000Z',
    enabled: true,
    recipients: ['compliance@xecurify.com'],
  },
  {
    id: 'rdel-2',
    name: 'Access Certification delivery',
    target: 'operational',
    targetId: 'access-certification',
    cadence: 'Monthly',
    covers: 'Previous calendar month',
    timezone: 'Asia/Kolkata',
    lastRunState: 'neverRun',
    nextRunAt: '2026-10-01T02:00:00.000Z',
    enabled: true,
    recipients: ['cert-admin@xecurify.com'],
  },
  {
    id: 'rdel-3',
    name: 'Access Posture — Engineering delivery',
    target: 'custom',
    targetId: 'gar-sample',
    cadence: 'Monthly',
    covers: 'Previous calendar month',
    timezone: 'America/New_York',
    lastRunAt: '2026-09-01T06:00:00.000Z',
    lastRunState: 'skipped',
    nextRunAt: '2026-10-01T06:00:00.000Z',
    enabled: false,
    recipients: ['eng-leads@xecurify.com'],
  },
];

export function deliverySchedulesForReport(
  target: ReportDeliveryTarget,
  targetId: string,
): ReportDeliverySchedule[] {
  return REPORT_DELIVERY_SCHEDULES.filter((s) => s.target === target && s.targetId === targetId);
}

/** Map report delivery rows into the schedules table shape (package subscriptions use {@link REPORT_SCHEDULES}). */
export function deliverySchedulesAsHubRows(): ReportSchedule[] {
  return REPORT_DELIVERY_SCHEDULES.map((d) => ({
    id: d.id,
    name: d.name,
    frameworkId: d.targetId,
    frameworkLabel: d.target === 'operational' ? 'Operational report' : 'Custom report',
    cadence: d.cadence,
    covers: d.covers,
    timezone: d.timezone,
    lastRunAt: d.lastRunAt,
    lastRunState: d.lastRunState,
    nextRunAt: d.nextRunAt,
    enabled: d.enabled,
    recipients: d.recipients,
  }));
}

/** Package subscriptions plus operational/custom report email schedules (Schedules tab). */
export const HUB_REPORT_SCHEDULES: ReportSchedule[] = [
  ...REPORT_SCHEDULES,
  ...deliverySchedulesAsHubRows(),
];

export function isReportDeliveryScheduleId(id: string): boolean {
  return REPORT_DELIVERY_SCHEDULES.some((d) => d.id === id);
}

/**
 * The next run that will actually happen.
 *
 * Disabled subscriptions are excluded rather than shown greyed: the KPI answers "when does
 * the next package land", and a paused schedule's date is not an answer to that.
 */
export function nextScheduledRun(schedules: ReportSchedule[] = REPORT_SCHEDULES): ReportSchedule | null {
  return (
    schedules
      .filter((s) => s.enabled)
      .slice()
      .sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt))[0] ?? null
  );
}

/**
 * The subscriptions that produce one framework's packages.
 *
 * A framework card says how it is produced — "Quarterly, next Oct 1" — because a reader
 * looking at 8 of 15 clauses evidenced needs to know whether that number is about to be
 * sealed into an artefact and mailed, or is only a screen.
 */
export const schedulesForFramework = (frameworkId: string) =>
  REPORT_SCHEDULES.filter((s) => s.frameworkId === frameworkId);

/* ------------------------------------------------------------- attention */

/**
 * Something in the hub that is not doing what it was set up to do.
 *
 * This is the one summary the hub is allowed to lead with, and it is not a count of
 * reports. Counts of catalogued things were the old KPI strip: true, inert, and on the
 * wrong tab half the time. An attention item is the opposite — it exists only when
 * something is wrong, it names the one thing, and it carries the route that shows it.
 *
 * Ordered by severity, so the tile that shows the first one shows the worst one. A failed
 * run beats a skipped run (nothing was produced, and the attempt broke), a skipped run
 * beats missing evidence (the cadence is live but silently producing nothing), and missing
 * evidence is last because it is a state of the world rather than a malfunction.
 */
export interface ReportsAttentionItem {
  id: string;
  /** The finding, as a sentence fragment that can stand alone in a tile. */
  label: string;
  href: string;
}

export function reportsAttention(): ReportsAttentionItem[] {
  const runs = REPORT_SCHEDULES.filter((s) => s.enabled)
    .filter((s) => s.lastRunState === 'failed' || s.lastRunState === 'skipped')
    .sort((a, b) => (a.lastRunState === 'failed' ? -1 : b.lastRunState === 'failed' ? 1 : 0))
    .map((s) => ({
      id: `run-${s.id}`,
      label: `${s.name} — last run ${REPORT_STATE[s.lastRunState].label.toLowerCase()}`,
      href: '/iga/reports/schedules',
    }));

  // Only frameworks with a page behind them: a framework that is not built has no gaps,
  // it has no clauses, and reporting zero coverage on it would read as a failure to
  // evidence something nobody has been asked to evidence yet.
  const evidence = COMPLIANCE_FRAMEWORKS.filter((f) => f.href)
    .map((f) => ({ framework: f, gaps: evidenceGaps(clausesForFramework(f.id)).length }))
    .filter(({ gaps }) => gaps > 0)
    .map(({ framework, gaps }) => ({
      id: `evidence-${framework.id}`,
      label: `${framework.version} — ${gaps} ${gaps === 1 ? 'clause needs' : 'clauses need'} evidence`,
      href: framework.href as string,
    }));

  return [...runs, ...evidence];
}

export const CADENCE_OPTIONS: Cadence[] = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Annual'];

export const COVERS_OPTIONS = [
  'Previous calendar quarter',
  'Previous calendar month',
  'Previous calendar year',
  'Last 30 days',
  'Year to date',
];

export const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'Asia/Riyadh',
  'Europe/London',
  'America/New_York',
  'UTC',
];
