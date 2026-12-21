/**
 * Email template definitions — seed data for the Email Template console.
 */

export type EmailTemplateCategory =
  | 'foundation'
  | 'account-security'
  | 'access-requests'
  | 'reviews-certification'
  | 'provisioning-lifecycle'
  | 'onboarding'
  | 'imports-exports'
  | 'system-operations'
  | 'external-identity'
  | 'compliance-evidence'
  | 'platform-notices';

export const EMAIL_TEMPLATE_CATEGORY_ORDER: EmailTemplateCategory[] = [
  'foundation',
  'account-security',
  'access-requests',
  'reviews-certification',
  'provisioning-lifecycle',
  'onboarding',
  'imports-exports',
  'system-operations',
  'external-identity',
  'compliance-evidence',
  'platform-notices',
];

export const EMAIL_TEMPLATE_CATEGORY_LABELS: Record<EmailTemplateCategory, string> = {
  foundation: 'Foundation',
  'account-security': 'Account & security',
  'access-requests': 'Access requests',
  'reviews-certification': 'Reviews & certification',
  'provisioning-lifecycle': 'Provisioning & lifecycle',
  onboarding: 'Onboarding',
  'imports-exports': 'Imports & exports',
  'system-operations': 'System & operations',
  'external-identity': 'External identity',
  'compliance-evidence': 'Compliance evidence',
  'platform-notices': 'Platform notices',
};

export type EmailTemplateKind =
  | 'base'
  | 'password-reset'
  | 'access-request'
  | 'review-request'
  | 'export'
  | 'security'
  | 'emergency'
  | 'onboarding'
  | 'provisioning'
  | 'offboarding'
  | 'maintenance';

export type EmailTemplateBodyVariant =
  | 'placeholder'
  | 'password-reset'
  | 'access-request-submitted'
  | 'review-request-new'
  | 'csv-export-failed'
  | 'csv-processing-completed'
  | 'csv-processing-failed'
  | 'review-due-approaching'
  | 'verification-otp'
  | 'emergency-access-assigned'
  | 'review-inactivity-reminder'
  | 'welcome-organization'
  | 'welcome-organization-v2'
  | 'welcome-organization-v3'
  | 'welcome-organization-v4'
  | 'access-deprovisioned'
  | 'provisioning-action-required'
  | 'reviewer-attention-required'
  | 'review-overdue'
  | 'provisioning-outcome'
  | 'review-duration-extended'
  | 'campaign-review-new'
  | 'role-mining-results'
  | 'welcome-application'
  | 'scheduled-maintenance'
  | 'platform-notice'
  | 'access-reconciliation-skipped'
  | 'governance-report'
  | 'sponsor-assigned'
  | 'evidence-package-ready'
  | 'evidence-schedule-failed'
  | 'out-of-band-review'
  | 'out-of-band-decision';

export interface AccessRequestSubmittedBody {
  requestNumber: string;
  requestedByEmail: string;
  submittedAt: string;
}

export interface ReviewRequestNewBody {
  requestNumber: string;
  itemName: string;
  itemTypeLabel: string;
  requestedByEmail: string;
  dueDate: string;
  reviewUrl: string;
}

export interface ReviewDueApproachingBody {
  campaignName: string;
  daysRemaining: number;
  pendingCount: number;
  dueDate: string;
  dashboardUrl: string;
}

export interface CsvExportFailedBody {
  exportType: string;
  errorMessage: string;
  retryUrl?: string;
}

export interface CsvProcessingCompletedBody {
  fileName: string;
  csvType: string;
  totalRecords: number;
  successCount: number;
  failedCount: number;
  entitlementWarnings: number;
  usersDisabled: number;
  entitlementsRevoked: number;
}

export interface CsvProcessingFailedBody {
  fileName: string;
  csvType: string;
  errorMessage: string;
  retryUrl?: string;
}

export interface VerificationOtpBody {
  otpCode: string;
  expiresInLabel: string;
}

export interface PasswordResetBody {
  resetUrl: string;
  expiresInLabel: string;
}

export interface EmergencyAccessAssignedBody {
  subjectUserName: string;
  subjectUserEmail: string;
  emergencyProfileName: string;
  validUntil: string;
}

export interface ReviewInactivityReminderBody {
  campaignName: string;
  daysInactive: number;
  dashboardUrl: string;
}

export interface GrantedAccessGroup {
  /** Application, Entitlement, Technical Role, or Business Role. */
  label: string;
  items: string[];
}

export interface ApplicationLogin {
  application: string;
  /** Where the user signs in to this application. */
  loginUrl?: string;
  username: string;
  /** Absent when the user already had an account in the application and keeps its password. */
  password?: string;
}

export interface WelcomeOrganizationBody {
  /** The account being activated — what the new user signs in with. */
  username: string;
  resourceGroups: GrantedAccessGroup[];
  portalUrl: string;
  setPasswordUrl: string;
  linkExpiresInLabel: string;
  /** Password the admin set for this user. They can keep using it. Absent when the email only carries a set-password link. */
  temporaryPassword?: string;
  /** Where a user with an administrator-set password goes to replace it. */
  resetPasswordUrl?: string;
  /** Credentials for accounts created in connected applications, one per application. */
  applicationLogins?: ApplicationLogin[];
}

export interface AccessDeprovisionedBody {
  employeeName: string;
  employeeEmail: string;
  deprovisionedResources: string[];
}

export interface ProvisioningTaskDetailsBody {
  operation: string;
  accountEmail: string;
  entitlementName: string;
  sourceName: string;
  requestType: string;
}

export interface ProvisioningActionRequiredBody extends ProvisioningTaskDetailsBody {
  actionUrl: string;
}

export interface ProvisioningOutcomeBody extends ProvisioningTaskDetailsBody {
  reviewerAction: 'approved' | 'rejected';
}

export interface ReviewerAttentionRequiredBody {
  campaignName: string;
  reviewUrl: string;
}

export interface ReviewOverdueBody {
  campaignName: string;
  daysOverdue: number;
}

export interface ReviewDurationExtendedBody {
  campaignName: string;
  extendedByDays: number;
  reviewUrl: string;
}

export interface CampaignReviewNewBody {
  campaignName: string;
  dueDate: string;
  reviewUrl: string;
}

export interface RoleMiningResultsBody {
  sourceName: string;
  minedRolesCount: number;
  outlierAccountsCount: number;
  reviewUrl: string;
}

export interface WelcomeApplicationBody {
  firstName: string;
  lastName: string;
  applicationName: string;
  tempPassword: string;
}

/**
 * A scheduled maintenance notice: the window, the downtime, and the IP address change that
 * comes with it. The reference notice, restructured so the window reads as facts, not a paragraph.
 */
export interface ScheduledMaintenanceBody {
  /** Display strings in the product's date format, with the time zone named. */
  startsAt: string;
  endsAt: string;
  downtimeLabel: string;
}

/** One fact in a platform notice's card. The icon is picked by meaning, so every notice reads alike. */
export interface PlatformNoticeRow {
  icon: 'start' | 'end' | 'duration' | 'region' | 'service' | 'update' | 'reference' | 'current' | 'new';
  label: string;
  value: string;
}

/**
 * Every platform notice (maintenance, incident, resolution, network change, delay) in one shape,
 * in the order a customer reads it: what is happening, the facts, the impact, what to do.
 * The impact sits apart from the window, so the length of the work never reads as the
 * length of the disruption.
 */
