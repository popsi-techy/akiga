'use client';

/**
 * Bodies for the System & Operations, External Identity and Compliance Evidence templates.
 *
 * Every body reads in the same order as the rest of the console: one sentence on what happened,
 * a details card (title, icon, a status chip only when the state matters), what the reader has to
 * do, then the one action with its fallback link.
 */

import AppsOutlined from '@mui/icons-material/AppsOutlined';
import AttachFileOutlined from '@mui/icons-material/AttachFileOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import FingerprintOutlined from '@mui/icons-material/FingerprintOutlined';
import GavelOutlined from '@mui/icons-material/GavelOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import MailOutlineOutlined from '@mui/icons-material/MailOutlineOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SdStorageOutlined from '@mui/icons-material/SdStorageOutlined';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import TagOutlined from '@mui/icons-material/TagOutlined';
import ViewListOutlined from '@mui/icons-material/ViewListOutlined';
import WorkOutlineOutlined from '@mui/icons-material/WorkOutlineOutlined';
import { StatusChip } from '@ds/components';
import type {
  AccessReconciliationSkippedBody,
  EvidencePackageReadyBody,
  EvidenceScheduleFailedBody,
  GovernanceReportBody,
  OutOfBandDecisionBody,
  OutOfBandReviewBody,
  ShortenedSection,
  SponsorAssignedBody,
} from '@/data/email-templates';
import {
  CtaWithFallback,
  DetailField,
  EmailBodyStack,
  EmailDetailCard,
  ErrorMessageAlert,
  NoticeAction,
  NoticeImpact,
} from './emailTemplateParts';

const field = (Icon: typeof LabelOutlined) => <Icon sx={{ fontSize: 16 }} />;
const head = (Icon: typeof LabelOutlined) => <Icon sx={{ fontSize: 18 }} />;

// ---------------------------------------------------------------- System & Operations

export function AccessReconciliationSkippedBody({ details }: { details: AccessReconciliationSkippedBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        An automated access change for <span className="font-emphasis">{details.userName}</span> was not applied,
        because another task was already changing this user identity&apos;s access. It was not retried.
      </p>
      {/* The person first, by name and email; the raw ID stays, as the reference support asks for. */}
      <EmailDetailCard
        title="Task Details"
        icon={head(SyncProblemOutlined)}
        status={{ intent: 'warning', label: 'Skipped' }}
        ariaLabel="Task details"
      >
        <DetailField icon={field(LabelOutlined)} label="Task" value={details.taskName} />
        <DetailField icon={field(PersonOutlineOutlined)} label="User Identity" value={details.userName} />
        <DetailField icon={field(MailOutlineOutlined)} label="Email" value={details.userEmail} valueClassName="break-all" />
        <DetailField
          icon={field(FingerprintOutlined)}
          label="User ID"
          value={details.userId}
          valueClassName="break-all font-mono text-body-sm"
        />
        <DetailField icon={field(EventOutlined)} label="Skipped On" value={details.skippedAt} valueClassName="tabular-nums" />
        <DetailField icon={field(SyncProblemOutlined)} label="Reason" value={details.reason} />
      </EmailDetailCard>
      <NoticeAction
        headline="Review This User Identity's Access"
        steps={[
          'Open the user identity and check the access it holds now.',
          'Run the joiner workflow again if any expected access is still missing.',
        ]}
      />
      <CtaWithFallback buttonLabel="Open User Identity" url={details.userUrl} />
    </EmailBodyStack>
  );
}

const GOVERNANCE_COPY: Record<
  GovernanceReportBody['outcome'],
  { intro: string; status: { intent: 'success' | 'warning' | 'danger'; label: string } }
> = {
  ready: {
    intro:
      'The report you generated is attached to this email as a document, with its summary, every chart, and the data behind each section.',
    status: { intent: 'success', label: 'Attached' },
  },
  'too-large': {
    intro:
      'The rows per section you selected made the document too large to attach to an email. Reduce the number of rows and generate the report again to receive it.',
    status: { intent: 'warning', label: 'Too Large to Attach' },
  },
  failed: {
    intro:
      'The report itself was generated and is ready to open. Only the document could not be prepared, so nothing is attached to this email.',
    status: { intent: 'danger', label: 'Document Not Generated' },
  },
};

