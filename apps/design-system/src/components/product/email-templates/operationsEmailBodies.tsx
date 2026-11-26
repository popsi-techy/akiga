'use client';

/**
 * Bodies for the System & Operations, External Identity and Compliance Evidence templates.
 *
 * Every body reads in the same order as the rest of the console: one sentence on what happened,
 * a details card (title, icon, a status chip only when the state matters), what the reader has to
 * do, then the one action with its fallback link.
 */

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
import SourceOutlined from '@mui/icons-material/SourceOutlined';
import SyncProblemOutlined from '@mui/icons-material/SyncProblemOutlined';
import TagOutlined from '@mui/icons-material/TagOutlined';
import ViewListOutlined from '@mui/icons-material/ViewListOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import WorkOutlineOutlined from '@mui/icons-material/WorkOutlineOutlined';
import type {
  AccessReconciliationSkippedBody,
  EvidencePackageReadyBody,
  EvidenceScheduleFailedBody,
  GovernanceReportBody,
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
  ResourceListCard,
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
          'Open the user identity in IGA and check the access it holds now.',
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
      'The report you generated is attached to this email as a PDF, with its summary, every chart, and the data behind each section.',
    status: { intent: 'success', label: 'Attached' },
  },
  'too-large': {
    intro:
      'The report was built exactly as you configured it, but it is larger than an email can carry. Nothing went wrong, and the full report is waiting in IGA.',
    status: { intent: 'warning', label: 'Not Attached' },
  },
  failed: {
    intro:
      'The report itself was generated and is available in IGA. Only the PDF could not be prepared, so nothing is attached to this email.',
    status: { intent: 'danger', label: 'PDF Failed' },
  },
};

function ShortenedCard({ sections }: { sections: ShortenedSection[] }) {
  return (
    <ResourceListCard
      title={`Shortened in the PDF (${sections.length})`}
      icon={head(ViewListOutlined)}
      items={sections.map((s) => `${s.section}: ${s.shown} of ${s.total} rows`)}
      ariaLabel="Sections shortened in the PDF"
    />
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
        <DetailField icon={field(EventOutlined)} label="Generated On" value={details.generatedAt} valueClassName="tabular-nums" />
        <DetailField
          icon={field(ViewListOutlined)}
          label="Sections"
          value={details.rowsPerSection ? `${details.sections}, at ${details.rowsPerSection} rows each` : String(details.sections)}
          valueClassName="tabular-nums"
        />
        {details.fileName && (
          <DetailField
            icon={field(AttachFileOutlined)}
            label="Attachment"
            value={details.fileSize ? `${details.fileName} (${details.fileSize})` : details.fileName}
            valueClassName="break-all"
          />
        )}
        {details.outcome === 'too-large' && details.fileSize && (
          <DetailField
            icon={field(SdStorageOutlined)}
            label="PDF Size"
            value={`${details.fileSize}, over the ${details.sizeLimit} email limit`}
            valueClassName="tabular-nums"
          />
        )}
      </EmailDetailCard>

      {details.outcome === 'too-large' && (
        <NoticeAction
          headline="Get the Report by Email"
          steps={[
            'Open the report in IGA and select Configure.',
            `Set rows per section to ${details.suggestedRows}.`,
            'Generate the report again.',
          ]}
          text="The tables get shorter; every section, chart and total stays the same."
        />
      )}
      {details.outcome === 'failed' && (
        <NoticeAction
          headline="Try Generating the PDF Again"
          steps={[
            'Open the report in IGA and select Generate Report.',
            'If it fails again, forward this email to support so they can check the logs.',
          ]}
        />
      )}

      {shortened.length > 0 && (
        <div className="flex flex-col gap-2">
          <ShortenedCard sections={shortened} />
          <p className="text-body-sm text-text-secondary">Open the report in IGA to see every row.</p>
        </div>
      )}

      <CtaWithFallback buttonLabel="Open Report" url={details.reportUrl} />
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
        <DetailField icon={field(WorkOutlineOutlined)} label="Identity Type" value={details.identityType} />
        <DetailField icon={field(SourceOutlined)} label="Source" value={details.source} />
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
        A scheduled compliance evidence package has been generated and sealed, ready for your review.
      </p>
      <EmailDetailCard
        title="Evidence Package"
        icon={head(Inventory2Outlined)}
        status={details.partial ? { intent: 'warning', label: 'Partial' } : { intent: 'success', label: 'Complete' }}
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
        <DetailField icon={field(EventOutlined)} label="Sealed On" value={details.sealedAt} valueClassName="tabular-nums" />
      </EmailDetailCard>
      {details.partial && (
        <NoticeImpact title="Package status" level="brief" headline="This Package Is Partial">
          At least one report could not be produced for the period, or current data was used in its place. The
          affected reports are listed in the package&apos;s control evidence index. Review the disclosures before
          filing.
        </NoticeImpact>
      )}
      {/* Why there is no attachment, said once and plainly: it is a control, not an omission. */}
      <p className="flex items-start gap-2 text-body-sm text-text-secondary">
        <VerifiedUserOutlined sx={{ fontSize: 16 }} className="mt-0.5 shrink-0 text-icon" aria-hidden />
        <span>
          The package is not attached. Download it from IGA, where every copy is checked against its sealed digest
          and your access is verified first.
        </span>
      </p>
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
      <ErrorMessageAlert message={details.errorMessage} />
      <NoticeImpact title="Period coverage" level="outage" headline="This Period Has No Evidence">
        The schedule itself is unaffected and runs again at its next time, but until then this period stays
        uncovered unless someone generates it manually.
      </NoticeImpact>
      <NoticeAction
        headline="Cover This Period"
        steps={[
          'Check the schedule configuration and the connections it reads from.',
          'Start a manual run from the Schedules tab to generate this period.',
        ]}
      />
      <CtaWithFallback buttonLabel="Open Schedules" url={details.schedulesUrl} />
    </EmailBodyStack>
  );
}