export interface PlatformNoticeBody {
  lead: string;
  /**
   * No status chip: an email is a snapshot, and "Scheduled" or "Investigating" goes stale the
   * moment it is read late. The heading, the timestamps and Next Update carry the state.
   * `kind` picks the card's mark: maintenance, incident, resolved, or change.
   */
  card: { kind: 'maintenance' | 'incident' | 'resolved' | 'change'; title: string; rows: PlatformNoticeRow[] };
  /**
   * The verdict first ("No Interruption Expected"), then the detail. `level` sets the tone:
   * none and resolved read green, limited blue, brief amber, outage red.
   */
  impact: {
    title: 'Expected Impact' | 'Current Impact' | 'Current Status';
    level: 'none' | 'limited' | 'brief' | 'outage' | 'resolved';
    headline: string;
    text?: string;
    /**
     * Named services that are down or degraded, and those that still work.
     * The callout writes them into the description, so two or three failures
     * stay in the same sentence format as one.
     */
    affected?: string[];
    available?: string[];
  };
  /**
   * What the reader does. Steps or a `due` date make it a card with a checklist; with neither
   * it is a quiet row ("No action is needed from you right now."). `caution` marks a "do not" instruction.
   */
  action?: { headline: string; text?: string; steps?: string[]; due?: string; caution?: boolean };
  /** Practical closing information only (next update, reference). The courtesy line is shared. */
  closing?: string;
}

/** An automated access change that was skipped because another task held the same user identity. */
export interface AccessReconciliationSkippedBody {
  taskName: string;
  userName: string;
  userEmail: string;
  userId: string;
  skippedAt: string;
  reason: string;
  userUrl: string;
}

/** A section the document shows only part of, with how many rows it holds in the platform. */
export interface ShortenedSection {
  section: string;
  shown: number;
  total: number;
}

/**
 * The governance report document, in one shape for its three outcomes: attached (ready), built but
 * over the mail limit (too large), or not built (failed). The report itself is always in the platform.
 */
export interface GovernanceReportBody {
  outcome: 'ready' | 'too-large' | 'failed';
  reportName: string;
  generatedAt: string;
  sections: number;
  rowsPerSection?: number;
  fileName?: string;
  fileSize?: string;
  sizeLimit?: string;
  suggestedRows?: number;
  shortened?: ShortenedSection[];
  reportUrl: string;
}

/** A sponsor made responsible for an external user's onboarding request. */
export interface SponsorAssignedBody {
  userName: string;
  userEmail: string;
  identityType: string;
  source: string;
  requestedAt: string;
  reviewUrl: string;
}

/** A scheduled evidence package, sealed and held in the platform (never attached). */
export interface EvidencePackageReadyBody {
  packageId: string;
  framework: string;
  period: string;
  scheduleName: string;
  sealedAt: string;
  partial: boolean;
  packageUrl: string;
}

/** A scheduled evidence package that could not be generated and stopped retrying for its period. */
export interface EvidenceScheduleFailedBody {
  scheduleName: string;
  framework: string;
  period: string;
  attempts: number;
  nextRun: string;
  errorMessage: string;
  schedulesUrl: string;
}

/** One held change, as the email lists it: who or what, what happened, and when. */
/** How many out-of-band changes of one resource type, e.g. 3 Entitlements. */
export interface OutOfBandChangeCount {
  resource: 'Account' | 'Entitlement';
  count: number;
}

/**
 * Out-of-band changes found in one application, held for this reviewer to accept or revert.
 * One email per application; the changes are counted by resource type, and listed behind Review Changes.
 */
export interface OutOfBandReviewBody {
  applicationName: string;
  detectedAt: string;
  changes: OutOfBandChangeCount[];
  reviewUrl: string;
}

/**
 * One reviewer decision on one out-of-band change, sent per decision. A change already applies in the
 * application, so Accept keeps it and clears it from the queue, while Revert creates a provisioning task
 * that undoes it there.
 */
export interface OutOfBandDecisionBody {
  decision: 'accepted' | 'reverted';
  applicationName: string;
  /** The record, e.g. an account "bob.smith" or an entitlement "Data Export Admin". */
  subject: string;
  /** What happened to it in the application, e.g. "was granted Tenant Admin". */
  change: string;
  resource: 'Account' | 'Entitlement';
  /** What reverting did in the application, e.g. "Tenant Admin was removed from bob.smith." */
  outcome?: string;
  decidedBy: string;
  decidedAt: string;
  /** Why the reviewer decided as they did. */
  justification?: string;
  changeUrl: string;
}

export interface EmailTemplateContent {
  greetingName: string;
  greetingLine: string;
  heading: string;
  bodyVariant: EmailTemplateBodyVariant;
  bodyPlaceholder?: string;
  accessRequest?: AccessRequestSubmittedBody;
  reviewRequest?: ReviewRequestNewBody;
  reviewDueApproaching?: ReviewDueApproachingBody;
  csvExportFailed?: CsvExportFailedBody;
  csvProcessingCompleted?: CsvProcessingCompletedBody;
  csvProcessingFailed?: CsvProcessingFailedBody;
  verificationOtp?: VerificationOtpBody;
  passwordReset?: PasswordResetBody;
  emergencyAccessAssigned?: EmergencyAccessAssignedBody;
  reviewInactivityReminder?: ReviewInactivityReminderBody;
  welcomeOrganization?: WelcomeOrganizationBody;
  accessDeprovisioned?: AccessDeprovisionedBody;
  provisioningActionRequired?: ProvisioningActionRequiredBody;
  reviewerAttentionRequired?: ReviewerAttentionRequiredBody;
  reviewOverdue?: ReviewOverdueBody;
  provisioningOutcome?: ProvisioningOutcomeBody;
  reviewDurationExtended?: ReviewDurationExtendedBody;
  campaignReviewNew?: CampaignReviewNewBody;
  roleMiningResults?: RoleMiningResultsBody;
  welcomeApplication?: WelcomeApplicationBody;
  scheduledMaintenance?: ScheduledMaintenanceBody;
  platformNotice?: PlatformNoticeBody;
  accessReconciliationSkipped?: AccessReconciliationSkippedBody;
  governanceReport?: GovernanceReportBody;
  sponsorAssigned?: SponsorAssignedBody;
  evidencePackageReady?: EvidencePackageReadyBody;
  evidenceScheduleFailed?: EvidenceScheduleFailedBody;
  outOfBandReview?: OutOfBandReviewBody;
  outOfBandDecision?: OutOfBandDecisionBody;
  signOff: string;
  teamName: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  description: string;
  category: EmailTemplateCategory;
  kind: EmailTemplateKind;
  subjectLine: string;
  updatedAt: string;
  content: EmailTemplateContent;
}

const SHARED_SHELL: Pick<EmailTemplateContent, 'greetingName' | 'greetingLine' | 'signOff' | 'teamName'> = {
  greetingName: 'Hello User',
  greetingLine: 'Hope you are having a good day!',
  signOff: 'Regards,',
  teamName: 'miniOrange Team',
};

