'use client';

import * as React from 'react';
import Description from '@mui/icons-material/Description';
import {
  Button,
  DataTable,
  AttachmentTextArea,
  FILE_ATTACHMENT_MAX_BYTES,
  InfoBanner,
  Select,
  formatFileSize,
  StatusChip,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import type { AccessRequest, AccessRequestAttachment, AccessRequestItem } from '@/data/access-request-types';
import { DRAFT_ATTACHMENT_RETENTION_DAYS, requestItems, updateAccessRequest } from '@/data/access-requests';
import { requestTypeCopy } from './requestTypeCopy';
const MAX_ATTACHMENTS = 10;

const JUSTIFICATION_TEMPLATES = [
  {
    value: 'project',
    label: 'Project Work',
    text: 'I need this access to complete assigned project work.',
  },
  {
    value: 'role-change',
    label: 'Role or Team Change',
    text: 'My role or team has changed and I now need this access to perform my duties.',
  },
  {
    value: 'coverage',
    label: 'Covering an Absence',
    text: 'I am covering for a colleague who is away and need this access until they return.',
  },
];

export function PreviewStep({ request }: { request: AccessRequest }) {
  const items = requestItems(request);
  const copy = requestTypeCopy(request.type);

  const columns: Column<AccessRequestItem & { id: string }>[] = [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      wrap: true,
      value: (r) => r.entitlementName,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar kind={copy.avatarKind} name={r.entitlementName} />
          <div className="min-w-0">
            <div className="truncate text-body-sm-strong text-text-primary">{r.entitlementName}</div>
            {request.type === 'entitlement' && r.applicationName && (
              <div className="truncate text-caption text-text-secondary">{r.applicationName}</div>
            )}
            {request.type !== 'entitlement' && r.description && (
              <div className="truncate text-caption text-text-secondary">{r.description}</div>
            )}
          </div>
        </div>
      ),
    },
    {
      id: 'risk',
      header: 'Risk',
      sortable: true,
      value: (r) => r.risk ?? 0,
      render: (r) => (r.risk != null ? <RiskScoreChip score={r.risk} /> : <span className="text-text-secondary">—</span>),
    },
    {
      id: 'duration',
      header: 'Access Period',
      render: (r) => (
        <StatusChip dot={false} intent="neutral" label={r.accessDurationKind === 'permanent' ? 'Permanent' : 'Temporary'} />
      ),
    },
  ];

  return (
    <div className="min-h-0 min-w-0">
      <div className="mb-5">
        <h2 className="text-h3 text-text-primary">Preview & Submit</h2>
      </div>
      <DataTable<AccessRequestItem & { id: string }>
        layout="auto"
        columns={columns}
        rows={items.map((r) => ({ ...r, id: r.entitlementId }))}
        emptyTitle={copy.emptyTitle}
        emptyMessage={copy.submitEmpty}
      />
    </div>
  );
}

/**
 * Justification rail for the preview step. Docked to the right of the wizard —
 * under the header rule, down to the viewport bottom — so the form is a
 * page column, not a short card beside the table.
 */
