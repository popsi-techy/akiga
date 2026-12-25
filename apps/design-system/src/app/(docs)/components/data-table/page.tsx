'use client';

import * as React from 'react';
import IconButton from '@mui/material/IconButton';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { PageHeader, Section, Example, PropsTable, DoDont, Code, Card } from '@/components/docs/primitives';
import { DataTable, StatusChip, Button, TableColumnsDrawer, TableColumnsMenu, Avatar, type Column, type StatusIntent } from '@ds/components';

type EmergencyAccess = {
  id: string;
  name: string;
  initial: string;
  status: { intent: StatusIntent; label: string };
  risk: { intent: StatusIntent; label: string } | null;
  activeUsers: number | null;
};

const DATA: EmergencyAccess[] = [
  { id: '1', name: 'Bitbucket Production Env', initial: 'B', status: { intent: 'warning', label: 'Draft' }, risk: null, activeUsers: null },
  { id: '2', name: 'GitHub Staging Env', initial: 'G', status: { intent: 'success', label: 'Active' }, risk: { intent: 'danger', label: 'Critical (94)' }, activeUsers: 48 },
  { id: '3', name: 'Docker Localhost Setup', initial: 'D', status: { intent: 'warning', label: 'Draft' }, risk: null, activeUsers: null },
  { id: '4', name: 'Azure Dev Environment', initial: 'A', status: { intent: 'success', label: 'Active' }, risk: { intent: 'danger', label: 'Critical (94)' }, activeUsers: 60 },
  { id: '5', name: 'GitLab Testing Env', initial: 'G', status: { intent: 'success', label: 'Active' }, risk: { intent: 'danger', label: 'Critical (94)' }, activeUsers: 36 },
  { id: '6', name: 'AWS QA Environment', initial: 'A', status: { intent: 'success', label: 'Active' }, risk: { intent: 'caution', label: 'High (68)' }, activeUsers: 24 },
  { id: '7', name: 'Salesforce Prod', initial: 'S', status: { intent: 'success', label: 'Active' }, risk: { intent: 'info', label: 'Low (12)' }, activeUsers: 12 },
  { id: '8', name: 'Figma Workspace', initial: 'F', status: { intent: 'neutral', label: 'Inactive' }, risk: null, activeUsers: null },
];

function AvatarCell({ initial, name }: { initial: string; name: string }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} initials={initial} size="sm" />
      <span className="text-body-sm-strong text-text-primary">{name}</span>
    </div>
  );
}

const columns: Column<EmergencyAccess>[] = [
  {
    id: 'name',
    header: 'Emergency Access',
    sortable: true,
    value: (r) => r.name,
    render: (r) => <AvatarCell initial={r.initial} name={r.name} />,
  },
  {
    id: 'status',
    header: 'Status',
    sortable: true,
    value: (r) => r.status.label,
    render: (r) => <StatusChip intent={r.status.intent} label={r.status.label} />,
  },
  {
    id: 'risk',
    header: 'Risk Score',
    render: (r) =>
      r.risk ? (
        <StatusChip intent={r.risk.intent} dot={false} label={r.risk.label} />
      ) : (
        <span className="text-text-disabled">N/A</span>
      ),
  },
  {
    id: 'activeUsers',
    header: 'Active Users',
    align: 'left',
    sortable: true,
    value: (r) => r.activeUsers ?? -1,
    render: (r) => (r.activeUsers == null ? <span className="text-text-disabled">N/A</span> : r.activeUsers),
  },
  {
    id: 'actions',
    header: 'Actions',
    align: 'right',
    width: 80,
    render: () => (
      <IconButton size="small" aria-label="Row actions" onClick={(e) => e.stopPropagation()}>
        <MoreVertIcon sx={{ fontSize: 18, color: 'var(--ds-color-icon-default)' }} />
      </IconButton>
    ),
  },
];

const COLUMN_OPTIONS = [
  { id: 'name', label: 'Name', locked: true },
  { id: 'email', label: 'Email' },
  { id: 'department', label: 'Department' },
  { id: 'location', label: 'Location' },
];

