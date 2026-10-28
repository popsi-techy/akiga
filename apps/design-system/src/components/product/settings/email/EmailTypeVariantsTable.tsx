'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import { Avatar, Button, DataTable, Dialog, Input, Menu, Modal, StatusChip, useToast, type Column } from '@ds/components';
import { EmailVersionPreview, emailPreviewModalHeader } from '@/components/product/email-templates';
import {
  createVariant,
  deleteEmailType,
  listVariants,
  setInUseVariant,
  updateEmailType,
  type EmailType,
} from '@/data/email-types';
import { getEmailTemplate } from '@/data/email-templates';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { SettingsDenied, useAdminSettings } from '../SettingsChrome';

const SECTION = getSystemSettingsSection('email-v2')!;
const DEFAULT_ID = 'default';

/** One template as a table row — the shipped Default, or one the tenant wrote. */
type TemplateRow = {
  id: string;
  name: string;
  subject: string;
  inUse: boolean;
  isDefault: boolean;
  updatedAt: string | null;
  variant?: EmailType;
};

/**
 * One email's templates, as a table — Email v2's version of `EmailTypeVariantsPage`.
 *
 * The same data and actions as the card page, read down columns instead: which template is
 * active (a Status chip, and it sorts to the top), whether it is the shipped Default or the
 * tenant's own, and when it last changed. Use is the row's one visible action, for any
 * template not already sending; Preview, Edit and Delete are in the row menu.
 */
