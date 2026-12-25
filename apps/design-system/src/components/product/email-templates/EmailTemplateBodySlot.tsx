'use client';

import EventOutlined from '@mui/icons-material/EventOutlined';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import AssignmentLateOutlined from '@mui/icons-material/AssignmentLateOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import MailOutlineOutlined from '@mui/icons-material/MailOutlineOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import SecurityOutlined from '@mui/icons-material/SecurityOutlined';
import TagOutlined from '@mui/icons-material/TagOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import HighlightOffOutlined from '@mui/icons-material/HighlightOffOutlined';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { Button, StatTile } from '@ds/components';
import type {
  AccessRequestSubmittedBody,
  CsvExportFailedBody,
  CsvProcessingCompletedBody,
  CsvProcessingFailedBody,
  EmailTemplateContent,
  EmergencyAccessAssignedBody,
  ReviewDueApproachingBody,
  PasswordResetBody,
  ReviewRequestNewBody,
  VerificationOtpBody,
} from '@/data/email-templates';
import {
  AccessReconciliationSkippedBody,
  EvidencePackageReadyBody,
  EvidenceScheduleFailedBody,
  GovernanceReportBody,
  OutOfBandDecisionBody,
  OutOfBandReviewBody,
  SponsorAssignedBody,
} from './operationsEmailBodies';
import {
  AccessDeprovisionedBody as AccessDeprovisionedBodyView,
  CampaignReviewNewBody as CampaignReviewNewBodyView,
  ProvisioningActionRequiredBody as ProvisioningActionRequiredBodyView,
  ProvisioningOutcomeBody as ProvisioningOutcomeBodyView,
  ReviewDurationExtendedBody as ReviewDurationExtendedBodyView,
  ReviewInactivityReminderBody as ReviewInactivityReminderBodyView,
  ReviewOverdueBody as ReviewOverdueBodyView,
  ReviewerAttentionRequiredBody as ReviewerAttentionRequiredBodyView,
  RoleMiningResultsBody as RoleMiningResultsBodyView,
  WelcomeApplicationBody as WelcomeApplicationBodyView,
  WelcomeOrganizationBody as WelcomeOrganizationBodyView,
  WelcomeOrganizationV2Body,
  WelcomeOrganizationV3Body,
  WelcomeOrganizationV4Body,
  ScheduledMaintenanceBody as ScheduledMaintenanceBodyView,
  PlatformNoticeBody as PlatformNoticeBodyView,
} from './additionalEmailBodies';
import {
  DetailField,
  EmailDetailCard,
  ErrorMessageAlert,
  ExpiryNote,
  FallbackLinkBlock,
  PrimaryCtaButton,
} from './emailTemplateParts';

function formatOtpDisplay(code: string): string {
  return code.replace(/\s/g, '').split('').join(' ');
}

/**
 * The heading every "here are the request's particulars" card carries.
 *
 * Two templates render that card — a new review request and a submitted access request —
 * and they had drifted to "Request details" with a clipboard and "Request reference" with
 * a hash. Same card, same job, so one definition: a reader who sees both emails should
 * recognise the second block from the first.
 */
const REQUEST_DETAILS_CARD = {
  title: 'Request Details',
  icon: <AssignmentOutlined sx={{ fontSize: 18 }} />,
  ariaLabel: 'Request details',
} as const;

function RequestDetailsCard({ details }: { details: ReviewRequestNewBody }) {
  return (
    <EmailDetailCard {...REQUEST_DETAILS_CARD}>
      <DetailField icon={<TagOutlined sx={{ fontSize: 16 }} />} label="Request ID" value={details.requestNumber} />
      <DetailField icon={<VpnKeyOutlined sx={{ fontSize: 16 }} />} label="Resource" value={details.itemName} />
      <DetailField icon={<LabelOutlined sx={{ fontSize: 16 }} />} label="Type" value={details.itemTypeLabel} />
      <DetailField
        icon={<MailOutlineOutlined sx={{ fontSize: 16 }} />}
        label="Requested By"
        value={details.requestedByEmail}
        valueClassName="break-all text-brand"
      />
      <DetailField
        icon={<EventOutlined sx={{ fontSize: 16 }} />}
        label="Due Date"
        value={details.dueDate}
        valueClassName="tabular-nums"
      />
    </EmailDetailCard>
  );
}