const BASE_TEMPLATE: EmailTemplate = {
  id: 'base',
  name: 'Base Template',
  description: 'Default layout for notification emails: greeting, content slot, sign-off, and footer.',
  category: 'foundation',
  kind: 'base',
  subjectLine: 'Notification from miniOrange',
  updatedAt: '2026-03-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Short description of the email purpose',
    bodyVariant: 'placeholder',
    bodyPlaceholder: 'Place content here',
  },
};

const PASSWORD_RESET_TEMPLATE: EmailTemplate = {
  id: 'password-reset',
  name: 'Password Reset',
  description: 'Notifies a user that a password reset was requested and links them to set a new password.',
  category: 'account-security',
  kind: 'password-reset',
  subjectLine: 'Password reset request: link expires in 5 minutes',
  updatedAt: '2026-03-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Password Reset Request',
    bodyVariant: 'password-reset',
    passwordReset: {
      resetUrl: 'https://iga.example.com/reset-password/token-abc123',
      expiresInLabel: '5 minutes',
    },
  },
};

const VERIFICATION_OTP_TEMPLATE: EmailTemplate = {
  id: 'verification-otp',
  name: 'Verification OTP',
  description: 'Delivers an OTP for MFA verification during sign-in.',
  category: 'account-security',
  kind: 'security',
  subjectLine: 'Verification OTP for miniOrange sign-in',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Verification OTP',
    bodyVariant: 'verification-otp',
    verificationOtp: {
      otpCode: '123456',
      expiresInLabel: '5 minutes',
    },
  },
};

const ACCESS_REQUEST_TEMPLATE: EmailTemplate = {
  id: 'access-request-submitted',
  name: 'Access Request Submitted',
  description: 'Confirms an access request was filed and summarizes the key request details.',
  category: 'access-requests',
  kind: 'access-request',
  subjectLine: 'Access request submitted: REQ-2026-0042',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Access Request Submitted',
    bodyVariant: 'access-request-submitted',
    accessRequest: {
      requestNumber: 'REQ-2026-0042',
      requestedByEmail: 'user@example.com',
      submittedAt: 'Mar 4, 2026 · 10:15 AM',
    },
  },
};

const REVIEW_REQUEST_TEMPLATE: EmailTemplate = {
  id: 'review-request-new',
  name: 'New Review Request',
  description: 'Alerts an approver that a request is waiting for their review with key details and a direct link.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'New access review request: Finance Approver',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'New Access Review Request',
    bodyVariant: 'review-request-new',
    reviewRequest: {
      requestNumber: 'AR-001',
      itemName: 'Finance Approver',
      itemTypeLabel: 'Technical Role',
      requestedByEmail: 'mohammed.ali@acme.com',
      dueDate: 'Mar 11, 2026 · 5:00 PM',
      reviewUrl: 'https://iga.example.com/reviewer/review-requests/ar-001',
    },
  },
};

const CSV_EXPORT_FAILED_TEMPLATE: EmailTemplate = {
  id: 'csv-export-failed',
  name: 'CSV Export Failed',
  description: 'Notifies a user that a scheduled or on-demand CSV export could not be completed.',
  category: 'imports-exports',
  kind: 'export',
  subjectLine: 'CSV export failed',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'CSV Export Failed',
    bodyVariant: 'csv-export-failed',
    csvExportFailed: {
      exportType: 'Access certification results',
      errorMessage:
        'The export timed out after 10 minutes. Try narrowing the date range or selecting fewer access certifications, then run the export again.',
      retryUrl: 'https://iga.example.com/reports/exports',
    },
  },
};

const CSV_PROCESSING_COMPLETED_TEMPLATE: EmailTemplate = {
  id: 'csv-processing-completed',
  name: 'CSV Processing Completed',
  description: 'Summarizes the outcome of a CSV upload: success counts, failures, and warnings.',
  category: 'imports-exports',
  kind: 'export',
  subjectLine: 'CSV processing completed',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'CSV Processing Completed',
    bodyVariant: 'csv-processing-completed',
    csvProcessingCompleted: {
      fileName: 'entitlements-import-mar2026.csv',
      csvType: 'Entitlement provisioning',
      totalRecords: 47,
      successCount: 42,
      failedCount: 5,
      entitlementWarnings: 5,
      usersDisabled: 3,
      entitlementsRevoked: 2,
    },
  },
};

const CSV_PROCESSING_FAILED_TEMPLATE: EmailTemplate = {
  id: 'csv-processing-failed',
  name: 'CSV Processing Failed',
  description: 'Notifies a user that a CSV upload could not be processed, with file context and the error details.',
  category: 'imports-exports',
  kind: 'export',
  subjectLine: 'CSV processing failed',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'CSV Processing Failed',
    bodyVariant: 'csv-processing-failed',
    csvProcessingFailed: {
      fileName: 'entitlements-import-mar2026.csv',
      csvType: 'Entitlement provisioning',
      errorMessage:
        "Row 14 is missing the required column 'entitlement_code'. Fix the file format and upload again.",
      retryUrl: 'https://iga.example.com/imports',
    },
  },
};

const REVIEW_DUE_APPROACHING_TEMPLATE: EmailTemplate = {
  id: 'review-due-approaching',
  name: 'Review Due Date Approaching',
  description: 'Reminds an approver that pending reviews are due soon and links them to their review dashboard.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: '4 access reviews due in 3 days',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Access Certification Review Due Date Approaching',
    bodyVariant: 'review-due-approaching',
    reviewDueApproaching: {
      campaignName: 'Q1 2026 Access Certification',
      daysRemaining: 3,
      pendingCount: 4,
      dueDate: 'Mar 11, 2026 · 5:00 PM',
      dashboardUrl: 'https://iga.example.com/reviewer/review-requests',
    },
  },
};

const EMERGENCY_ACCESS_ASSIGNED_TEMPLATE: EmailTemplate = {
  id: 'emergency-access-assigned',
  name: 'Emergency Access Assigned',
  description: 'Notifies stakeholders that break-glass emergency access was granted to a user.',
  category: 'provisioning-lifecycle',
  kind: 'emergency',
  subjectLine: 'Emergency access granted to Scott William',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Emergency Access Assigned',
    bodyVariant: 'emergency-access-assigned',
    emergencyAccessAssigned: {
      subjectUserName: 'Scott William',
      subjectUserEmail: 'scott.william@acme.com',
      emergencyProfileName: 'GitHub Staging Env',
      validUntil: 'Mar 12, 2026 · 4:00 PM',
    },
  },
};

const REVIEW_INACTIVITY_TEMPLATE: EmailTemplate = {
  id: 'review-inactivity-reminder',
  name: 'Review Inactivity Reminder',
  description: 'Nudges a reviewer who has not updated assigned resources for several days.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Access reviews inactive for 3 days',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Access Certification Review Inactivity Reminder',
    bodyVariant: 'review-inactivity-reminder',
    reviewInactivityReminder: {
      campaignName: 'Q1 2026 Access Certification',
      daysInactive: 3,
      dashboardUrl: 'https://iga.example.com/reviewer/review-requests',
    },
  },
};

