'use client';

import AppsOutlined from '@mui/icons-material/AppsOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import FolderOffOutlined from '@mui/icons-material/FolderOffOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import PendingActionsOutlined from '@mui/icons-material/PendingActionsOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import MailOutlineOutlined from '@mui/icons-material/MailOutlineOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import ArrowForward from '@mui/icons-material/ArrowForward';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import TimerOutlined from '@mui/icons-material/TimerOutlined';
import type { ReactNode } from 'react';
import { Button, type StatusIntent } from '@ds/components';
import type {
  AccessDeprovisionedBody,
  CampaignReviewNewBody,
  ProvisioningActionRequiredBody,
  ProvisioningOutcomeBody,
  ReviewDurationExtendedBody,
  ReviewInactivityReminderBody,
  ReviewOverdueBody,
  ReviewerAttentionRequiredBody,
  RoleMiningResultsBody,
  ScheduledMaintenanceBody,
  WelcomeApplicationBody,
  WelcomeOrganizationBody,
} from '@/data/email-templates';
import {
  CtaWithFallback,
  DetailField,
  EmailBodyStack,
  EmailDetailCard,
  FitList,
  ResourceListCard,
  TempPasswordCard,
} from './emailTemplateParts';

const ACCESS_GROUP_ICON: Record<string, ReactNode> = {
  Application: <AppsOutlined sx={{ fontSize: 16 }} />,
  'Technical Role': <LaptopOutlined sx={{ fontSize: 16 }} />,
  'Business Role': <BusinessOutlined sx={{ fontSize: 16 }} />,
};

function ProvisioningTaskCard({
  details,
  ariaLabel,
  status,
}: {
  details: ProvisioningActionRequiredBody | ProvisioningOutcomeBody;
  ariaLabel: string;
  status?: { intent: StatusIntent; label: string };
}) {
  return (
    <EmailDetailCard
      title="Request Details"
      icon={<AssignmentOutlined sx={{ fontSize: 18 }} />}
      status={status}
      ariaLabel={ariaLabel}
    >
      <DetailField icon={<LabelOutlined sx={{ fontSize: 16 }} />} label="Operation" value={details.operation} />
      <DetailField
        icon={<PersonOutlineOutlined sx={{ fontSize: 16 }} />}
        label="Account"
        value={details.accountEmail}
        valueClassName="break-all text-brand"
      />
      <DetailField
        icon={<VpnKeyOutlined sx={{ fontSize: 16 }} />}
        label="Entitlement"
        value={details.entitlementName}
      />
      <DetailField icon={<FolderOutlined sx={{ fontSize: 16 }} />} label="Source" value={details.sourceName} />
      <DetailField icon={<LabelOutlined sx={{ fontSize: 16 }} />} label="Request Type" value={details.requestType} />
    </EmailDetailCard>
  );
}

export function ReviewInactivityReminderBody({ details }: { details: ReviewInactivityReminderBody }) {
  const dayWord = details.daysInactive === 1 ? 'day' : 'days';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        Your assigned resources have not been reviewed or updated recently. Complete your reviews before the
        campaign deadline.
      </p>
      {/* "Review activity" rather than "Review inactivity": the heading above already
          says nothing has happened, and a card repeating it spends its title on the news
          instead of on what it holds — how long the queue has been idle, and where it
          stands. It also joins its siblings, which are all `Review <noun>`. The header
          icon is pending work, not time, so it no longer duplicates the hourglass on the
          Period row directly beneath it. */}
      <EmailDetailCard
        title="Review Activity"
        icon={<PendingActionsOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Review activity"
      >
        {/* One row, not two. "Period: 3 days" and "Status: no activity for 3 days" were
            the same fact twice — the second row spent a whole line restating the first
            and naming what the paragraph above already named. The label carries what the
            duration is a duration *of*, so the number needs no sentence around it. */}
        <DetailField
          icon={<HourglassEmptyOutlined sx={{ fontSize: 16 }} />}
          label="Inactivity Period"
          value={`${details.daysInactive} ${dayWord}`}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <CtaWithFallback buttonLabel="Open Review Dashboard" url={details.dashboardUrl} />
    </EmailBodyStack>
  );
}

/*
 * The welcome email's steps. Each step keeps a header above its card; each card holds its own
 * title, a one-line purpose, the action, and a quiet fallback — in the product's theme: white
 * surface, grey outline, orange primary.
 */
const STEP_CARD = 'rounded-xl border border-border bg-subtle p-5';

function WelcomeStep({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <p className="text-body-sm text-text-primary">
        {step}. {title}
      </p>
      {children}
    </section>
  );
}

