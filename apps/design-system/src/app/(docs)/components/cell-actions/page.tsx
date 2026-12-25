'use client';

import * as React from 'react';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { CellActions, IdentityCell, NoteCell } from '@ds/components';

export default function CellActionsDocs() {
  const [note, setNote] = React.useState('');
  const [last, setLast] = React.useState('Nothing yet');
  const rows = [
    { id: 'a', account: 'marcus.lee', owner: 'Marcus Lee' },
    { id: 'b', account: 'priya-s', owner: 'Priya Sharma' },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Cell Actions"
        description="Actions on a value inside a table column, shown on row hover or keyboard focus. Down a column of names, always-visible icons out-shout the names (ADR-0033)."
      />

      <Section title="On hover" description="Hover a row. The icon keeps its space at rest, so the value never shifts; on touch screens it is always shown.">
        <Example label="in a table">
          <table className="w-full overflow-hidden rounded-lg border border-border bg-surface text-body-sm">
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0 hover:bg-surface-hover">
                  <td className="px-4 py-2.5 text-text-primary">{r.account}</td>
                  <td className="w-64 px-4 py-2.5">
                    <CellActions
                      actions={[
                        {
                          label: 'Unlink User Identity',
                          ariaLabel: `Unlink ${r.account} from ${r.owner}`,
                          icon: <LinkOffOutlined sx={{ fontSize: 16 }} />,
                          tone: 'danger',
                          onClick: () => setLast(`Unlink ${r.account}`),
                        },
                      ]}
                    >
                      <IdentityCell name={r.owner} />
                    </CellActions>
                  </td>
                  <td className="w-64 px-4 py-2.5">
                    <CellActions
                      actions={[{ label: 'Change Manager', icon: <EditOutlined sx={{ fontSize: 16 }} />, onClick: () => setLast(`Change manager of ${r.owner}`) }]}
                    >
                      <span className="text-text-primary">Henry Taylor</span>
                    </CellActions>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-body-sm text-text-secondary">{last}</p>
        </Example>
      </Section>

      <Section
        title="Note Cell"
        description="NoteCell is a short written note in a table cell. Empty, it is a link; filled, it is the note, with a pencil on hover. It is written in a panel, so the table never moves."
      >
        <Example label="A justification for one row">
          <div className="w-72">
            <NoteCell value={note} onChange={setNote} label="Justification" ariaLabel="Justification for Alice Brown" />
          </div>
        </Example>
      </Section>

      <Section title="Use cases">
        <DoDont
          dos={[
            'A value you change in place: User Identity, Manager, Sponsor.',
            'The direct action over an edit detour: Unlink, then the empty cell offers Link.',
            'Name the row in `ariaLabel`, and confirm a danger action before it acts.',
          ]}
          donts={[
            'Always-visible icons down a value column.',
            'The empty state: “+ Assign Manager” and “Link” stay visible links.',
            'Actions on the whole row. Those belong in the Actions column (RowActions, Menu).',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { CellActions } from '@ds/components';`}</Code>
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'children', type: 'ReactNode', description: 'The value: an IdentityCell, a name, an avatar and a name.' },
            { name: 'actions', type: 'CellAction[]', description: 'One or two of { label, ariaLabel?, icon, onClick, tone? }. `label` is the tooltip.' },
            { name: "actions[].tone", type: "'neutral' | 'danger'", default: "'neutral'", description: 'Danger is neutral at rest and red on its own hover.' },
          ]}
        />
      </Section>
    </>
  );
}