function AccessRequestReferenceCard({ details }: { details: AccessRequestSubmittedBody }) {
  return (
    <EmailDetailCard {...REQUEST_DETAILS_CARD}>
      <DetailField icon={<TagOutlined sx={{ fontSize: 16 }} />} label="Request ID" value={details.requestNumber} />
      <DetailField
        icon={<MailOutlineOutlined sx={{ fontSize: 16 }} />}
        label="Requested By"
        value={details.requestedByEmail}
        valueClassName="break-all text-brand"
      />
      <DetailField
        icon={<AccessTimeOutlined sx={{ fontSize: 16 }} />}
        label="Submitted"
        value={details.submittedAt}
        valueClassName="break-words tabular-nums"
      />
    </EmailDetailCard>
  );
}

function PlaceholderBody({ label }: { label: string }) {
  return (
    <div className="flex min-h-[12rem] items-center justify-center rounded-md border border-border sm:min-h-[410px]">
      <div className="mx-3 max-w-full rounded-md border border-border bg-subtle px-4 py-3">
        <span className="text-body-strong text-text-primary">{label}</span>
      </div>
    </div>
  );
}

function PasswordResetBody({ details }: { details: PasswordResetBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        We received a request to reset the password for your account. Click the button below to set a new password.
      </p>
      <PrimaryCtaButton label="Reset Now" />
      <ExpiryNote label={`Link expires in ${details.expiresInLabel}`} />
      <FallbackLinkBlock url={details.resetUrl} />
      <p className="text-body text-text-primary">
        If you did not request a password reset, you can safely ignore this email. Your password will remain
        unchanged.
      </p>
    </div>
  );
}

function AccessRequestSubmittedBody({ details }: { details: AccessRequestSubmittedBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        Your access request has been submitted and routed to the review team. Use the reference below in any
        follow-up on this request.
      </p>

      <AccessRequestReferenceCard details={details} />

      <div
        className="rounded-md px-3 py-3 ring-1 ring-[var(--ds-color-status-info-border)] sm:px-4"
        style={{ backgroundColor: 'var(--ds-color-status-info-subtle)' }}
      >
        <p className="text-body-sm-strong text-text-primary">Next Steps</p>
        <p className="mt-1.5 text-body-sm text-text-secondary">
          Approvers will review your request and you will be notified by email once it is approved, denied, or
          requires further information. No action is required from you at this time.
        </p>
      </div>
    </div>
  );
}

function NewReviewRequestBody({ details }: { details: ReviewRequestNewBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        A request has been submitted for access to {details.itemTypeLabel}{' '}
        <span className="font-emphasis text-text-primary">{details.itemName}</span>. Review it and submit your decision
        before the due date.
      </p>

      <RequestDetailsCard details={details} />

      <div className="w-full sm:w-fit">
        <Button
          variant="primary"
          size="md"
          className="!w-full sm:!w-auto"
          tabIndex={-1}
          onClick={(e) => e.preventDefault()}
        >
          Review Now
        </Button>
      </div>

      <FallbackLinkBlock url={details.reviewUrl} />
    </div>
  );
}

/**
 * The outcome as the Design System's summary cards (StatTile): how many records went through
 * and how many did not. The tone sits on the icon only; the figure stays in text ink.
 */
function ProcessingOutcome({ details }: { details: CsvProcessingCompletedBody }) {
  const icon = { fontSize: 20 } as const;
  return (
    <div className="grid grid-cols-1 gap-3 border-t border-border-subtle bg-surface px-4 py-4 sm:grid-cols-2 sm:px-5">
      <StatTile
        label="Success"
        value={details.successCount}
        tone="success"
        icon={<CheckCircleOutlineOutlined sx={icon} />}
      />
      <StatTile label="Failed" value={details.failedCount} tone="danger" icon={<HighlightOffOutlined sx={icon} />} />
    </div>
  );
}