export function PreviewJustificationDock({
  request,
  onChange,
  onSubmit,
  submitting,
  readOnly,
}: {
  request: AccessRequest;
  onChange: (next: AccessRequest) => void;
  onSubmit?: () => void;
  submitting?: boolean;
  readOnly?: boolean;
}) {
  const toast = useToast();
  const columnRef = React.useRef<HTMLDivElement>(null);
  const blockRef = React.useRef<HTMLDivElement>(null);
  const items = requestItems(request);
  const justificationOk = request.businessJustification.replace(/<[^>]*>/g, '').trim().length >= 10;
  const attachments = request.attachments ?? [];
  /*
    Why Submit is unavailable, in the order the reader would fix it — there is nothing to
    justify until something is being asked for.

    Naming the reason is not decoration here. `Button` maps `disabled` to `aria-disabled`
    rather than the native attribute *specifically* so a gated control stays focusable and
    the explanation stays reachable; a call site that gates without explaining takes the
    whole cost of that choice — a focusable button that does nothing — and none of the
    benefit, leaving a keyboard reader on "Submit Request, unavailable" with no way to
    learn what is missing.
  */
  const copy = requestTypeCopy(request.type);
  const blockedReason =
    items.length === 0
      ? copy.submitEmpty
      : !justificationOk
        ? 'Add a justification of at least 10 characters.'
        : null;

  return (
    <aside
      className="flex h-full min-h-0 w-80 shrink-0 flex-col border-l border-border bg-subtle"
      aria-label="Justification"
    >
      <header className="flex shrink-0 items-center gap-2 px-4 py-4">
        <Description sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
        <h2 className="text-h5 text-text-primary">Justification</h2>
      </header>
      <div ref={columnRef} className="ds-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4">
        <div ref={blockRef} className="flex shrink-0 flex-col gap-2">
          <span className="text-body-sm-strong text-text-primary">
            Justification
            <span aria-hidden className="text-danger">
              {' '}
              *
            </span>
          </span>
          <Select
            ariaLabel="Suggested justification"
            placeholder="Select justification"
            value={request.justificationReason ?? ''}
            onChange={(v) => {
              const template = JUSTIFICATION_TEMPLATES.find((t) => t.value === v);
              const next = updateAccessRequest(request.id, {
                justificationReason: v,
                ...(template ? { businessJustification: template.text } : {}),
              });
              if (next) onChange(next);
            }}
            options={JUSTIFICATION_TEMPLATES.map(({ value, label }) => ({ value, label }))}
            disabled={readOnly}
          />
          <AttachmentTextArea
            ariaLabel="Justification"
            placeholder="Describe why you need access e.g. Month-end close in SAP S/4HANA"
            value={request.businessJustification.replace(/<[^>]*>/g, '')}
            onChange={(text) => {
              const next = updateAccessRequest(request.id, { businessJustification: text });
              if (next) onChange(next);
            }}
            rows={8}
            required
            readOnly={readOnly}
            files={attachments}
            /*
              Ten is the cap. Past that the evidence stops being a few files and becomes a
              folder, and an approver who has to open twelve files to answer one question
              will open none of them. The paperclip turns off at the limit and says so.
            */
            maxFiles={MAX_ATTACHMENTS}
            onFilesChange={(next) => {
              const saved = updateAccessRequest(request.id, { attachments: next as AccessRequestAttachment[] });
              if (!saved) {
                toast.error('Could not save those files. Try a smaller file.');
                return false;
              }
              onChange(saved);
            }}
            // Without this the rejects are dropped in silence, and a reader who picked
            // twelve files sees ten appear with no account of the other two.
            onReject={(rejects) => toast.error(rejects[0]?.message ?? 'Some files were not attached.')}
          />
          {!readOnly && <AttachmentNote columnRef={columnRef} blockRef={blockRef} />}
        </div>
      </div>
      {onSubmit && !readOnly && (
        <div className="shrink-0 px-4 py-3">
          {/* `describeChild`, so the reason lands on `aria-describedby` and explains the
              button rather than renaming it — and the tooltip opens on focus, so a reader
              who tabs here hears why. Same pattern the wizard chrome uses for its own
              gated CTA. The gated button keeps `pointer-events: auto`, so no wrapper span
              is needed for the hover to register. */}
          {blockedReason ? (
            <Tooltip title={blockedReason} describeChild>
              <Button variant="primary" fullWidth loading={submitting} disabled onClick={onSubmit}>
                Submit Request
              </Button>
            </Tooltip>
          ) : (
            <Button variant="primary" fullWidth loading={submitting} onClick={onSubmit}>
              Submit Request
            </Button>
          )}
        </div>
      )}
    </aside>
  );
}

/**
 * What the justification takes and how long a draft keeps its files: two points when the
 * dock has room for them, a two-line note with Learn More when it does not. The full note's
 * height is measured once and compared with the room left under the field, so collapsing
 * cannot make room and flip it back.
 */
function AttachmentNote({
  columnRef,
  blockRef,
}: {
  columnRef: React.RefObject<HTMLDivElement>;
  blockRef: React.RefObject<HTMLDivElement>;
}) {
  const noteRef = React.useRef<HTMLDivElement>(null);
  const fullHeight = React.useRef(0);
  const [tight, setTight] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const full = !tight || open;

  React.useLayoutEffect(() => {
    const column = columnRef.current;
    const block = blockRef.current;
    const note = noteRef.current;
    if (!column || !block || !note) return;
    const measure = () => {
      if (full) fullHeight.current = note.offsetHeight;
      const room = column.clientHeight - (block.offsetHeight - note.offsetHeight);
      setTight(room < fullHeight.current);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(column);
    observer.observe(block);
    return () => observer.disconnect();
  }, [columnRef, blockRef, full]);

  const removal = `Files are removed after ${DRAFT_ATTACHMENT_RETENTION_DAYS} days if the request is not submitted.`;

  return (
    <div ref={noteRef}>
      {full ? (
        <InfoBanner
          layout="stacked"
          title="Attachments"
          details={
            <ul className="m-0 list-disc space-y-1 pl-4">
              <li>{`Up to ${MAX_ATTACHMENTS} PDF, Word or image files, ${formatFileSize(FILE_ATTACHMENT_MAX_BYTES)} each.`}</li>
              <li>{removal}</li>
            </ul>
          }
          {...(tight ? { actionLabel: 'Show Less', onAction: () => setOpen(false) } : {})}
        />
      ) : (
        <InfoBanner title="Attachments" description={removal} actionLabel="Learn More" onAction={() => setOpen(true)} linkInline />
      )}
    </div>
  );
}
