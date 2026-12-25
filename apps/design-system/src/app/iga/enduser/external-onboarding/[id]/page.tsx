'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import SendOutlined from '@mui/icons-material/SendOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import LoginOutlined from '@mui/icons-material/LoginOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import Description from '@mui/icons-material/Description';
import Event from '@mui/icons-material/Event';
import ListAlt from '@mui/icons-material/ListAlt';
import {
  Avatar,
  Button,
  Card,
  Dialog,
  Drawer,
  IdentityCell,
  InfoBanner,
  Input,
  TimelineItem,
  type TimelineTone,
  useToast,
} from '@ds/components';
import { DetailNotFound, DetailShell, DetailShellSkeleton, InfoRow, InfoRowGroup } from '@/components/product/directory';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatRequestDate, formatRequestDateTime } from '@/data/access-requests';
import {
  daysSpanned,
  fullName,
  getIdentityType,
  getOnboardingRequest,
  requestFields,
  withdrawOnboardingRequest,
  type IdentityType,
  type OnboardingRequest,
} from '@/data/external-onboarding';
import { answerText } from '@/components/product/onboarding-forms/FormFieldInput';
import { infoIcon } from '@/components/product/directory/infoIcons';
import { IdentityTypeChip, ONBOARDING_LIST, OnboardingStatusChip } from '@/components/product/external-onboarding/labels';

type Step = { key: string; icon: React.ReactNode; tone: TimelineTone; title: string; detail?: string; note?: string; at?: string };
const px = { fontSize: 18 } as const;

/** Says so when the sponsor approved other dates than the request asked for. */
function changedDates(r: OnboardingRequest): string {
  const a = r.decision?.askedFor;
  if (!a) return '';
  return ` The dates changed. You asked for ${formatRequestDate(a.startDate)}${a.endDate ? ` to ${formatRequestDate(a.endDate)}` : ' with no end date'}.`;
}

/** Where the request is: submitted, the sponsor's decision, then access starting (or how it closed). */
function progressSteps(r: OnboardingRequest): Step[] {
  const submitted: Step = { key: 'submitted', icon: <SendOutlined sx={px} />, tone: 'info', title: 'Request Submitted', detail: `By ${r.requestedBy.name}`, at: r.submittedAt };
  if (r.status === 'withdrawn')
    return [submitted, { key: 'withdrawn', icon: <UndoOutlined sx={px} />, tone: 'neutral', title: 'Withdrawn', detail: `By ${r.decision?.by ?? r.requestedBy.name}`, note: r.decision?.note, at: r.decision?.at }];
  if (r.status === 'rejected')
    return [submitted, { key: 'rejected', icon: <CancelOutlined sx={px} />, tone: 'danger', title: 'Rejected', detail: `By ${r.decision?.by ?? r.sponsor.name}`, note: r.decision?.note, at: r.decision?.at }];
  const approved = r.status === 'active';
  const started = approved && r.startDate <= new Date().toISOString().slice(0, 10);
  return [
    submitted,
    approved
      ? { key: 'approved', icon: <CheckCircleOutlined sx={px} />, tone: 'success', title: 'Approved', detail: `By ${r.decision?.by ?? r.sponsor.name}.${changedDates(r)}`, note: r.decision?.note, at: r.decision?.at }
      : { key: 'waiting', icon: <HourglassEmptyOutlined sx={px} />, tone: 'warning', title: `Waiting for ${r.sponsor.name}`, detail: 'The sponsor can approve, reject, or change the dates.' },
    {
      key: 'access',
      icon: <LoginOutlined sx={px} />,
      tone: started ? 'success' : 'neutral',
      title: started ? 'Access Started' : 'Access Starts',
      detail: formatRequestDate(r.startDate),
    },
  ];
}

/** The request's timeline, in the same drawer and card style as an access request item's. */
function ProgressDrawer({ request, open, onClose }: { request: OnboardingRequest; open: boolean; onClose: () => void }) {
  const steps = progressSteps(request);
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={480}
      icon={<HistoryOutlined />}
      title="Progress"
      subtitle={`${fullName(request)} · ${request.reference}`}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <ol className="m-0 list-none p-0">
        {steps.map((s, i) => (
          <TimelineItem key={s.key} icon={s.icon} tone={s.tone} first={i === 0} last={i === steps.length - 1}>
            <article className="rounded-xl bg-subtle p-4">
              {s.at ? (
                <time dateTime={s.at} className="mb-2 block text-body-sm-strong tabular-nums text-text-primary">
                  {formatRequestDateTime(s.at)}
                </time>
              ) : null}
              <p className="text-body-sm-strong text-text-primary">{s.title}</p>
              {s.detail ? <p className="mt-1 text-caption leading-5 text-text-secondary">{s.detail}</p> : null}
              {s.note ? <p className="mt-2.5 rounded-lg bg-surface px-3 py-2 text-body-sm text-text-primary">{s.note}</p> : null}
            </article>
          </TimelineItem>
        ))}
      </ol>
    </Drawer>
  );
}

