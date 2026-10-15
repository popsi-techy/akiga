'use client';

import * as React from 'react';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Button, StatusChip, TableSelectDrawer } from '@ds/components';

const ROLES = [
  { id: 'admin', name: 'Administrator', description: 'Full environment access', risk: 94 },
  { id: 'deploy', name: 'Deployer', description: 'Push to staging and production', risk: 68 },
  { id: 'read', name: 'Read only', description: 'View configuration', risk: 12 },
];

export default function TableSelectDrawerDocs() {
  const [open, setOpen] = React.useState(false);
  const [ids, setIds] = React.useState<string[]>(['read']);
  const [emptyOpen, setEmptyOpen] = React.useState(false);

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Table Select Drawer"
        description="Wide two-pane select: a searchable table on the left, the running selection on the right. One component for many or one — DataTable already models the arity."
      />

      <Section
        title="Add from a catalog"
        description="Risk is a number here. Product callers pass `renderRisk` so the cell can be a RiskScoreChip without the Design System importing product code."
      >
        <Example label="open the drawer">
          <Button
            variant="secondary"
            startIcon={<ShieldOutlined />}
            onClick={() => setOpen(true)}
          >
            Add technical roles{ids.length ? ` (${ids.length})` : ''}
          </Button>
          <TableSelectDrawer
            open={open}
            onClose={() => setOpen(false)}
            title="Add Technical Roles"
            subtitle="Select the roles this access hands over."
            icon={<ShieldOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
            nameHeader="Technical role"
            entity="technical role"
            rows={ROLES}
            selectedIds={ids}
            onApply={setIds}
            renderRisk={(score) => (
              <StatusChip intent={score >= 80 ? 'danger' : score >= 50 ? 'caution' : 'info'} label={String(score)} dot={false} />
            )}
          />
        </Example>
      </Section>

      <Section
        title="Empty catalogue"
        description="When nothing exists to pick, the search, table, selection panel and confirm button all go: one empty state says so, with the one action that fills it. A search that matches nothing still reads “No matches”."
      >
        <Example label="open with no rows">
          <Button variant="secondary" onClick={() => setEmptyOpen(true)}>
            Assign approval policy
          </Button>
          <TableSelectDrawer
            open={emptyOpen}
            onClose={() => setEmptyOpen(false)}
            title="Approval policies"
            subtitle="One policy decides every access request for this application."
            nameHeader="Policy"
            entity="approval policy"
            entityPlural="approval policies"
            selectionMode="single"
            showRisk={false}
            rows={[]}
            emptyIcon={<RuleOutlined />}
            selectedIds={[]}
            onApply={() => {}}
            emptyTitle="No approval policies"
            emptyMessage="Approval policies define who approves access requests and in what order. Create one to assign it here."
            emptyAction={
              <Button size="sm">
                Create approval policy
              </Button>
            }
            confirmLabel="Assign policy"
          />
        </Example>
      </Section>

      <Section title="Use cases">
        <DoDont
          dos={[
            'Picking named records from a catalog (roles, people, connections).',
            '`selectionMode="single"` for one reviewer — radios and a one-slot panel.',
            'Pass `entityPlural` when “+s” is wrong (“policies”).',
          ]}
          donts={[
            'A FilterDrawer. That stages filters; this applies a selection of records.',
            'Embedding this table on a wizard step. That is PickerSlot plus this drawer.',
            'Importing a product risk chip into the Design System. Pass `renderRisk`.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { TableSelectDrawer } from '@ds/components';`}</Code>
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'open / onClose', type: 'boolean / () => void', description: 'Standard overlay control.' },
            { name: 'title / subtitle / icon', type: 'string / ReactNode', description: 'Drawer header.' },
            { name: 'nameHeader', type: 'string', description: 'First column header.' },
            { name: 'descriptionHeader', type: 'string', default: "'Description'", description: 'Second column — sometimes Email.' },
            { name: 'entity / entityPlural', type: 'string', description: 'Singular for counts; plural when “+s” is wrong.' },
            { name: 'rows / selectedIds / onApply', type: 'TableSelectRow[] / string[] / (ids) => void', description: 'Catalog and the committed selection.' },
            { name: 'showRisk', type: 'boolean', default: 'true', description: 'Show the risk column.' },
            { name: 'renderRisk', type: '(score) => ReactNode', description: 'How to paint a score. Defaults to a number.' },
            { name: 'selectionMode', type: "'single' | 'multiple'", default: "'multiple'", description: 'Radios vs checkboxes.' },
            { name: 'confirmLabel', type: 'string', description: 'Footer verb. Defaults to Add or Select.' },
            { name: 'avatarKind', type: "'entity' | 'person'", default: "'entity'", description: 'Shape of the letter avatar leading each row: square for things, round for people.' },
            { name: 'emptyTitle / emptyMessage / emptyAction / emptyIcon', type: 'string / string / ReactNode / ReactNode', description: 'When rows is empty — nothing exists to pick — the body is one EmptyState (outlined icon, default InboxOutlined): no search, table, selection panel or confirm button. The action is the one way to fill the catalogue (e.g. a Create button). A search with no results keeps “No matches”.' },
            { name: 'extraColumns', type: '{ id, header, width?, align? }[]', default: '[]', description: 'Facts that are not a description get their own column after it (e.g. approval-level count). Each cell reads row.data[id].' },
          ]}
        />
      </Section>
    </>
  );
}