function CsvProcessingSummaryCard({ details }: { details: CsvProcessingCompletedBody }) {
  return (
    <EmailDetailCard
      title="Processing Summary"
      icon={<BarChartOutlined sx={{ fontSize: 18 }} />}
      status={{ intent: 'success', label: 'Completed' }}
      ariaLabel="CSV processing summary"
      footer={<ProcessingOutcome details={details} />}
    >
      <DetailField
        icon={<InsertDriveFileOutlined sx={{ fontSize: 16 }} />}
        label="File Name"
        value={details.fileName}
        valueClassName="break-all"
      />
      <DetailField icon={<LabelOutlined sx={{ fontSize: 16 }} />} label="CSV Type" value={details.csvType} />
      <DetailField
        icon={<TagOutlined sx={{ fontSize: 16 }} />}
        label="Total Records"
        value={String(details.totalRecords)}
        valueClassName="tabular-nums"
      />
      <DetailField
        icon={<WarningAmberOutlined sx={{ fontSize: 16, color: 'var(--ds-color-status-warning-fg)' }} />}
        label="Entitlement Warnings"
        value={String(details.entitlementWarnings)}
        valueClassName="tabular-nums text-[var(--ds-color-status-warning-fg)]"
      />
      <DetailField
        icon={<PersonOffOutlined sx={{ fontSize: 16 }} />}
        label="Users Disabled"
        value={String(details.usersDisabled)}
        valueClassName="tabular-nums"
      />
      <DetailField
        icon={<LockOutlined sx={{ fontSize: 16 }} />}
        label="Entitlements Revoked"
        value={String(details.entitlementsRevoked)}
        valueClassName="tabular-nums"
      />
    </EmailDetailCard>
  );
}

function CsvProcessingFailedSummaryCard({ details }: { details: CsvProcessingFailedBody }) {
  return (
    <EmailDetailCard
      title="Processing Summary"
      icon={<BarChartOutlined sx={{ fontSize: 18 }} />}
      status={{ intent: 'danger', label: 'Failed' }}
      ariaLabel="CSV processing summary"
    >
      <DetailField
        icon={<InsertDriveFileOutlined sx={{ fontSize: 16 }} />}
        label="File Name"
        value={details.fileName}
        valueClassName="break-all"
      />
      <DetailField icon={<LabelOutlined sx={{ fontSize: 16 }} />} label="CSV Type" value={details.csvType} />
    </EmailDetailCard>
  );
}