export default function DataTableDocs() {
  const [mode, setMode] = React.useState<'data' | 'loading' | 'empty'>('data');
  const [visible, setVisible] = React.useState(['name', 'email']);
  const [columnsOpen, setColumnsOpen] = React.useState(false);
  const [selectedCount, setSelectedCount] = React.useState(0);

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Data Table"
        description="The product's workhorse list — sortable columns, row selection with bulk actions, pagination, and built-in loading and empty states. Cell rendering is delegated, so status chips, risk badges, avatars, and row actions compose in cleanly."
      />

      <Section
        title="Interactive example"
        description="A real Emergency Access list. Sort columns, select rows, and toggle states."
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Button size="sm" variant={mode === 'data' ? 'primary' : 'secondary'} onClick={() => setMode('data')}>
            With data
          </Button>
          <Button size="sm" variant={mode === 'loading' ? 'primary' : 'secondary'} onClick={() => setMode('loading')}>
            Loading
          </Button>
          <Button size="sm" variant={mode === 'empty' ? 'primary' : 'secondary'} onClick={() => setMode('empty')}>
            Empty
          </Button>
        </div>

        <DataTable<EmergencyAccess>
          columns={columns}
          rows={mode === 'empty' ? [] : DATA}
          loading={mode === 'loading'}
          selectable
          onSelectionChange={(ids) => setSelectedCount(ids.length)}
          selectionToolbar={
            <>
              <Button variant="tertiary" size="sm">
                Revoke access
              </Button>
              <Button variant="tertiary" size="sm">
                Extend
              </Button>
            </>
          }
          emptyTitle="No emergency access yet"
          emptyMessage="Create emergency access to grant time-bound, break-glass access to critical systems."
        />
      </Section>

      <Section
        title="Nested Rows"
        description="getChildRows nests rows under a row, in the same columns, indented on a subtle fill, behind a chevron. A caption names them; a footer reaches the rest of a long set. The table never pages nested rows, so cut a long set short and put the rest behind the footer."
      >
        <DataTable
          layout="fixed"
          columns={columns}
          rows={DATA.slice(0, 3)}
          paginated={false}
          defaultExpandedIds={['2']}
          expandLabel={(r, open) => `${open ? 'Hide' : 'Show'} environments under ${r.name}`}
          getChildRows={(r) =>
            r.id === '2'
              ? {
                  caption: <span className="text-caption text-text-secondary">Under GitHub Staging Env (2)</span>,
                  rows: DATA.slice(5, 7).map((c) => ({ ...c, id: `2-${c.id}` })),
                }
              : null
          }
        />
      </Section>

      <Section title="States" description="Every list must ship the full matrix. This component handles them for you.">
        <div className="grid gap-3 sm:grid-cols-3 text-body-sm">
          {[
            ['Loading', 'Skeleton rows matching the column layout.'],
            ['Empty', 'A designed empty state with title, guidance, and an optional centered action.'],
            ['Populated', 'Sort, select, paginate, custom cells.'],
          ].map(([t, d]) => (
            <Card key={t} className="p-4">
              <div className="text-body-sm-strong text-text-primary">{t}</div>
              <p className="mt-1 text-text-secondary">{d}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        title="Choosing columns"
        description="TableColumnsMenu goes in the actions column's header. TableColumnsDrawer is the same choice for a list with many columns. Nothing changes until Apply."
      >
        <Example label="Menu · drawer">
          <div className="flex items-center gap-4">
            <TableColumnsMenu options={COLUMN_OPTIONS} visibleIds={visible} onChange={setVisible} defaultIds={['name', 'email']} />
            <Button variant="secondary" onClick={() => setColumnsOpen(true)}>
              Customize Columns
            </Button>
          </div>
          <TableColumnsDrawer
            open={columnsOpen}
            onClose={() => setColumnsOpen(false)}
            options={COLUMN_OPTIONS}
            visibleIds={visible}
            onApply={(ids) => {
              setVisible(ids);
              setColumnsOpen(false);
            }}
          />
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'layout', type: "'auto' | 'fixed'", default: "'auto'", description: 'Column sizing. Prefer `fixed`: it stops the overflow auto layout causes, truncates cells to one line with the full text on hover, and keeps every row the same height. `auto` is the default only for compatibility with tables that have not declared widths.' },
            { name: 'columns', type: 'Column<Row>[]', description: 'Column defs: id, header, sortable, align, width, render, value.' },
            { name: 'rows', type: 'Row[]', description: 'Data (each row needs a unique id).' },
            { name: 'selectable', type: 'boolean', default: 'false', description: 'Row checkboxes + select-all.' },
            { name: 'loading', type: 'boolean', default: 'false', description: 'Renders skeleton rows.' },
            { name: 'emptyTitle / emptyMessage', type: 'string', description: 'Empty-state copy.' },
            { name: 'emptyAction', type: 'ReactNode', description: 'Centered under the empty copy — the one action that fills the table. Hide the matching toolbar button while the table is empty so it is not in two places.' },
            { name: 'defaultRowsPerPage', type: 'number', default: '10', description: 'Initial page size.' },
            { name: 'paginated', type: 'boolean', default: 'true', description: 'Whether the table pages at all. Turn it off for a list that is short by construction — one drawer tab, the three rows behind a summary — where a page-size selector that can change nothing and a range reading “1–2 of 2” is more chrome than the table it serves. Leave it on for anything that could grow.' },
            { name: 'framed', type: 'boolean', default: 'true', description: 'Draw the table’s own rounded border. Turn it off when the table is the body of a card that already has a frame and a header above it, so the two do not stack into a double border.' },
            { name: 'stickyFirstColumn', type: 'boolean', default: 'true', description: 'Pin the first column (and the selection column before it) while the table scrolls sideways.' },
            { name: 'stickyLastColumn', type: 'boolean', default: 'true for an Actions column', description: 'Pin the last column on the right. On by default when the last column is Actions, so row actions never scroll out of reach; pass false to opt out. Turn off first-column pinning if both would crowd a narrow table.' },
            { name: 'onRowClick', type: '(row) => void', description: 'Row click (e.g. open detail).' },
            { name: 'selectionToolbar', type: 'ReactNode', description: 'Bulk actions for the selection. While rows are selected the table docks its finalized strip above the header (count, Select all N / Clear all, clear ✕) and renders these actions in it — usually tertiary Buttons. Never hand-roll a bar around the table.' },
            { name: 'rowSelectDisabledReason', type: '(row) => string | undefined', description: 'Why a row cannot be selected. The row stays listed with its checkbox off and the reason on hover, and every select-all skips it.' },
            { name: 'getChildRows', type: '(row) => { rows; caption?; footer? } | null', description: 'Rows nested under a row, shown when it is expanded: same columns, indented, subtle fill. Return null for a row with nothing nested (no chevron). A chevron column leads the table whenever this is set. Sorting and paging act on top-level rows only.' },
            { name: 'expandedIds / defaultExpandedIds / onExpandedChange', type: 'string[] / (ids) => void', description: 'Which rows are open: controlled, or held by the table from a default.' },
            { name: 'expandLabel', type: '(row, expanded) => string', description: 'The chevron’s accessible name, naming the row, e.g. “Show entitlements inherited through Super Admin”.' },
            { name: 'highlightSelectedRows', type: 'boolean', default: 'true', description: 'Fills selected rows with `surface.selected` (orange[50] #FFF4EE). Set false when the checkbox and the selection strip are the only selection marks.' },
          ]}
        />
      </Section>

      <Section title="Column definition">
        <div className="rounded-lg border border-border bg-sunken p-4 font-mono text-caption leading-6 text-text-primary">
          <div>{`const columns: Column<EmergencyAccess>[] = [`}</div>
          <div>{`  { id: 'status', header: 'Status', sortable: true,`}</div>
          <div>{`    value: r => r.status.label,`}</div>
          <div>{`    render: r => <StatusChip intent={r.status.intent} label={r.status.label} /> },`}</div>
          <div>{`  // …`}</div>
          <div>{`];`}</div>
        </div>
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Prefer layout="fixed" for a new list, and declare a width on every column. Auto layout lets one long value widen the table past its container and makes truncation impossible.',
            'Give the identity column the largest share. Under fixed layout a column that does not ask for a width gets the same as the status column beside it.',
            'Use IdentityCell for a person or an account — s (28px) avatar, email under the name. Set Column.wrap on that column. Do not add a dedicated Email column.',
            'Use Column.wrap for a two-line cell or anything that paints outside its box — a chip’s border — which the default clipping would shave.',
            'Provide value() for custom-rendered sortable columns.',
            'Pass selectionToolbar with the bulk actions; the table docks its own selection strip (count, Select all N, clear) above the header. Never hand-roll a bar around a border-stripped table.',
            'Keep column sets stable across the product.',
            'Always pass meaningful empty-state copy.',
          ]}
          donts={[
            'Don’t add nowrap to a cell under auto layout hoping for an ellipsis. The minimum width becomes the whole string and the overflow gets worse, not better.',
            'Don’t let a cell restate its own header. “Department = Engineering” under a column headed Scope spends half the column on the word the header already said — and that half is what survives truncation.',
            'Don’t build one-off tables — extend this via columns.',
            'Don’t render 10k rows unpaginated.',
            'Don’t put primary actions inside every row — use the ⋮ menu.',
            'Don’t hide column headers to make room for bulk actions. Selection is an action mode — the map of the data has to stay.',
            'Don’t hand-roll a “N selected” bar around the table. The selection strip ships with DataTable via selectionToolbar — hand-rolling one is how two of them drift apart.',
            'Don’t hardcode colors in cells — compose DS components.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          Built on <Code>@mui/material/Table</Code> primitives. This is the single table pattern for
          the product — approvals, certifications, identities, and applications all use it.
        </p>
      </Section>
    </>
  );
}