const WELCOME_ORGANIZATION_TEMPLATE: EmailTemplate = {
  id: 'welcome-organization',
  name: 'Welcome to the Organization',
  description: 'Welcomes a new employee, lists granted resources, and links them to set a password.',
  category: 'onboarding',
  kind: 'onboarding',
  subjectLine: 'Welcome to miniOrange: activate your account within 72 hours',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Welcome to miniOrange',
    bodyVariant: 'welcome-organization',
    welcomeOrganization: {
      username: 'priya.sharma@acme.com',
      resourceGroups: [
        { label: 'Application', items: ['Google Workspace', 'Jira Software', 'Slack', 'Salesforce', 'Zoom'] },
        { label: 'Technical Role', items: ['Workspace Member'] },
        { label: 'Business Role', items: ['Employee'] },
      ],
      portalUrl: 'https://iga.example.com',
      setPasswordUrl: 'https://iga.example.com/set-password/welcome-001',
      linkExpiresInLabel: '72 hours',
    },
  },
};

const WELCOME_ORGANIZATION_V2_TEMPLATE: EmailTemplate = {
  ...WELCOME_ORGANIZATION_TEMPLATE,
  id: 'welcome-organization-v2',
  name: 'Welcome to the Organization V2',
  content: {
    ...WELCOME_ORGANIZATION_TEMPLATE.content,
    bodyVariant: 'welcome-organization-v2',
    // A fuller grant than V1's, so the two-line and +n limits show.
    welcomeOrganization: {
      ...WELCOME_ORGANIZATION_TEMPLATE.content.welcomeOrganization!,
      resourceGroups: [
        {
          label: 'Application',
          items: ['Google Workspace', 'Jira Software', 'Slack', 'Salesforce', 'Zoom', 'GitHub', 'Confluence', 'Microsoft Entra ID', 'AWS', 'Workday', 'ServiceNow', 'Figma'],
        },
        { label: 'Technical Role', items: ['Workspace Member', 'Jira Contributor', 'GitHub Developer', 'AWS Read Only'] },
        { label: 'Business Role', items: ['Employee', 'Engineering Team', 'Bangalore Office'] },
      ],
      temporaryPassword: 'Kq7m-Xw2p-9Lrt',
      resetPasswordUrl: 'https://iga.example.com/reset-password/welcome-001',
      applicationLogins: [
        {
          application: 'Salesforce',
          loginUrl: 'https://acme.my.salesforce.com',
          username: 'priya.sharma',
          password: 'Sf@Pass123',
        },
        { application: 'GitHub', loginUrl: 'https://github.com/login', username: 'psharma' },
      ],
    },
  },
};

const WELCOME_ORGANIZATION_V3_TEMPLATE: EmailTemplate = {
  ...WELCOME_ORGANIZATION_V2_TEMPLATE,
  id: 'welcome-organization-v3',
  name: 'Welcome to the Organization V3',
  content: {
    ...WELCOME_ORGANIZATION_V2_TEMPLATE.content,
    bodyVariant: 'welcome-organization-v3',
    // V3 keeps the set-password link only; the admin-assigned password is on V2 and V4.
    welcomeOrganization: { ...WELCOME_ORGANIZATION_V2_TEMPLATE.content.welcomeOrganization!, temporaryPassword: undefined },
  },
};

const WELCOME_ORGANIZATION_V4_TEMPLATE: EmailTemplate = {
  ...WELCOME_ORGANIZATION_V2_TEMPLATE,
  id: 'welcome-organization-v4',
  name: 'Welcome to the Organization V4',
  description: 'Welcomes a new employee with their sign-in details first, then a short summary of their access.',
  content: { ...WELCOME_ORGANIZATION_V2_TEMPLATE.content, bodyVariant: 'welcome-organization-v4' },
};

const SCHEDULED_MAINTENANCE_TEMPLATE: EmailTemplate = {
  id: 'scheduled-maintenance',
  name: 'Scheduled Maintenance',
  description: 'Announces a scheduled maintenance window and an upcoming IP address change.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Scheduled maintenance and IP address update on Oct 24, 2026',
  updatedAt: '2026-11-02T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Scheduled Maintenance and IP Address Update',
    bodyVariant: 'scheduled-maintenance',
    scheduledMaintenance: {
      startsAt: 'Sat, Oct 24, 2026 · 8:00 PM IST',
      endsAt: 'Sun, Oct 25, 2026 · 2:00 AM IST',
      downtimeLabel: 'Up to 6 hours',
    },
  },
};

const MAINTENANCE_NO_INTERRUPTION_TEMPLATE: EmailTemplate = {
  id: 'maintenance-no-interruption',
  name: 'Maintenance: No Interruption',
  description: 'Announces scheduled maintenance that is not expected to interrupt the platform.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Scheduled platform maintenance: no service interruption expected',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Scheduled Maintenance With No Expected Interruption',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'We will perform scheduled maintenance on the platform in the US East region during the window below.',
      card: {
        kind: 'maintenance',
        title: 'Maintenance Window',
        rows: [
          { icon: 'start', label: 'Starts', value: 'Sat, Nov 14, 2026 · 8:00 PM IST' },
          { icon: 'end', label: 'Ends', value: 'Sat, Nov 14, 2026 · 10:00 PM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
        ],
      },
      impact: {
        title: 'Expected Impact',
        level: 'none',
        headline: 'No Interruption Expected',
        text: 'Traffic is expected to remain available through our redundant infrastructure during the work. We will notify you if the expected impact changes.',
      },
      action: {
        headline: 'No action is needed from you right now.',
      },
    },
  },
};

const MAINTENANCE_LIMITED_IMPACT_TEMPLATE: EmailTemplate = {
  id: 'maintenance-limited-impact',
  name: 'Maintenance: Limited Impact',
  description: 'Announces scheduled maintenance that slows or pauses one service while the rest stay up.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Scheduled platform maintenance: limited impact to access reviews',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Scheduled Maintenance With Limited Impact',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'We will perform scheduled maintenance on the platform in the US East region during the window below.',
      card: {
        kind: 'maintenance',
        title: 'Maintenance Window',
        rows: [
          { icon: 'start', label: 'Starts', value: 'Sat, Nov 14, 2026 · 8:00 PM IST' },
          { icon: 'end', label: 'Ends', value: 'Sat, Nov 14, 2026 · 10:00 PM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
          { icon: 'service', label: 'Affected Service', value: 'Access reviews and certifications' },
        ],
      },
      impact: {
        title: 'Expected Impact',
        level: 'limited',
        headline: 'Access Reviews May Be Slower',
        text: 'Review decisions submitted during the window are saved and processed once the work ends.',
        affected: ['Access reviews'],
        available: ['Sign-in', 'Access requests', 'Provisioning'],
      },
      action: {
        headline: 'No action is needed from you right now.',
      },
      closing: 'We will share an update if the scope or timing changes.',
    },
  },
};

const MAINTENANCE_BRIEF_INTERRUPTION_TEMPLATE: EmailTemplate = {
  id: 'maintenance-brief-interruption',
  name: 'Maintenance: Brief Interruption',
  description: 'Announces scheduled maintenance that may briefly interrupt sessions or require a retry.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Scheduled platform maintenance: brief interruption may occur',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Scheduled Maintenance With a Possible Brief Interruption',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'We will carry out maintenance on the platform in the US East region during the window below.',
      card: {
        kind: 'maintenance',
        title: 'Maintenance Window',
        rows: [
          { icon: 'start', label: 'Starts', value: 'Sat, Nov 14, 2026 · 8:00 PM IST' },
          { icon: 'end', label: 'Ends', value: 'Sat, Nov 14, 2026 · 10:00 PM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
        ],
      },
      impact: {
        title: 'Expected Impact',
        level: 'brief',
        headline: 'A Brief Interruption May Occur',
        text: 'The platform is expected to remain available for most of the window. You may need to sign in again or retry an action while traffic shifts between systems. We do not expect a prolonged outage.',
      },
      action: {
        headline: 'Prepare Before the Window',
        steps: [
          'Save your work before the window starts.',
          'Retry an action if you are prompted.',
        ],
      },
    },
  },
};