/**
 * Sections the document cuts short. It holds at most `limit` rows per section; any section with
 * more is listed here, with how many of its rows made it in.
 */
function ShortenedCard({ sections, limit, tooLarge = false }: { sections: ShortenedSection[]; limit?: number; tooLarge?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body-sm text-text-secondary">
        {limit
          ? `You chose to include ${limit} rows per section. These sections have more than that, so the document holds the first ${limit} of each.`
          : 'These sections have more rows than you chose to include in the document.'}
      </p>
      <EmailDetailCard
        title={`Sections Not Shown in Full (${sections.length})`}
        icon={head(ViewListOutlined)}
        ariaLabel="Sections not shown in full"
      >
        {sections.map((sec) => (
          <DetailField
            key={sec.section}
            icon={field(ViewListOutlined)}
            label={sec.section}
            value={`${sec.shown} of ${sec.total} rows included`}
            valueClassName="tabular-nums"
          />
        ))}
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        {/* Too large asks for fewer rows, so it does not also suggest more. */}
        {tooLarge
          ? 'Fewer rows per section keeps these sections shorter and the document small enough to send.'
          : 'To download more rows, open the report, raise the rows per section, and generate it again.'}
      </p>
    </div>
  );
}

/** One body for the governance report's three outcomes; the card and the next step change with it. */
export function GovernanceReportBody({ details }: { details: GovernanceReportBody }) {
  const copy = GOVERNANCE_COPY[details.outcome];
  const shortened = details.shortened ?? [];
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">{copy.intro}</p>
      <EmailDetailCard title="Report Details" icon={head(DescriptionOutlined)} status={copy.status} ariaLabel="Report details">
        <DetailField icon={field(DescriptionOutlined)} label="Report" value={details.reportName} />
        {details.outcome !== 'failed' && (
          <DetailField
            icon={field(ViewListOutlined)}
            label="Sections"
            value={details.rowsPerSection ? `${details.sections}, at ${details.rowsPerSection} rows each` : String(details.sections)}
            valueClassName="tabular-nums"
          />
        )}
        {details.outcome === 'too-large' && details.fileSize && (
          <DetailField
            icon={field(SdStorageOutlined)}
            label="Size"
            value={`${details.fileSize}, over the ${details.sizeLimit} email limit`}
            valueClassName="tabular-nums"
          />
        )}
      </EmailDetailCard>

      {details.outcome === 'too-large' && (
        <NoticeAction
          headline="Get the Report by Email"
          steps={[
            'Open the report and select Configure.',
            `Set rows per section to ${details.suggestedRows}.`,
            'Generate the report again.',
          ]}
          text="The tables get shorter; every section, chart and total stays the same."
        />
      )}
      {details.outcome === 'failed' && (
        <NoticeAction
          headline="Try Generating the Document Again"
          steps={[
            'Open the report and select Generate Report.',
            'If it fails again, forward this email to support so they can check the logs.',
          ]}
        />
      )}

      {shortened.length > 0 && <ShortenedCard sections={shortened} limit={details.rowsPerSection} tooLarge={details.outcome === 'too-large'} />}

      <CtaWithFallback buttonLabel="Open Report" url={details.reportUrl} />
    </EmailBodyStack>
  );
}

// ---------------------------------------------------------------- Reviews

/**
 * Out-of-band changes held for a reviewer. What happened in one sentence; where and how they were
 * found; the changes themselves as sentences (the first three, the rest counted); what each
 * decision does; then the one action.
 */