export default function OnboardingRequestPage() {
  const toast = useToast();
  const params = useParams<{ id: string }>();
  const [request, setRequest] = React.useState<OnboardingRequest | null | undefined>(undefined);
  const [type, setType] = React.useState<IdentityType | undefined>();
  const [progressOpen, setProgressOpen] = React.useState(false);
  const [withdrawing, setWithdrawing] = React.useState(false);
  const [reason, setReason] = React.useState('');

  React.useEffect(() => {
    const r = getOnboardingRequest(params.id) ?? null;
    setRequest(r);
    setType(r ? getIdentityType(r.typeId) : undefined);
  }, [params.id]);

  useSetBreadcrumbs([{ label: 'External Onboarding', href: ONBOARDING_LIST }, { label: request ? fullName(request) : 'Details' }]);

  if (request === undefined) return <DetailShellSkeleton />;
  if (request === null) return <DetailNotFound title="Request Not Found" backHref={ONBOARDING_LIST} backLabel="Back to External Onboarding" />;

  const name = fullName(request);
  const typeName = type?.name ?? 'Removed Type';
  // The form as it was when the request was made, so later edits to it change nothing here.
  const asked = requestFields(request, type);
  const fields = asked.filter((f) => request.details[f.id]);
  // Details given under fields the form no longer has still show, under their own ids.
  const orphans = Object.entries(request.details).filter(([k]) => !asked.some((f) => f.id === k));

  return (
    <DetailShell
      avatar={<Avatar name={name} size="md" kind="person" />}
      title={name}
      idText={request.reference}
      chips={
        <>
          <IdentityTypeChip name={typeName} />
          <OnboardingStatusChip status={request.status} />
        </>
      }
      description={[request.email, request.company].filter(Boolean).join(' · ')}
      actions={
        <>
          {request.status === 'pending' && (
            <Button variant="secondary" startIcon={<UndoOutlined />} onClick={() => setWithdrawing(true)}>
              Withdraw Request
            </Button>
          )}
          <Button variant="secondary" startIcon={<HistoryOutlined />} onClick={() => setProgressOpen(true)}>
            View Progress
          </Button>
        </>
      }
      tabs={[{ value: 'overview', label: 'Overview' }]}
      tab="overview"
      onTab={() => undefined}
    >
      <div className="ds-scroll flex h-full min-h-0 flex-col gap-5 overflow-y-auto">
        {request.status === 'rejected' && (
          <InfoBanner
            tone="danger"
            layout="stacked"
            title={`${request.decision?.by ?? request.sponsor.name} Rejected This Request`}
            description={request.decision?.note ?? 'No reason was given.'}
          />
        )}

        <div className="grid items-stretch gap-5 lg:grid-cols-2">
          <Card title="Request" icon={<Description />} padding="none" className="h-full">
            <InfoRowGroup density="comfortable">
              <InfoRow icon={infoIcon.id} label="Request ID" value={request.reference} />
              <InfoRow icon={infoIcon.person} label="Requested By" value={<IdentityCell name={request.requestedBy.name} compact />} />
              <InfoRow icon={infoIcon.submitted} label="Submitted On" value={formatRequestDateTime(request.submittedAt)} />
              <InfoRow icon={infoIcon.subject} label="Justification" valueWrap value={request.justification} />
            </InfoRowGroup>
          </Card>

          <Card title="Access and Sponsor" icon={<Event />} padding="none" className="h-full">
            <InfoRowGroup density="comfortable">
              <InfoRow icon={infoIcon.owner} label="Sponsor" value={<IdentityCell name={request.sponsor.name} email={request.sponsor.email} compact />} />
              <InfoRow icon={infoIcon.started} label="Access Starts" value={formatRequestDate(request.startDate)} />
              <InfoRow
                icon={infoIcon.completed}
                label="Access Ends"
                value={request.endDate ? `${formatRequestDate(request.endDate)} (${daysSpanned(request.startDate, request.endDate)} Days)` : 'No End Date'}
              />
            </InfoRowGroup>
          </Card>
        </div>

        {(fields.length > 0 || orphans.length > 0) && (
          <div className="grid items-stretch gap-5 lg:grid-cols-2">
            <Card title={`${typeName} Details`} icon={<ListAlt />} padding="none" className="h-full">
              <InfoRowGroup density="comfortable">
                {fields.map((f) => (
                  <InfoRow key={f.id} icon={infoIcon.item} label={f.label} value={answerText(f, request.details[f.id])} />
                ))}
                {orphans.map(([k, v]) => (
                  <InfoRow key={k} icon={infoIcon.item} label={k} value={v} />
                ))}
              </InfoRowGroup>
            </Card>
          </div>
        )}
      </div>

      <ProgressDrawer request={request} open={progressOpen} onClose={() => setProgressOpen(false)} />

      <Dialog
        open={withdrawing}
        onClose={() => setWithdrawing(false)}
        tone="danger"
        title="Withdraw this request?"
        confirmLabel="Withdraw Request"
        onConfirm={() => {
          const next = withdrawOnboardingRequest(request.id, reason.trim() || undefined);
          if (next) setRequest(next);
          setWithdrawing(false);
          toast.success('Request withdrawn.');
        }}
      >
        <div className="flex flex-col gap-3">
          <p>
            {request.sponsor.name} will no longer be asked to approve it, and {name} will not get access. You can submit a new request later.
          </p>
          <Input label="Reason" multiline minRows={2} placeholder="Describe why e.g. The project was called off" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Dialog>
    </DetailShell>
  );
}