function CsvProcessingFailedBody({ details }: { details: CsvProcessingFailedBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        Your CSV upload could not be processed, so no records were applied. Review the details below, fix the file, and
        try again.
      </p>

      <CsvProcessingFailedSummaryCard details={details} />
      <ErrorMessageAlert message={details.errorMessage} />

      {details.retryUrl ? (
        <div className="w-full sm:w-fit">
          <Button
            variant="primary"
            size="md"
            className="!w-full sm:!w-auto"
            tabIndex={-1}
            onClick={(e) => e.preventDefault()}
          >
            Upload Again
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function CsvProcessingCompletedBody({ details }: { details: CsvProcessingCompletedBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        Your CSV upload has finished processing. Review the summary below. A detailed report is attached with row-level
        results.
      </p>

      <CsvProcessingSummaryCard details={details} />

      <p className="text-body-sm text-text-secondary">
        The attached report includes specifics on{' '}
        <span className="font-emphasis text-text-primary">
          {details.failedCount} failed record{details.failedCount === 1 ? '' : 's'}
        </span>
        {details.entitlementWarnings > 0 ? (
          <>
            {' '}
            and{' '}
            <span className="font-emphasis text-text-primary">
              {details.entitlementWarnings} entitlement{details.entitlementWarnings === 1 ? '' : 's'}
            </span>{' '}
            that could not be matched and were skipped
          </>
        ) : null}
        .
      </p>
    </div>
  );
}

function ReviewDueApproachingBody({ details }: { details: ReviewDueApproachingBody }) {
  const dayWord = details.daysRemaining === 1 ? 'day' : 'days';

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        You have pending reviews due soon. Completing them before the deadline keeps access requests moving and helps
        your team stay compliant.
      </p>

      <EmailDetailCard
        title="Review Details"
        icon={<CampaignOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Review details"
      >
        <DetailField
          icon={<CampaignOutlined sx={{ fontSize: 16 }} />}
          label="Access Certification"
          value={details.campaignName}
        />
        <DetailField
          icon={<AccessTimeOutlined sx={{ fontSize: 16 }} />}
          label="Time Remaining"
          value={`${details.daysRemaining} ${dayWord} left`}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<AssignmentLateOutlined sx={{ fontSize: 16 }} />}
          label="Reviews Pending"
          value={details.pendingCount}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<EventOutlined sx={{ fontSize: 16 }} />}
          label="Due Date"
          value={details.dueDate}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>

      <div className="w-full sm:w-fit">
        <Button
          variant="primary"
          size="md"
          className="!w-full sm:!w-auto"
          tabIndex={-1}
          onClick={(e) => e.preventDefault()}
        >
          View Pending Reviews
        </Button>
      </div>

      <FallbackLinkBlock url={details.dashboardUrl} />
    </div>
  );
}

function EmergencyAccessAssignedCard({ details }: { details: EmergencyAccessAssignedBody }) {
  return (
    <EmailDetailCard
      title="Emergency Access"
      icon={<SecurityOutlined sx={{ fontSize: 18 }} />}
      ariaLabel="Emergency access assignment"
    >
      <DetailField
        icon={<VpnKeyOutlined sx={{ fontSize: 16 }} />}
        label="Emergency Profile"
        value={details.emergencyProfileName}
      />
      <DetailField
        icon={<EventOutlined sx={{ fontSize: 16 }} />}
        label="Valid Until"
        value={details.validUntil}
        valueClassName="tabular-nums"
      />
    </EmailDetailCard>
  );
}

function EmergencyAccessAssignedBody({ details }: { details: EmergencyAccessAssignedBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        Emergency access has been granted. The assignment is time-bound. Review the details below and confirm the
        session is expected for your environment.
      </p>

      <EmergencyAccessAssignedCard details={details} />

      <p className="text-body-sm text-text-secondary">
        If this assignment looks unexpected, revoke the session in the miniOrange platform and contact your security team
        immediately.
      </p>
    </div>
  );
}

function VerificationOtpBody({ details }: { details: VerificationOtpBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        Use this OTP to verify MFA and finish signing in. Enter it on the screen where you started your
        session. Do not share it with anyone.
      </p>

      <div className="flex flex-col gap-3">
        <div className="flex justify-center">
          <div
            className="w-fit rounded-md bg-subtle px-4 py-3 ring-1 ring-border-subtle"
            aria-label={`Verification code ${details.otpCode.replace(/\s/g, '').split('').join(' ')}`}
          >
            <p className="text-h5 tabular-nums tracking-[0.25em] text-text-primary">
              {formatOtpDisplay(details.otpCode)}
            </p>
          </div>
        </div>
        {/* Centred under the code it qualifies, so the two read as one unit. */}
        <div className="flex items-center justify-center gap-1.5 text-body-sm text-warning">
          <AccessTimeOutlined sx={{ fontSize: 16 }} aria-hidden />
          <span>OTP expires in {details.expiresInLabel}</span>
        </div>
      </div>

      <p className="text-body-sm text-text-secondary">
        If you did not request this code, you can safely ignore this email. The miniOrange platform will never ask you to
        share this OTP over email or phone.
      </p>
    </div>
  );
}

function CsvExportFailedBody({ details }: { details: CsvExportFailedBody }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-text-primary">
        We could not finish your CSV export, so nothing was downloaded. Review the details below and try again.
      </p>

      <EmailDetailCard
        title="Export Summary"
        icon={<BarChartOutlined sx={{ fontSize: 18 }} />}
        status={{ intent: 'danger', label: 'Failed' }}
        ariaLabel="Export summary"
      >
        <DetailField
          icon={<LabelOutlined sx={{ fontSize: 16 }} />}
          label="Export Type"
          value={details.exportType}
          valueClassName="break-words"
        />
      </EmailDetailCard>

      <ErrorMessageAlert message={details.errorMessage} />

      {details.retryUrl ? (
        <div className="w-full sm:w-fit">
          <Button
            variant="primary"
            size="md"
            className="!w-full sm:!w-auto"
            tabIndex={-1}
            onClick={(e) => e.preventDefault()}
          >
            Try Again
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function EmailTemplateBodySlot({ content }: { content: EmailTemplateContent }) {
  const { bodyVariant, bodyPlaceholder } = content;

  if (bodyVariant === 'password-reset' && content.passwordReset) {
    return <PasswordResetBody details={content.passwordReset} />;
  }
  if (bodyVariant === 'access-request-submitted' && content.accessRequest) {
    return <AccessRequestSubmittedBody details={content.accessRequest} />;
  }
  if (bodyVariant === 'review-request-new' && content.reviewRequest) {
    return <NewReviewRequestBody details={content.reviewRequest} />;
  }
  if (bodyVariant === 'review-due-approaching' && content.reviewDueApproaching) {
    return <ReviewDueApproachingBody details={content.reviewDueApproaching} />;
  }
  if (bodyVariant === 'review-inactivity-reminder' && content.reviewInactivityReminder) {
    return <ReviewInactivityReminderBodyView details={content.reviewInactivityReminder} />;
  }
  if (bodyVariant === 'welcome-organization-v4' && content.welcomeOrganization) {
    return <WelcomeOrganizationV4Body details={content.welcomeOrganization} />;
  }
  if (bodyVariant === 'welcome-organization-v3' && content.welcomeOrganization) {
    return <WelcomeOrganizationV3Body details={content.welcomeOrganization} />;
  }
  if (bodyVariant === 'welcome-organization-v2' && content.welcomeOrganization) {
    return <WelcomeOrganizationV2Body details={content.welcomeOrganization} />;
  }
  if (bodyVariant === 'welcome-organization' && content.welcomeOrganization) {
    return <WelcomeOrganizationBodyView details={content.welcomeOrganization} />;
  }
  if (bodyVariant === 'access-deprovisioned' && content.accessDeprovisioned) {
    return <AccessDeprovisionedBodyView details={content.accessDeprovisioned} />;
  }
  if (bodyVariant === 'provisioning-action-required' && content.provisioningActionRequired) {
    return <ProvisioningActionRequiredBodyView details={content.provisioningActionRequired} />;
  }
  if (bodyVariant === 'reviewer-attention-required' && content.reviewerAttentionRequired) {
    return <ReviewerAttentionRequiredBodyView details={content.reviewerAttentionRequired} />;
  }
  if (bodyVariant === 'review-overdue' && content.reviewOverdue) {
    return <ReviewOverdueBodyView details={content.reviewOverdue} />;
  }
  if (bodyVariant === 'provisioning-outcome' && content.provisioningOutcome) {
    return <ProvisioningOutcomeBodyView details={content.provisioningOutcome} />;
  }
  if (bodyVariant === 'review-duration-extended' && content.reviewDurationExtended) {
    return <ReviewDurationExtendedBodyView details={content.reviewDurationExtended} />;
  }
  if (bodyVariant === 'campaign-review-new' && content.campaignReviewNew) {
    return <CampaignReviewNewBodyView details={content.campaignReviewNew} />;
  }
  if (bodyVariant === 'role-mining-results' && content.roleMiningResults) {
    return <RoleMiningResultsBodyView details={content.roleMiningResults} />;
  }
  if (bodyVariant === 'welcome-application' && content.welcomeApplication) {
    return <WelcomeApplicationBodyView details={content.welcomeApplication} />;
  }
  if (bodyVariant === 'access-reconciliation-skipped' && content.accessReconciliationSkipped) {
    return <AccessReconciliationSkippedBody details={content.accessReconciliationSkipped} />;
  }
  if (bodyVariant === 'governance-report' && content.governanceReport) {
    return <GovernanceReportBody details={content.governanceReport} />;
  }
  if (bodyVariant === 'out-of-band-review' && content.outOfBandReview) {
    return <OutOfBandReviewBody details={content.outOfBandReview} />;
  }
  if (bodyVariant === 'out-of-band-decision' && content.outOfBandDecision) {
    return <OutOfBandDecisionBody details={content.outOfBandDecision} />;
  }
  if (bodyVariant === 'sponsor-assigned' && content.sponsorAssigned) {
    return <SponsorAssignedBody details={content.sponsorAssigned} />;
  }
  if (bodyVariant === 'evidence-package-ready' && content.evidencePackageReady) {
    return <EvidencePackageReadyBody details={content.evidencePackageReady} />;
  }
  if (bodyVariant === 'evidence-schedule-failed' && content.evidenceScheduleFailed) {
    return <EvidenceScheduleFailedBody details={content.evidenceScheduleFailed} />;
  }
  if (bodyVariant === 'platform-notice' && content.platformNotice) {
    return <PlatformNoticeBodyView details={content.platformNotice} />;
  }
  if (bodyVariant === 'scheduled-maintenance' && content.scheduledMaintenance) {
    return <ScheduledMaintenanceBodyView details={content.scheduledMaintenance} />;
  }
  if (bodyVariant === 'csv-export-failed' && content.csvExportFailed) {
    return <CsvExportFailedBody details={content.csvExportFailed} />;
  }
  if (bodyVariant === 'csv-processing-completed' && content.csvProcessingCompleted) {
    return <CsvProcessingCompletedBody details={content.csvProcessingCompleted} />;
  }
  if (bodyVariant === 'csv-processing-failed' && content.csvProcessingFailed) {
    return <CsvProcessingFailedBody details={content.csvProcessingFailed} />;
  }
  if (bodyVariant === 'verification-otp' && content.verificationOtp) {
    return <VerificationOtpBody details={content.verificationOtp} />;
  }
  if (bodyVariant === 'emergency-access-assigned' && content.emergencyAccessAssigned) {
    return <EmergencyAccessAssignedBody details={content.emergencyAccessAssigned} />;
  }
  return <PlaceholderBody label={bodyPlaceholder ?? 'Place Content Here'} />;
}