const MAINTENANCE_PLANNED_OUTAGE_TEMPLATE: EmailTemplate = {
  id: 'maintenance-planned-outage',
  name: 'Maintenance: Planned Outage',
  description: 'Announces a scheduled window during which the whole platform is unavailable.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Scheduled platform outage on Nov 14, 2026',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Planned Platform Outage',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'Scheduled maintenance will make the platform in the US East region unavailable during the window below.',
      card: {
        kind: 'maintenance',
        title: 'Maintenance Window',
        rows: [
          { icon: 'start', label: 'Starts', value: 'Sat, Nov 14, 2026 · 8:00 PM IST' },
          { icon: 'end', label: 'Ends', value: 'Sun, Nov 15, 2026 · 12:00 AM IST' },
          { icon: 'duration', label: 'Estimated Downtime', value: 'Up to 4 hours' },
          { icon: 'region', label: 'Region', value: 'US East' },
        ],
      },
      impact: {
        title: 'Expected Impact',
        level: 'outage',
        headline: 'The Platform Will Be Unavailable',
        text: 'Users will be unable to sign in to or use the platform during this window. The downtime is an estimate; we will notify you if the window changes.',
      },
      action: {
        headline: 'Plan Around the Window',
        text: 'No other preparation is required.',
        steps: [
          'Avoid starting work that must complete during the outage.',
        ],
      },
    },
  },
};

const MAINTENANCE_EMERGENCY_TEMPLATE: EmailTemplate = {
  id: 'maintenance-emergency',
  name: 'Emergency Maintenance',
  description: 'Announces urgent maintenance starting at short notice, with its impact and next update.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Urgent platform maintenance: provisioning may be delayed (INC-2026-0412)',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Urgent Platform Maintenance',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'We need to perform urgent maintenance on the platform in the EU West region to apply a critical security update.',
      card: {
        kind: 'maintenance',
        title: 'Maintenance Details',
        rows: [
          { icon: 'start', label: 'Started', value: 'Tue, Nov 3, 2026 · 2:00 PM IST' },
          { icon: 'end', label: 'Estimated End', value: 'Tue, Nov 3, 2026 · 4:00 PM IST' },
          { icon: 'region', label: 'Region', value: 'EU West' },
          { icon: 'update', label: 'Next Update', value: 'Tue, Nov 3, 2026 · 3:00 PM IST' },
          { icon: 'reference', label: 'Reference', value: 'INC-2026-0412' },
        ],
      },
      impact: {
        title: 'Expected Impact',
        level: 'limited',
        headline: 'Provisioning May Be Delayed',
        text: 'Queued tasks run once the update is applied.',
        affected: ['Provisioning'],
        available: ['Sign-in', 'Access reviews'],
      },
      action: {
        headline: 'No action is needed from you right now.',
      },
      closing: 'We will provide the next update by 3:00 PM IST, or sooner if the impact changes. When contacting support, reference INC-2026-0412.',
    },
  },
};

const INCIDENT_PARTIAL_TEMPLATE: EmailTemplate = {
  id: 'incident-partial',
  name: 'Incident: Partial Impact',
  description: 'Reports an active incident that degrades several services while the rest stay available.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Service notice: access requests, reviews and provisioning are affected (INC-2026-0418)',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Service Notice for Access Requests, Reviews and Provisioning',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'We are investigating an issue affecting access requests, access reviews and provisioning on the platform in the US East region.',
      card: {
        kind: 'incident',
        title: 'Incident Details',
        rows: [
          { icon: 'start', label: 'First Observed', value: 'Tue, Nov 3, 2026 · 11:20 AM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
          { icon: 'service', label: 'Affected Services', value: 'Access requests, Access reviews, Provisioning' },
          { icon: 'update', label: 'Next Update', value: 'Tue, Nov 3, 2026 · 1:00 PM IST' },
          { icon: 'reference', label: 'Reference', value: 'INC-2026-0418' },
        ],
      },
      impact: {
        title: 'Current Impact',
        level: 'brief',
        headline: 'Three Services Are Affected',
        text: 'We are working to restore normal operation.',
        affected: ['Access requests', 'Access reviews', 'Provisioning'],
        available: ['Sign-in'],
      },
      action: {
        headline: 'No action is needed from you right now.',
      },
      closing: 'We will provide the next update by 1:00 PM IST, even if we have no new estimate. When contacting support, reference INC-2026-0418.',
    },
  },
};

const INCIDENT_OUTAGE_TEMPLATE: EmailTemplate = {
  id: 'incident-outage',
  name: 'Incident: Platform Outage',
  description: 'Reports an active incident that makes the whole platform unavailable to users.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Service outage: platform access is unavailable (INC-2026-0421)',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Platform Access Unavailable',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'We are investigating an incident affecting access to the platform in the US East region.',
      card: {
        kind: 'incident',
        title: 'Incident Details',
        rows: [
          { icon: 'start', label: 'Started', value: 'Tue, Nov 3, 2026 · 10:05 AM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
          { icon: 'update', label: 'Next Update', value: 'Tue, Nov 3, 2026 · 10:45 AM IST' },
          { icon: 'reference', label: 'Reference', value: 'INC-2026-0421' },
        ],
      },
      impact: {
        title: 'Current Impact',
        level: 'outage',
        headline: 'Users May Be Unable to Sign In',
        text: 'We are working to restore service. We do not yet have a confirmed recovery time.',
      },
      action: {
        headline: 'No action is needed from you right now.',
      },
      closing: 'We will provide the next update by 10:45 AM IST. When contacting support, reference INC-2026-0421.',
    },
  },
};

const SERVICE_RESTORED_TEMPLATE: EmailTemplate = {
  id: 'service-restored',
  name: 'Service Restored',
  description: 'Confirms an incident is resolved or maintenance is complete, and what is still catching up.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Resolved: access requests are available (INC-2026-0418)',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Service Restored',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'The issue affecting access requests on the platform in the US East region is resolved.',
      card: {
        kind: 'resolved',
        title: 'Incident Details',
        rows: [
          { icon: 'start', label: 'Started', value: 'Tue, Nov 3, 2026 · 11:20 AM IST' },
          { icon: 'end', label: 'Resolved', value: 'Tue, Nov 3, 2026 · 1:40 PM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
          { icon: 'service', label: 'Affected Service', value: 'Access requests' },
          { icon: 'reference', label: 'Reference', value: 'INC-2026-0418' },
        ],
      },
      impact: {
        title: 'Current Status',
        level: 'resolved',
        headline: 'Access Requests Are Working Normally',
        text: 'Requests submitted during the incident are still being processed and should reach approvers within 30 minutes. We are monitoring the service.',
      },
    },
  },
};