export function EmailTypeVariantsTable({ id }: { id: string }) {
  const allowed = useAdminSettings();
  const router = useRouter();
  const toast = useToast();
  const template = getEmailTemplate(id);

  const [variants, setVariants] = React.useState<EmailType[]>([]);
  const [query, setQuery] = React.useState('');
  const [deleteTarget, setDeleteTarget] = React.useState<EmailType | null>(null);
  const [previewId, setPreviewId] = React.useState<string | null>(null);

  const refresh = React.useCallback(() => setVariants(listVariants(id)), [id]);
  React.useEffect(() => refresh(), [refresh]);
  // The editor is shared with Email v1.
  const editorHref = (variantId: string) => `/iga/configurations/email/${id}/${variantId}`;

  useSetBreadcrumbs([
    { label: 'System Settings', href: '/iga/configurations' },
    { label: SECTION.title, href: SECTION.href },
    { label: template?.name ?? 'Email' },
  ]);

  if (!allowed) return <SettingsDenied />;
  if (!template) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="text-h4 text-text-primary">Email Not Found</h1>
        <p className="mt-2 text-body-sm text-text-secondary">
          It is not one of the emails this product sends. Everything else is still in the list.
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={() => router.push(SECTION.href)}>
            Back to Email
          </Button>
        </div>
      </div>
    );
  }

  const defaultInUse = !variants.some((v) => v.inUse);
  const all: TemplateRow[] = [
    { id: DEFAULT_ID, name: 'Default', subject: template.subjectLine, inUse: defaultInUse, isDefault: true, updatedAt: null },
    ...variants.map((v) => ({
      id: v.id,
      name: v.name,
      subject: v.subjectLine,
      inUse: v.inUse,
      isDefault: false,
      updatedAt: v.updatedAt,
      variant: v,
    })),
  ];
  // The active template leads; the rest keep their order.
  const ordered = [...all.filter((r) => r.inUse), ...all.filter((r) => !r.inUse)];
  const q = query.trim().toLowerCase();
  const rows = q ? ordered.filter((r) => r.name.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q)) : ordered;

  // ---- actions ---------------------------------------------------------
  const applyTemplate = (r: TemplateRow) => {
    setInUseVariant(id, r.isDefault ? null : r.id);
    refresh();
    toast.success(r.isDefault ? `“${template.name}” now sends the default.` : `“${template.name}” now sends “${r.name}”.`);
  };
  const create = () => {
    // A new template starts blank — a white canvas, not the Default's copy.
    const v = createVariant(id, `Template ${variants.length + 1}`);
    updateEmailType(v.id, { bodyHtml: '<p></p>' });
    router.push(editorHref(v.id));
  };
  // Editing the Default forks a new template seeded from its wording.
  const edit = (r: TemplateRow) => {
    if (r.variant) router.push(editorHref(r.variant.id));
    else router.push(editorHref(createVariant(id, `Template ${variants.length + 1}`).id));
  };

  const columns: Column<TemplateRow>[] = [
    {
      id: 'name',
      header: 'Template',
      sortable: true,
      width: 300,
      wrap: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} kind="entity" size="s" />
          <div className="min-w-0">
            <div className="truncate text-body-sm-strong text-text-primary">{r.name}</div>
            <div className="truncate text-caption text-text-secondary">{r.subject || 'No subject'}</div>
          </div>
        </div>
      ),
    },
    {
      id: 'scope',
      header: 'Scope',
      sortable: true,
      width: 120,
      value: (r) => (r.isDefault ? 'Global' : 'Custom'),
      render: (r) => (
        <span className="inline-flex items-center gap-1 text-text-secondary">
          {r.isDefault ? (
            <PublicOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" aria-hidden />
          ) : (
            <PersonOutlineOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" aria-hidden />
          )}
          {r.isDefault ? 'Global' : 'Custom'}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 120,
      value: (r) => (r.inUse ? 'Active' : 'Inactive'),
      // Whether it is the one sending — a lifecycle status, so the chip keeps its dot.
      render: (r) =>
        r.inUse ? <StatusChip intent="success" label="Active" /> : <StatusChip intent="neutral" label="Inactive" />,
    },
    {
      id: 'updated',
      header: 'Last Updated',
      sortable: true,
      width: 190,
      value: (r) => r.updatedAt ?? '',
      render: (r) => <span className="text-text-secondary">{r.updatedAt ? formatDateTime(r.updatedAt) : '—'}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 132,
      render: (r) => (
        <div className="flex items-center justify-end gap-2">
          {!r.inUse && (
            <button
              type="button"
              onClick={() => applyTemplate(r)}
              aria-label={`Use ${r.name} for ${template.name}`}
              className="rounded-sm text-body-sm-strong text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              Use
            </button>
          )}
          <Menu
            ariaLabel={`Actions for ${r.name}`}
            items={[
              { label: 'Preview', onClick: () => setPreviewId(r.id) },
              { label: 'Edit', onClick: () => edit(r) },
              ...(r.variant ? [{ label: 'Delete', danger: true, onClick: () => setDeleteTarget(r.variant!) }] : []),
            ]}
          />
        </div>
      ),
    },
  ];

  const preview = previewId === null ? null : all.find((r) => r.id === previewId) ?? null;

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name e.g. Concise"
            aria-label="Search Templates"
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <Button size="sm" startIcon={<AddOutlined />} onClick={create} className="ml-auto">
          New Template
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <DataTable<TemplateRow>
          layout="fixed"
          fillHeight
          columns={columns}
          rows={rows}
          onRowClick={(r) => setPreviewId(r.id)}
          emptyTitle="No Templates Match"
          emptyMessage="Try a different search term."
        />
      </div>

      {/* Preview — the template rendered at the real width. */}
      <Modal
        open={preview !== null}
        onClose={() => setPreviewId(null)}
        {...(preview
          ? emailPreviewModalHeader({
              versionName: preview.name,
              emailName: template.name,
              inUse: preview.inUse,
              scope: preview.isDefault ? 'global' : 'custom',
            })
          : { title: 'Preview' })}
        width={640}
        footer={
          preview &&
          !preview.inUse && (
            <Button
              variant="secondary"
              onClick={() => {
                applyTemplate(preview);
                setPreviewId(null);
              }}
            >
              {preview.isDefault ? 'Use Default' : 'Use This Template'}
            </Button>
          )
        }
      >
        {preview && (
          <EmailVersionPreview
            template={template}
            bodyHtml={preview.isDefault || !preview.variant ? null : preview.variant.bodyHtml}
            subject={preview.subject}
            ariaLabel={`${preview.name} preview`}
          />
        )}
      </Modal>

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        tone="danger"
        title={`Delete “${deleteTarget?.name ?? ''}”?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleteTarget) return;
          const name = deleteTarget.name;
          const wasInUse = deleteTarget.inUse;
          deleteEmailType(deleteTarget.id);
          setDeleteTarget(null);
          refresh();
          toast.success(wasInUse ? `“${name}” deleted — this email is back to the default.` : `“${name}” deleted.`);
        }}
      >
        <p className="text-body-sm text-text-secondary">
          The wording is removed for good. {deleteTarget?.inUse ? 'This email will send the default again.' : ''}
        </p>
      </Dialog>
    </div>
  );
}
