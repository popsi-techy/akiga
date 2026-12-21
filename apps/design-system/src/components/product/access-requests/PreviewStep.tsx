'use client';

import * as React from 'react';
import EditOutlined from '@mui/icons-material/EditOutlined';
import {
  Button,
  DataTable,
  Input,
  AttachmentTextArea,
  FILE_ATTACHMENT_MAX_BYTES,
  InfoBanner,
  Select,
  StatusChip,
  formatFileSize,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import type { AccessRequest, AccessRequestAttachment, AccessRequestItem } from '@/data/access-request-types';
import { DRAFT_ATTACHMENT_RETENTION_DAYS, requestItems, updateAccessRequest } from '@/data/access-requests';
import { formatDate } from '@/lib/datetime';
import { currentAccessOf, requestSodConflicts } from '@/data/request-sod';
import { DurationLabel, RequestKindChip } from './requestItemParts';
import { RequestSodViolations } from './RequestSodViolations';
import { requestTypeCopy } from './requestTypeCopy';
import { EntitlementNameWithInfo } from '@/components/product/sod/AccessDetails';
import { ApplicationCell } from '@/components/product/directory/appResources';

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

export function PreviewStep({ request, onEdit }: { request: AccessRequest; /** Back to the step that chose the items. */ onEdit?: () => void }) {
  const items = requestItems(request);
  const copy = requestTypeCopy(request.type);
  const conflicts = requestSodConflicts(request, currentAccessOf(request.requestedForId));
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  const shown = q
    ? items.filter((i) => `${i.entitlementName} ${i.applicationName ?? ''}`.toLowerCase().includes(q))
    : items;

  const inConflict = new Set(conflicts.flatMap((c) => c.access.map((a) => a.itemId)));
  const isEnt = request.type === 'entitlement';

  // The same table as the step that chose the items, read-only: an entitlement request shows the
  // entitlement with its info tip, its application, New Access or Extension, and the duration.
  const columns: Column<AccessRequestItem & { id: string }>[] = [
    {
      id: 'name',
      header: isEnt ? 'Entitlement' : 'Name',
      sortable: true,
      wrap: true,
      value: (r) => r.entitlementName,
      render: (r) =>
        isEnt ? (
          <div className="flex min-w-0 items-center gap-2.5">
            <EntityAvatar kind="entitlement" name={r.entitlementName} />
            <EntitlementNameWithInfo
              id={r.entitlementId}
              name={r.entitlementName}
              appId={r.applicationId}
              appName={r.applicationName ?? ''}
              description={r.description}
              risk={r.risk}
            >
              {inConflict.has(r.entitlementId) && <StatusChip intent="danger" dot={false} label="SoD Policy Violation" />}
            </EntitlementNameWithInfo>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-2.5">
            <EntityAvatar kind={copy.avatarKind} name={r.entitlementName} />
            <div className="min-w-0">
              <div className="truncate text-body-sm-strong text-text-primary">{r.entitlementName}</div>
              {r.description && <div className="truncate text-caption text-text-secondary">{r.description}</div>}
            </div>
          </div>
        ),
    },
    ...(isEnt
      ? [
          {
            id: 'application',
            header: 'Application',
            sortable: true,
            value: (r: AccessRequestItem) => r.applicationName ?? '',
            render: (r: AccessRequestItem) => (r.applicationId ? <ApplicationCell id={r.applicationId} name={r.applicationName ?? ''} /> : null),
          } satisfies Column<AccessRequestItem & { id: string }>,
        ]
      : [
          {
            id: 'risk',
            header: 'Risk',
            sortable: true,
            value: (r: AccessRequestItem) => r.risk ?? 0,
            render: (r: AccessRequestItem) => (r.risk != null ? <RiskScoreChip score={r.risk} /> : <span className="text-text-secondary">—</span>),
          } satisfies Column<AccessRequestItem & { id: string }>,
        ]),
    {
      id: 'request',
      header: 'Request',
      sortable: true,
      value: (r) => (r.extendsFrom ? 'Extension' : 'New Access'),
      render: (r) => (
        <div className="flex flex-col items-start gap-0.5">
          <RequestKindChip item={r} />
          {r.extendsFrom ? <div className="whitespace-nowrap text-caption text-text-secondary">{`Now ends ${formatDate(r.extendsFrom)}`}</div> : null}
        </div>
      ),
    },
    {
      id: 'duration',
      header: 'Access Duration',
      render: (r) => <DurationLabel item={r} />,
    },
  ];

  return (
    <div className="min-h-0 min-w-0">
      {conflicts.length > 0 && (
        <div className="mb-4">
          <RequestSodViolations conflicts={conflicts} />
        </div>
      )}
      {/* A page section heading (ADR-0053) with its count (ADR-0069). */}
      <h2 className="mb-3 text-h5 text-text-primary">
        Requested {copy.pluralTitle} ({items.length})
      </h2>
      {/* Search and Edit sit with the table they act on, as on the step that chose the items. */}
      <div className="mb-3 flex items-center gap-2">
        <div className="w-full max-w-xs">
          <Input placeholder="Search by name e.g. Sales User" value={query} onChange={(e) => setQuery(e.target.value)} size="sm" />
        </div>
        {onEdit && (
          <Button variant="secondary" size="sm" className="ml-auto" startIcon={<EditOutlined />} onClick={onEdit}>
            Edit {copy.pluralTitle}
          </Button>
        )}
      </div>
      <DataTable<AccessRequestItem & { id: string }>
        layout="auto"
        columns={columns}
        rows={shown.map((r) => ({ ...r, id: r.entitlementId }))}
        emptyTitle={q ? 'No Matches' : copy.emptyTitle}
        emptyMessage={q ? 'Try a different name.' : copy.submitEmpty}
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
  submitBlocked,
  readOnly,
}: {
  request: AccessRequest;
  onChange: (next: AccessRequest) => void;
  onSubmit?: () => void;
  submitting?: boolean;
  /** Why Submit is unavailable, if it is — shown on the gated button. */
  submitBlocked?: string;
  readOnly?: boolean;
}) {
  const toast = useToast();
  const columnRef = React.useRef<HTMLDivElement>(null);
  const blockRef = React.useRef<HTMLDivElement>(null);
  const attachments = request.attachments ?? [];

  return (
    <aside
      className="flex h-full min-h-0 w-80 shrink-0 flex-col border-l border-border bg-subtle"
      aria-label="Justification"
    >
      {/* No panel header: the field's own label names it. */}
      <div ref={columnRef} className="ds-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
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
      {/* Submit sits under the justification it depends on, at the foot of the rail. */}
      {onSubmit && !readOnly && (
        <div className="shrink-0 px-4 py-3">
          {submitBlocked ? (
            <Tooltip title={submitBlocked} describeChild>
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