const NETWORK_CHANGE_TEMPLATE: EmailTemplate = {
  id: 'network-change',
  name: 'Network Change',
  description: 'Announces a change to the platform IP address or endpoint, and the action it requires.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Action may be required: platform network details are changing',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Network Details Change',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'As part of an infrastructure change, the network details used by the platform in the US East region will change.',
      card: {
        kind: 'change',
        title: 'Network Details',
        rows: [
          { icon: 'current', label: 'Current', value: '203.0.113.10' },
          { icon: 'new', label: 'New', value: '203.0.113.24' },
          { icon: 'start', label: 'Effective', value: 'Fri, Nov 20, 2026 · 9:00 PM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
        ],
      },
      impact: {
        title: 'Expected Impact',
        level: 'none',
        headline: 'No Interruption Expected',
        text: 'The platform stays available through the change. Only connections that check the platform address need updating.',
      },
      action: {
        headline: 'Update Your Allowlists',
        steps: [
          'Add 203.0.113.24 to IP allowlists, firewall rules and DNS restrictions.',
          'Update any integration tied to the current address.',
          'Keep 203.0.113.10 until Nov 27, 2026; both addresses work until then.',
        ],
        due: 'Due by Nov 19',
      },
    },
  },
};

const PROCESSING_DELAY_TEMPLATE: EmailTemplate = {
  id: 'processing-delay',
  name: 'Processing Delay',
  description: 'Reports delayed or queued processing, and asks users not to resubmit work.',
  category: 'platform-notices',
  kind: 'maintenance',
  subjectLine: 'Service notice: provisioning tasks may be delayed (INC-2026-0415)',
  updatedAt: '2026-11-03T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Provisioning Tasks Delayed',
    bodyVariant: 'platform-notice',
    platformNotice: {
      lead: 'We are investigating delays affecting provisioning tasks on the platform in the US East region.',
      card: {
        kind: 'incident',
        title: 'Incident Details',
        rows: [
          { icon: 'start', label: 'Started', value: 'Tue, Nov 3, 2026 · 9:30 AM IST' },
          { icon: 'region', label: 'Region', value: 'US East' },
          { icon: 'service', label: 'Affected Processing', value: 'Provisioning tasks' },
          { icon: 'update', label: 'Next Update', value: 'Tue, Nov 3, 2026 · 11:00 AM IST' },
          { icon: 'reference', label: 'Reference', value: 'INC-2026-0415' },
        ],
      },
      impact: {
        title: 'Current Impact',
        level: 'brief',
        headline: 'Provisioning Tasks Are Queued',
        text: 'New tasks will run in order once processing recovers.',
        affected: ['Provisioning'],
        available: ['Sign-in', 'Access requests', 'Access reviews'],
      },
      action: {
        headline: 'Do Not Resubmit Work',
        text: 'To prevent duplicate work, do not resubmit access requests unless support advises you to.',
        caution: true,
      },
      closing: 'We will provide the next update by 11:00 AM IST. When contacting support, reference INC-2026-0415.',
    },
  },
};

const ACCESS_DEPROVISIONED_TEMPLATE: EmailTemplate = {
  id: 'access-deprovisioned',
  name: 'Access Deprovisioned',
  description: 'Confirms offboarding access revocation for an employee and summarizes what was removed.',
  category: 'provisioning-lifecycle',
  kind: 'offboarding',
  subjectLine: 'Access revoked for Alex Morgan',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Access Deprovisioned',
    bodyVariant: 'access-deprovisioned',
    accessDeprovisioned: {
      employeeName: 'Alex Morgan',
      employeeEmail: 'alex.morgan@acme.com',
      deprovisionedResources: ['Salesforce CRM', 'AWS Production Account'],
    },
  },
};

const PROVISIONING_ACTION_TEMPLATE: EmailTemplate = {
  id: 'provisioning-action-required',
  name: 'Provisioning Action Required',
  description: 'Alerts an approver that a provisioning task needs their review.',
  category: 'provisioning-lifecycle',
  kind: 'provisioning',
  subjectLine: 'Action required: Workday entitlement grant',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Action Required: Grant Entitlement',
    bodyVariant: 'provisioning-action-required',
    provisioningActionRequired: {
      operation: 'Grant Entitlement',
      accountEmail: 'user@example.com',
      entitlementName: 'Finance Approver',
      sourceName: 'Workday',
      requestType: 'Manual request',
      actionUrl: 'https://iga.example.com/provisioning/tasks/pt-0042',
    },
  },
};

const REVIEWER_ATTENTION_TEMPLATE: EmailTemplate = {
  id: 'reviewer-attention-required',
  name: 'Reviewer Attention Required',
  description: 'Asks an access certification owner to follow up with reviewers who still have unreviewed resources.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Reviewers still have unreviewed resources on Q1 2026',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Reviewer Attention Required',
    bodyVariant: 'reviewer-attention-required',
    reviewerAttentionRequired: {
      campaignName: 'Q1 2026 Access Certification',
      reviewUrl: 'https://iga.example.com/reviewer/certifications/q1-2026',
    },
  },
};

const REVIEW_OVERDUE_TEMPLATE: EmailTemplate = {
  id: 'review-overdue',
  name: 'Overdue Review Notification',
  description: 'Informs a reviewer they missed an access certification review deadline.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Access review overdue by 3 days',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Overdue Review Notification',
    bodyVariant: 'review-overdue',
    reviewOverdue: { campaignName: 'Q1 2026 Access Certification', daysOverdue: 3 },
  },
};

const PROVISIONING_OUTCOME_TEMPLATE: EmailTemplate = {
  id: 'provisioning-outcome',
  name: 'Provisioning Request Outcome',
  description: 'Notifies the person who raised the request when a provisioning task was approved or rejected.',
  category: 'provisioning-lifecycle',
  kind: 'provisioning',
  subjectLine: 'Access request approved: Finance Approver',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Grant Entitlement Approved',
    bodyVariant: 'provisioning-outcome',
    provisioningOutcome: {
      operation: 'Grant Entitlement',
      accountEmail: 'user@example.com',
      entitlementName: 'Finance Approver',
      sourceName: 'Workday',
      requestType: 'Manual request',
      reviewerAction: 'approved',
    },
  },
};

const REVIEW_DURATION_EXTENDED_TEMPLATE: EmailTemplate = {
  id: 'review-duration-extended',
  name: 'Review Duration Extended',
  description: 'Tells a reviewer their access certification deadline was extended.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Access review deadline extended by 3 days',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Review Duration Extended',
    bodyVariant: 'review-duration-extended',
    reviewDurationExtended: {
      campaignName: 'Q1 2026 Access Certification',
      extendedByDays: 3,
      reviewUrl: 'https://iga.example.com/reviewer/certifications/q1-2026',
    },
  },
};

const CAMPAIGN_REVIEW_NEW_TEMPLATE: EmailTemplate = {
  id: 'campaign-review-new',
  name: 'Access Certification Review Request',
  description: 'Alerts a reviewer to a new access certification review with due date.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'New access review request: Q1 2026 Access Certification',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'New Access Review Request',
    bodyVariant: 'campaign-review-new',
    campaignReviewNew: {
      campaignName: 'Q1 2026 Access Certification',
      dueDate: 'Sep 5, 2026',
      reviewUrl: 'https://iga.example.com/reviewer/certifications/q1-2026',
    },
  },
};