export function OutOfBandReviewBody({ details }: { details: OutOfBandReviewBody }) {
  const total = details.changes.reduce((n, c) => n + c.count, 0);
  // "3 Entitlements, 1 Account": the count per resource type, largest first.
  const byType = [...details.changes]
    .filter((c) => c.count > 0)
    .sort((x, y) => y.count - x.count)
    .map((c) => `${c.count} ${c.count === 1 ? c.resource : `${c.resource}s`}`)
    .join(', ');
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        A sync of <span className="font-emphasis">{details.applicationName}</span> found {total}{' '}
        {total === 1 ? 'change' : 'changes'} made directly in the application, without an access request.{' '}
        {total === 1 ? 'It is' : 'They are'} already in effect, so decide for {total === 1 ? 'it' : 'each one'}{' '}
        whether to accept or revert.
      </p>
      {/* One card per application: the changes are counted here and listed behind Review Changes. */}
      <EmailDetailCard
        title="Out-of-Band Changes"
        icon={head(DifferenceOutlined)}
        status={{ intent: 'warning', label: 'Pending' }}
        ariaLabel="Out-of-band changes"
      >
        <DetailField icon={field(AppsOutlined)} label="Application" value={details.applicationName} />
        <DetailField icon={field(EventOutlined)} label="Detected On" value={details.detectedAt} valueClassName="tabular-nums" />
        <DetailField
          icon={field(ViewListOutlined)}
          label="Changes"
          value={
            <>
              {total} <span className="text-body-sm text-text-secondary">({byType})</span>
            </>
          }
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        <span className="font-emphasis text-text-primary">Accept</span> confirms a change as it is.{' '}
        <span className="font-emphasis text-text-primary">Revert</span> undoes it in the application and revokes the
        access there.
      </p>
      <CtaWithFallback buttonLabel="Review Changes" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

/**
 * One decision on one out-of-band change. Revert is the action that changes something, so its email says
 * what it undid; Accept only confirms the change as it stands.
 */
export function OutOfBandDecisionBody({ details }: { details: OutOfBandDecisionBody }) {
  const reverted = details.decision === 'reverted';
  const verb = reverted ? 'Reverted' : 'Accepted';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        <span className="font-emphasis">{details.decidedBy}</span> {reverted ? 'reverted' : 'accepted'} a change made
        directly in <span className="font-emphasis">{details.applicationName}</span>.{' '}
        {reverted ? (details.outcome ?? 'It was undone in the application.') : 'It is confirmed and stays as it is.'}
      </p>
      <EmailDetailCard
        title="Out-of-Band Change"
        icon={head(DifferenceOutlined)}
        status={{ intent: reverted ? 'danger' : 'success', label: verb }}
        ariaLabel="Out-of-band change"
      >
        <DetailField icon={field(AppsOutlined)} label="Application" value={details.applicationName} />
        <DetailField
          icon={field(ViewListOutlined)}
          label="Change"
          value={
            <>
              {details.subject} <span className="text-body-sm text-text-secondary">{details.change}</span>
            </>
          }
        />
        <DetailField
          icon={field(details.resource === 'Account' ? PersonOutlineOutlined : LabelOutlined)}
          label="Resource Type"
          value={<StatusChip intent="neutral" dot={false} label={details.resource} />}
        />
        <DetailField icon={field(PersonOutlineOutlined)} label={`${verb} By`} value={details.decidedBy} />
        <DetailField icon={field(EventOutlined)} label={`${verb} On`} value={details.decidedAt} valueClassName="tabular-nums" />
        {details.justification ? (
          <DetailField icon={field(DescriptionOutlined)} label="Justification" value={details.justification} />
        ) : null}
      </EmailDetailCard>
      <CtaWithFallback buttonLabel="View Change" url={details.changeUrl} />
    </EmailBodyStack>
  );
}

// ---------------------------------------------------------------- External Identity