/** A card's title row. Owns the gap to the description under it, so every card spaces alike. */
function CardHead({ title, pill }: { title: string; pill?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-4">
      <h2 className="text-h5 text-text-primary">{title}</h2>
      {pill}
    </div>
  );
}

function OutlinePill({ icon, tone, children }: { icon?: ReactNode; tone?: 'warning'; children: ReactNode }) {
  // A deadline reads as a warning; anything else stays a neutral outline.
  const look =
    tone === 'warning'
      ? 'bg-[var(--ds-color-status-warning-subtle)] text-[var(--ds-color-status-warning-fg)] ring-[var(--ds-color-status-warning-border)]'
      : 'text-text-secondary ring-border';
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-caption ring-1 ${look}`}>
      {icon}
      {children}
    </span>
  );
}

/** The quiet inset under a card's action: the raw address, for clients that drop buttons. */
function LinkInset({ label, url }: { label: string; url: string }) {
  return (
    <div className="mt-4 border-t border-border pt-3">
      <p className="text-caption text-text-tertiary">{label}</p>
      <p className="mt-0.5 break-all text-caption">
        <a
          href={url}
          className="text-text-link underline underline-offset-2"
          tabIndex={-1}
          onClick={(e) => e.preventDefault()}
        >
          {url}
        </a>
      </p>
    </div>
  );
}

function CardButton({ variant, children }: { variant: 'primary' | 'secondary'; children: ReactNode }) {
  return (
    <div className="mt-4">
      <Button
        variant={variant}
        size="sm"
        endIcon={<ArrowForward sx={{ fontSize: 16 }} />}
        tabIndex={-1}
        onClick={(e) => e.preventDefault()}
      >
        {children}
      </Button>
    </div>
  );
}

export function WelcomeOrganizationBody({ details }: { details: WelcomeOrganizationBody }) {
  // In the order the new hire acts: the password unlocks everything, the dashboard is where
  // they go next, and the access summary is reference they can read at any time.
  return (
    <div className="flex flex-col gap-8">
      <WelcomeStep step={1} title="Activate the account by setting a new password">
        <div className={STEP_CARD}>
          <CardHead
            title="Account Activation"
            pill={
              <OutlinePill tone="warning" icon={<AccessTimeOutlined sx={{ fontSize: 14 }} aria-hidden />}>
                Expires in {details.linkExpiresInLabel}
              </OutlinePill>
            }
          />
          <p className="text-body-sm text-text-secondary">
            Activate the account for <span className="text-body-sm-strong text-text-primary">{details.username}</span>{' '}
            by choosing a password. It is used with this username to sign in to the dashboard.
          </p>
          <CardButton variant="primary">Set Password</CardButton>
          <LinkInset label="Button not working? Paste this link into a browser:" url={details.setPasswordUrl} />
        </div>
      </WelcomeStep>

      <WelcomeStep step={2} title="Sign in to the dashboard once the password is set">
        <div className={STEP_CARD}>
          <CardHead title="IGA Dashboard" />
          <p className="text-body-sm text-text-secondary">
            Sign in to view access, track requests, and manage the profile.
          </p>
          <CardButton variant="secondary">Sign In</CardButton>
          <LinkInset label="Button not working? Paste this link into a browser:" url={details.portalUrl} />
        </div>
      </WelcomeStep>

      <WelcomeStep step={3} title="View the access assigned to the account">
        <EmailDetailCard
          title="Access Summary"
          icon={<FolderOutlined sx={{ fontSize: 18 }} />}
          ariaLabel="Granted resources"
        >
          {details.resourceGroups.map((group) => (
            <DetailField
              key={group.label}
              icon={ACCESS_GROUP_ICON[group.label]}
              label={group.label}
              value={<FitList items={group.items} />}
            />
          ))}
        </EmailDetailCard>
      </WelcomeStep>
    </div>
  );
}

export function AccessDeprovisionedBody({ details }: { details: AccessDeprovisionedBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        The following employee has been offboarded and their access has been revoked in the identity governance
        system.
      </p>
      <EmailDetailCard
        title="Offboarded Employee"
        icon={<PersonOffOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Offboarded employee"
      >
        <DetailField
          icon={<PersonOutlineOutlined sx={{ fontSize: 16 }} />}
          label="Name"
          value={details.employeeName}
        />
        <DetailField
          icon={<MailOutlineOutlined sx={{ fontSize: 16 }} />}
          label="Email"
          value={details.employeeEmail}
          valueClassName="break-all text-brand"
        />
      </EmailDetailCard>
      <ResourceListCard
        title="Deprovisioned Resources"
        icon={<FolderOffOutlined sx={{ fontSize: 18 }} />}
        items={details.deprovisionedResources}
        ariaLabel="Deprovisioned resources"
      />
      <p className="text-body-sm text-text-secondary">
        This action was performed as part of the standard offboarding process. All access has been revoked per your
        organization&apos;s security policies. If you believe this was done in error, contact the IT team immediately.
      </p>
    </EmailBodyStack>
  );
}

export function ProvisioningActionRequiredBody({ details }: { details: ProvisioningActionRequiredBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        A provisioning request related to{' '}
        <span className="font-emphasis text-text-primary">{details.sourceName}</span> requires your action. Please
        review and take the appropriate next step.
      </p>
      <ProvisioningTaskCard details={details} ariaLabel="Provisioning request details" />
      <CtaWithFallback buttonLabel="Review Request" url={details.actionUrl} />
      <p className="text-body-sm text-text-secondary">Please review this request at your earliest convenience.</p>
    </EmailBodyStack>
  );
}

export function ReviewerAttentionRequiredBody({ details }: { details: ReviewerAttentionRequiredBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        One or more reviewers on your team have unreviewed resources in the campaign{' '}
        <span className="font-emphasis text-text-primary">{details.campaignName}</span>. Please follow up so the
        campaign can stay on schedule.
      </p>
      <CtaWithFallback buttonLabel="View Campaign Review" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function ReviewOverdueBody({ details }: { details: ReviewOverdueBody }) {
  const dayWord = details.daysOverdue === 1 ? 'day' : 'days';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        You have missed the deadline for completing your assigned review in the access certification campaign.
      </p>
      {/* "Review deadline", not "Review overdue". Overdue was the third thing saying
          overdue inside four centimetres — the email's own heading, the paragraph above,
          and the amber chip on this very row. The chip is the status object and carries
          that; the title names what the card reports. It is also the title the same card
          carries in the due-date email, so one card means one thing in both. */}
      <EmailDetailCard
        title="Review Deadline"
        icon={<WarningAmberOutlined sx={{ fontSize: 18 }} />}
        status={{ intent: 'warning', label: 'Overdue' }}
        ariaLabel="Review deadline status"
      >
        <DetailField
          icon={<HourglassEmptyOutlined sx={{ fontSize: 16 }} />}
          label="Overdue By"
          value={`${details.daysOverdue} ${dayWord}`}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        While the review period has ended, contact your manager or an administrator if you need assistance or have
        questions.
      </p>
    </EmailBodyStack>
  );
}

export function ProvisioningOutcomeBody({ details }: { details: ProvisioningOutcomeBody }) {
  const actionLabel = details.reviewerAction === 'approved' ? 'Approved' : 'Rejected';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        Your request related to <span className="font-emphasis text-text-primary">{details.sourceName}</span> has been{' '}
        <span className="font-emphasis text-text-primary">{actionLabel.toLowerCase()}</span>.
      </p>
      <ProvisioningTaskCard
        details={details}
        ariaLabel="Provisioning request outcome"
        status={
          details.reviewerAction === 'approved'
            ? { intent: 'success', label: 'Approved' }
            : { intent: 'danger', label: 'Rejected' }
        }
      />
      <p className="text-body-sm text-text-secondary">
        If you have any questions, please contact your administrator.
      </p>
    </EmailBodyStack>
  );
}

export function ReviewDurationExtendedBody({ details }: { details: ReviewDurationExtendedBody }) {
  const dayWord = details.extendedByDays === 1 ? 'day' : 'days';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        The review duration for your assigned campaign has been extended. You can continue working through your
        assigned resources.
      </p>
      <EmailDetailCard
        title="Review Extension"
        icon={<EventOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Review extension"
      >
        <DetailField
          icon={<EventOutlined sx={{ fontSize: 16 }} />}
          label="Extended By"
          value={`${details.extendedByDays} ${dayWord}`}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">You can continue the review using the button below.</p>
      <CtaWithFallback buttonLabel="Continue Review" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function CampaignReviewNewBody({ details }: { details: CampaignReviewNewBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        A new review request has been generated for your campaign. Your decision is required before the campaign
        can proceed.
      </p>
      <EmailDetailCard
        title="Campaign Review"
        icon={<CampaignOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Campaign review details"
      >
        <DetailField
          icon={<CampaignOutlined sx={{ fontSize: 16 }} />}
          label="Campaign"
          value={details.campaignName}
        />
        <DetailField
          icon={<EventOutlined sx={{ fontSize: 16 }} />}
          label="Due Date"
          value={details.dueDate}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        Submit your decision before the due date.
      </p>
      <CtaWithFallback buttonLabel="Review Now" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function RoleMiningResultsBody({ details }: { details: RoleMiningResultsBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        A role mining session has completed for{' '}
        <span className="font-emphasis text-text-primary">{details.sourceName}</span>. The results are ready for your
        review — you can accept or reject the proposed roles.
      </p>
      {/* The product's own role-mining icon (`settingsIcons`), not a second bar chart:
          the header was wearing the same glyph as the Mined roles row directly beneath
          it, so the card's identity and its first field were indistinguishable. */}
      {/* "Outliers found" as a chip on the header, not amber on a metric.
          The count and its icon used to turn amber above zero, which spent a status
          color on a plain value in a definition list — §5.2 reserves status color for
          status objects, and the card has a slot for exactly one. The number stays a
          number; the card says whether it needs attention. */}
      <EmailDetailCard
        title="Role Mining Summary"
        icon={<InsightsOutlined sx={{ fontSize: 18 }} />}
        status={
          details.outlierAccountsCount > 0
            ? { intent: 'warning', label: 'Outliers Found' }
            : undefined
        }
        ariaLabel="Role mining summary"
      >
        <DetailField
          icon={<BarChartOutlined sx={{ fontSize: 16 }} />}
          label="Mined Roles"
          value={String(details.minedRolesCount)}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<WarningAmberOutlined sx={{ fontSize: 16 }} />}
          label="Outlier Accounts"
          value={String(details.outlierAccountsCount)}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        Review the discovered roles and outlier accounts. Accepted roles can be added to your organization&apos;s
        roles.
      </p>
      <CtaWithFallback buttonLabel="View Results" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function WelcomeApplicationBody({ details }: { details: WelcomeApplicationBody }) {
  const fullName = `${details.firstName} ${details.lastName}`.trim();
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        Hi <span className="font-emphasis text-text-primary">{fullName}</span>, your account has been created and you
        have been granted access to <span className="font-emphasis text-text-primary">{details.applicationName}</span>.
        Use the credentials below to sign in for the first time.
      </p>
      <TempPasswordCard password={details.tempPassword} applicationName={details.applicationName} />
      <div
        className="rounded-lg px-3 py-3 ring-1 ring-[var(--ds-color-status-warning-border)] sm:px-4"
        style={{ backgroundColor: 'var(--ds-color-status-warning-subtle)' }}
      >
        <p className="text-body-sm text-text-primary">
          <span className="font-emphasis">Important:</span> This is a one-time generated password. Change it
          immediately after your first login to keep your account secure.
        </p>
      </div>
    </EmailBodyStack>
  );
}

export function ScheduledMaintenanceBody({ details }: { details: ScheduledMaintenanceBody }) {
  // The reference notice, reordered for a skim: what is happening, then the window as facts,
  // then the IP change as its own card so it is not lost under the outage. Starts / Ends use the
  // product's started / completed row icons (clock, calendar), the same as run details.
  return (
    <EmailBodyStack>
      <p className="text-body text-text-secondary">
        A scheduled patch update will be performed on the IGA Platform. It will be unavailable during the
        maintenance window below.
      </p>
      <EmailDetailCard
        title="Maintenance Window"
        icon={<BuildOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Maintenance window"
      >
        <DetailField
          icon={<ScheduleOutlined sx={{ fontSize: 16 }} />}
          label="Starts"
          value={details.startsAt}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<EventOutlined sx={{ fontSize: 16 }} />}
          label="Ends"
          value={details.endsAt}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<TimerOutlined sx={{ fontSize: 16 }} />}
          label="Expected Downtime"
          value={details.downtimeLabel}
        />
      </EmailDetailCard>

      <section aria-label="IP address update" className={STEP_CARD}>
        <CardHead
          title="IP Address Update"
          pill={
            <OutlinePill tone="warning" icon={<WarningAmberOutlined sx={{ fontSize: 14 }} aria-hidden />}>
              Important
            </OutlinePill>
          }
        />
        <p className="text-body-sm text-text-secondary">
          As part of an infrastructure IP rotation, the IP address of the IGA Platform will also change. If the
          organization has IP allowlisting or firewall rules based on the current IP address, inform us so the
          necessary updates can be coordinated.
        </p>
        <p className="mt-2 text-body-sm text-text-secondary">
          The new IP address will be shared separately with the relevant customers.
        </p>
      </section>

      <p className="text-body-sm text-text-secondary">
        We appreciate your understanding and apologize for any inconvenience caused.
      </p>
    </EmailBodyStack>
  );
}