const ROLE_MINING_RESULTS_TEMPLATE: EmailTemplate = {
  id: 'role-mining-results',
  name: 'Role Mining Results Ready',
  description: 'Summarizes completed role mining results for reviewer acceptance.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Role mining results ready: Active Directory',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Role Mining Results Ready for Review',
    bodyVariant: 'role-mining-results',
    roleMiningResults: {
      sourceName: 'Active Directory',
      minedRolesCount: 7,
      outlierAccountsCount: 7,
      reviewUrl: 'https://iga.example.com/role-mining/rm-2026-03',
    },
  },
};

const WELCOME_APPLICATION_TEMPLATE: EmailTemplate = {
  id: 'welcome-application',
  name: 'Welcome to Application',
  description: 'Delivers first-time application credentials to a newly provisioned user.',
  category: 'onboarding',
  kind: 'onboarding',
  subjectLine: 'Salesforce account provisioned',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Welcome to Salesforce',
    bodyVariant: 'welcome-application',
    welcomeApplication: {
      firstName: 'Jessica',
      lastName: 'Liu',
      applicationName: 'Salesforce',
      tempPassword: 'Sample@123',
    },
  },
};

const ACCESS_RECONCILIATION_SKIPPED_TEMPLATE: EmailTemplate = {
  id: 'access-reconciliation-skipped',
  name: 'Access Reconciliation Task Skipped',
  description: 'Alerts an administrator that an automated access change was skipped because another task held the same user identity.',
  category: 'system-operations',
  kind: 'maintenance',
  subjectLine: 'Action required: an access reconciliation task was skipped',
  updatedAt: '2026-11-25T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Access Reconciliation Task Skipped',
    bodyVariant: 'access-reconciliation-skipped',
    accessReconciliationSkipped: {
      taskName: 'Joiner Access Reconciliation',
      userName: 'Priya Sharma',
      userEmail: 'priya.sharma@acme.com',
      userId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      skippedAt: 'Nov 25, 2026 · 9:42 AM',
      reason: 'Another access change was already running for this user identity.',
      userUrl: 'https://iga.example.com/directory/user-identities/3fa85f64',
    },
  },
};

const GOVERNANCE_REPORT_READY_TEMPLATE: EmailTemplate = {
  id: 'governance-report-ready',
  name: 'Governance Report Ready',
  description: 'Tells an administrator their governance report document is built and attached, with the sections it covers.',
  category: 'system-operations',
  kind: 'export',
  subjectLine: 'Your governance report is ready',
  updatedAt: '2026-11-25T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Your Governance Report Is Ready',
    bodyVariant: 'governance-report',
    governanceReport: {
      outcome: 'ready',
      reportName: 'Q3 Access Governance Report',
      generatedAt: 'Nov 25, 2026 · 10:15 AM',
      sections: 6,
      rowsPerSection: 50,
            fileSize: '2.4 MB',
      shortened: [
        { section: 'Application Access', shown: 50, total: 212 },
        { section: 'Orphan Accounts', shown: 50, total: 61 },
      ],
      reportUrl: 'https://iga.example.com/reports/governance/q3-2026',
    },
  },
};

const GOVERNANCE_REPORT_TOO_LARGE_TEMPLATE: EmailTemplate = {
  id: 'governance-report-too-large',
  name: 'Governance Report Too Large',
  description: 'Tells an administrator their governance report document was built but is too large to attach, and how to shrink it.',
  category: 'system-operations',
  kind: 'export',
  subjectLine: 'Your governance report is ready but too large to attach',
  updatedAt: '2026-11-25T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Your Governance Report Is Too Large to Attach',
    bodyVariant: 'governance-report',
    governanceReport: {
      outcome: 'too-large',
      reportName: 'Q3 Access Governance Report',
      generatedAt: 'Nov 25, 2026 · 10:15 AM',
      sections: 6,
      rowsPerSection: 50,
      fileSize: '14.2 MB',
      sizeLimit: '10 MB',
      suggestedRows: 25,
      shortened: [
        { section: 'Application Access', shown: 50, total: 212 },
        { section: 'Orphan Accounts', shown: 50, total: 61 },
      ],
      reportUrl: 'https://iga.example.com/reports/governance/q3-2026',
    },
  },
};

const GOVERNANCE_REPORT_FAILED_TEMPLATE: EmailTemplate = {
  id: 'governance-report-failed',
  name: 'Governance Report Failed',
  description: 'Tells an administrator their governance report document could not be built; the report itself is still available.',
  category: 'system-operations',
  kind: 'export',
  subjectLine: 'We could not build your governance report document',
  updatedAt: '2026-11-25T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'We Could Not Build Your Governance Report Document',
    bodyVariant: 'governance-report',
    governanceReport: {
      outcome: 'failed',
      reportName: 'Q3 Access Governance Report',
      generatedAt: 'Nov 25, 2026 · 10:15 AM',
      sections: 6,
      reportUrl: 'https://iga.example.com/reports/governance/q3-2026',
    },
  },
};

const SPONSOR_ASSIGNED_TEMPLATE: EmailTemplate = {
  id: 'sponsor-assigned',
  name: 'Sponsor Assigned',
  description: 'Tells a sponsor they are now responsible for an external user identity and its onboarding request.',
  category: 'external-identity',
  kind: 'onboarding',
  subjectLine: 'Action required: you have been assigned as a sponsor',
  updatedAt: '2026-11-25T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'You Are Now a Sponsor',
    bodyVariant: 'sponsor-assigned',
    sponsorAssigned: {
      userName: 'John Doe',
      userEmail: 'john.doe@northwind-partners.com',
      identityType: 'Contractor',
      source: 'Salesforce',
      requestedAt: 'Nov 25, 2026 · 9:10 AM',
      reviewUrl: 'https://iga.example.com/sponsored-users',
    },
  },
};

const EVIDENCE_PACKAGE_READY_TEMPLATE: EmailTemplate = {
  id: 'evidence-package-ready',
  name: 'Evidence Package Ready',
  description: 'Tells a schedule\'s recipients a compliance evidence package is generated and ready to download, flagging partial packages.',
  category: 'compliance-evidence',
  kind: 'export',
  subjectLine: 'Compliance evidence package ready: SAMA Cyber Security Framework',
  updatedAt: '2026-11-25T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Compliance Evidence Package Ready',
    bodyVariant: 'evidence-package-ready',
    evidencePackageReady: {
      packageId: 'EVP-2026-Q3-0184',
      framework: 'SAMA Cyber Security Framework 1.0',
      period: 'Jul 1, 2026 – Sep 30, 2026',
      scheduleName: 'SAMA Quarterly Evidence',
      sealedAt: 'Oct 1, 2026 · 2:00 AM',
      partial: true,
      packageUrl: 'https://iga.example.com/admin/reports?tab=packages',
    },
  },
};

