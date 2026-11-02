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
  | 'platform-notices';

export const EMAIL_TEMPLATE_CATEGORY_ORDER: EmailTemplateCategory[] = [
  'foundation',
  'account-security',
  'access-requests',
  'reviews-certification',
  'provisioning-lifecycle',
  'onboarding',
  'imports-exports',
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
  | 'access-deprovisioned'
  | 'provisioning-action-required'
  | 'reviewer-attention-required'
  | 'review-overdue'
  | 'provisioning-outcome'
  | 'review-duration-extended'
  | 'campaign-review-new'
  | 'role-mining-results'
  | 'welcome-application'
  | 'scheduled-maintenance';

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
  successRate: string;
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

export interface WelcomeOrganizationBody {
  /** The account being activated — what the new user signs in with. */
  username: string;
  resourceGroups: GrantedAccessGroup[];
  portalUrl: string;
  setPasswordUrl: string;
  linkExpiresInLabel: string;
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
  teamName: 'miniOrange IGA Team',
};

const BASE_TEMPLATE: EmailTemplate = {
  id: 'base',
  name: 'Base Template',
  description: 'Default layout for IGA notification emails: greeting, content slot, sign-off, and footer.',
  category: 'foundation',
  kind: 'base',
  subjectLine: 'Notification from miniOrange IGA',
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
  subjectLine: 'Verification OTP for miniOrange IGA sign-in',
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
      successRate: '89.4%',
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
      retryUrl: 'https://iga.example.com/directory/imports',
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
  subjectLine: 'Welcome to Acme: activate the account within 72 hours',
  updatedAt: '2026-03-04T00:00:00.000Z',
  content: {
    ...SHARED_SHELL,
    heading: 'Welcome Aboard: Follow These Steps to Get Started',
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
    heading: 'Action required: grant entitlement',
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
  CAMPAIGN_REVIEW_NEW_TEMPLATE,
  ROLE_MINING_RESULTS_TEMPLATE,
  EMERGENCY_ACCESS_ASSIGNED_TEMPLATE,
  WELCOME_ORGANIZATION_TEMPLATE,
  WELCOME_APPLICATION_TEMPLATE,
  ACCESS_DEPROVISIONED_TEMPLATE,
  PROVISIONING_ACTION_TEMPLATE,
  PROVISIONING_OUTCOME_TEMPLATE,
  CSV_EXPORT_FAILED_TEMPLATE,
  CSV_PROCESSING_COMPLETED_TEMPLATE,
  CSV_PROCESSING_FAILED_TEMPLATE,
  SCHEDULED_MAINTENANCE_TEMPLATE,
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