export function SponsorAssignedBody({ details }: { details: SponsorAssignedBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        You are now the sponsor for <span className="font-emphasis">{details.userName}</span>, an external user. Review
        their onboarding request and approve or reject it.
      </p>
      <EmailDetailCard
        title="External User"
        icon={head(BadgeOutlined)}
        status={{ intent: 'warning', label: 'Awaiting Review' }}
        ariaLabel="External user"
      >
        <DetailField icon={field(PersonOutlineOutlined)} label="Name" value={details.userName} />
        <DetailField icon={field(MailOutlineOutlined)} label="Email" value={details.userEmail} valueClassName="break-all" />
        <DetailField
          icon={field(WorkOutlineOutlined)}
          label="Identity Type"
          value={<StatusChip intent="neutral" dot={false} label={details.identityType} />}
        />
        <DetailField icon={field(AppsOutlined)} label="Application" value={details.source} />
        <DetailField icon={field(EventOutlined)} label="Requested On" value={details.requestedAt} valueClassName="tabular-nums" />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        As the sponsor, you are accountable for this user&apos;s access for as long as they work with your
        organization, including renewing or ending it.
      </p>
      <CtaWithFallback buttonLabel="Review Onboarding Request" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

// ---------------------------------------------------------------- Compliance Evidence

export function EvidencePackageReadyBody({ details }: { details: EvidencePackageReadyBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        A scheduled compliance evidence package has been generated, ready for your review.
      </p>
      <EmailDetailCard
        title="Evidence Package"
        icon={head(Inventory2Outlined)}
        ariaLabel="Evidence package"
      >
        <DetailField
          icon={field(TagOutlined)}
          label="Package ID"
          value={details.packageId}
          valueClassName="font-mono text-body-sm tabular-nums"
        />
        <DetailField icon={field(GavelOutlined)} label="Framework" value={details.framework} />
        <DetailField icon={field(CalendarMonthOutlined)} label="Audit Period" value={details.period} valueClassName="tabular-nums" />
        <DetailField icon={field(EventRepeatOutlined)} label="Schedule" value={details.scheduleName} />
        <DetailField icon={field(EventOutlined)} label="Generated On" value={details.sealedAt} valueClassName="tabular-nums" />
      </EmailDetailCard>
      {details.partial && (
        <NoticeImpact title="Package status" level="brief" headline="This Package Is Partial">
          At least one report could not be produced for the period, or current data was used in its place. The
          affected reports are listed in the package&apos;s control evidence index. Review the disclosures before
          filing.
        </NoticeImpact>
      )}
      {/* Why there is no attachment, said once and plainly: it is a control, not an omission. */}
      <NoticeImpact title="Package delivery" level="limited" headline="The Package Is Not Attached">
        Download it with the button below, where every copy is checked against its recorded digest and your access is verified first.
      </NoticeImpact>
      <CtaWithFallback buttonLabel="View Evidence Package" url={details.packageUrl} />
    </EmailBodyStack>
  );
}

export function EvidenceScheduleFailedBody({ details }: { details: EvidenceScheduleFailedBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        A scheduled evidence package could not be generated. The schedule retried and has now stopped for this period.
      </p>
      <EmailDetailCard
        title="Schedule Details"
        icon={head(EventRepeatOutlined)}
        status={{ intent: 'danger', label: 'Failed' }}
        ariaLabel="Schedule details"
      >
        <DetailField icon={field(EventRepeatOutlined)} label="Schedule" value={details.scheduleName} />
        <DetailField icon={field(GavelOutlined)} label="Framework" value={details.framework} />
        <DetailField icon={field(CalendarMonthOutlined)} label="Audit Period" value={details.period} valueClassName="tabular-nums" />
        <DetailField
          icon={field(ReplayOutlined)}
          label="Attempts"
          value={`${details.attempts} ${details.attempts === 1 ? 'attempt' : 'attempts'}, all failed`}
          valueClassName="tabular-nums"
        />
        <DetailField icon={field(EventOutlined)} label="Next Run" value={details.nextRun} valueClassName="tabular-nums" />
      </EmailDetailCard>
      <ErrorMessageAlert title="Why the Run Failed" message={details.errorMessage} />
      <NoticeImpact title="Period coverage" level="outage" headline="This Period Has No Evidence">
        The schedule itself is unaffected and runs again at its next time, but until then this period stays
        uncovered unless someone generates it manually.
      </NoticeImpact>
      <NoticeAction
        headline="How to Recover This Period"
        steps={[
          'Check the schedule configuration and the connections it reads from.',
          'Start a manual run from the Schedules tab to generate this period.',
        ]}
      />
      <CtaWithFallback buttonLabel="Open Schedules" url={details.schedulesUrl} />
    </EmailBodyStack>
  );
}