const EVIDENCE_SCHEDULE_FAILED_TEMPLATE: EmailTemplate = {
  id: 'evidence-schedule-failed',
  name: 'Evidence Package Schedule Failed',
  description: 'Tells a schedule\'s recipients that a scheduled evidence package could not be generated and stopped retrying for the period.',
  category: 'compliance-evidence',
  kind: 'export',
  subjectLine: 'Action required: a scheduled evidence package did not run',
  updatedAt: '2026-11-25T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'A Scheduled Evidence Package Did Not Run',
    bodyVariant: 'evidence-schedule-failed',
    evidenceScheduleFailed: {
      scheduleName: 'SAMA Quarterly Evidence',
      framework: 'SAMA Cyber Security Framework 1.0',
      period: 'Jul 1, 2026 – Sep 30, 2026',
      attempts: 3,
      nextRun: 'Jan 1, 2027 · 2:00 AM',
      errorMessage: 'Evidence storage was not reachable, so the package could not be stored.',
      schedulesUrl: 'https://iga.example.com/admin/reports?tab=schedules',
    },
  },
};

const OUT_OF_BAND_REVIEW_TEMPLATE: EmailTemplate = {
  id: 'out-of-band-review',
  name: 'Out-of-Band Changes to Review',
  description: 'Asks a reviewer to accept or revert account and entitlement changes made directly in an application.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Action required: 4 out-of-band changes in Salesforce to review',
  updatedAt: '2026-12-11T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Out-of-Band Changes to Review',
    bodyVariant: 'out-of-band-review',
    outOfBandReview: {
      applicationName: 'Salesforce',
      detectedAt: 'Dec 11, 2026 · 8:41 AM',
      changes: [
        { resource: 'Entitlement', count: 3 },
        { resource: 'Account', count: 1 },
      ],
      reviewUrl: 'https://iga.example.com/reviewer/work-items',
    },
  },
};

const OUT_OF_BAND_REVERTED_TEMPLATE: EmailTemplate = {
  id: 'out-of-band-reverted',
  name: 'Out-of-Band Change Reverted',
  description: 'Tells an administrator that a reviewer reverted one out-of-band change, and the provisioning task that undoes it.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Out-of-band change reverted in Salesforce: bob.smith was granted Tenant Admin',
  updatedAt: '2026-12-21T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Out-of-Band Change Reverted',
    bodyVariant: 'out-of-band-decision',
    outOfBandDecision: {
      decision: 'reverted',
      applicationName: 'Salesforce',
      subject: 'bob.smith',
      change: 'was granted Tenant Admin',
      resource: 'Entitlement',
      outcome: 'A provisioning task was created to remove Tenant Admin from bob.smith in Salesforce.',
      decidedBy: 'Marcus Lee',
      decidedAt: 'Dec 12, 2026 · 10:05 AM',
      justification: 'No request or ticket covers this grant.',
      changeUrl: 'https://iga.example.com/admin/out-of-band-changes',
    },
  },
};

const OUT_OF_BAND_ACCEPTED_TEMPLATE: EmailTemplate = {
  id: 'out-of-band-accepted',
  name: 'Out-of-Band Change Accepted',
  description: 'Tells an administrator that a reviewer accepted one out-of-band change, which keeps it and clears it from the queue.',
  category: 'reviews-certification',
  kind: 'review-request',
  subjectLine: 'Out-of-band change accepted in Salesforce: Data Export Admin was created',
  updatedAt: '2026-12-21T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Out-of-Band Change Accepted',
    bodyVariant: 'out-of-band-decision',
    outOfBandDecision: {
      decision: 'accepted',
      applicationName: 'Salesforce',
      subject: 'Data Export Admin',
      change: 'was created',
      resource: 'Entitlement',
      decidedBy: 'Marcus Lee',
      decidedAt: 'Dec 12, 2026 · 10:07 AM',
      justification: 'Created for the Q4 audit export, approved in ticket FIN-2291.',
      changeUrl: 'https://iga.example.com/admin/out-of-band-changes',
    },
  },
};

const TEMPLATES: EmailTemplate[] = [
  BASE_TEMPLATE,
  PASSWORD_RESET_TEMPLATE,
  VERIFICATION_OTP_TEMPLATE,
  ACCESS_REQUEST_TEMPLATE,
  REVIEW_REQUEST_TEMPLATE,
  REVIEW_DUE_APPROACHING_TEMPLATE,
  REVIEW_INACTIVITY_TEMPLATE,
  REVIEW_OVERDUE_TEMPLATE,
  REVIEW_DURATION_EXTENDED_TEMPLATE,
  REVIEWER_ATTENTION_TEMPLATE,
  OUT_OF_BAND_REVIEW_TEMPLATE,
  OUT_OF_BAND_REVERTED_TEMPLATE,
  OUT_OF_BAND_ACCEPTED_TEMPLATE,
  CAMPAIGN_REVIEW_NEW_TEMPLATE,
  ROLE_MINING_RESULTS_TEMPLATE,
  EMERGENCY_ACCESS_ASSIGNED_TEMPLATE,
  WELCOME_ORGANIZATION_TEMPLATE,
  WELCOME_ORGANIZATION_V2_TEMPLATE,
  WELCOME_ORGANIZATION_V3_TEMPLATE,
  WELCOME_ORGANIZATION_V4_TEMPLATE,
  WELCOME_APPLICATION_TEMPLATE,
  ACCESS_DEPROVISIONED_TEMPLATE,
  PROVISIONING_ACTION_TEMPLATE,
  PROVISIONING_OUTCOME_TEMPLATE,
  CSV_EXPORT_FAILED_TEMPLATE,
  CSV_PROCESSING_COMPLETED_TEMPLATE,
  CSV_PROCESSING_FAILED_TEMPLATE,
  SCHEDULED_MAINTENANCE_TEMPLATE,
  MAINTENANCE_NO_INTERRUPTION_TEMPLATE,
  MAINTENANCE_LIMITED_IMPACT_TEMPLATE,
  MAINTENANCE_BRIEF_INTERRUPTION_TEMPLATE,
  MAINTENANCE_PLANNED_OUTAGE_TEMPLATE,
  MAINTENANCE_EMERGENCY_TEMPLATE,
  INCIDENT_PARTIAL_TEMPLATE,
  INCIDENT_OUTAGE_TEMPLATE,
  SERVICE_RESTORED_TEMPLATE,
  NETWORK_CHANGE_TEMPLATE,
  PROCESSING_DELAY_TEMPLATE,
  ACCESS_RECONCILIATION_SKIPPED_TEMPLATE,
  GOVERNANCE_REPORT_READY_TEMPLATE,
  GOVERNANCE_REPORT_TOO_LARGE_TEMPLATE,
  GOVERNANCE_REPORT_FAILED_TEMPLATE,
  SPONSOR_ASSIGNED_TEMPLATE,
  EVIDENCE_PACKAGE_READY_TEMPLATE,
  EVIDENCE_SCHEDULE_FAILED_TEMPLATE,
];

export function listEmailTemplates(): EmailTemplate[] {
  return [...TEMPLATES];
}

export function groupEmailTemplatesByCategory(
  templates: EmailTemplate[],
): { category: EmailTemplateCategory; label: string; templates: EmailTemplate[] }[] {
  const byCategory = new Map<EmailTemplateCategory, EmailTemplate[]>();
  for (const template of templates) {
    const list = byCategory.get(template.category) ?? [];
    list.push(template);
    byCategory.set(template.category, list);
  }
  return EMAIL_TEMPLATE_CATEGORY_ORDER.flatMap((category) => {
    const group = byCategory.get(category);
    if (!group?.length) return [];
    return [{ category, label: EMAIL_TEMPLATE_CATEGORY_LABELS[category], templates: group }];
  });
}

export function getEmailTemplate(id: string): EmailTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
