'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Avatar, Button, DataTable, Drawer, InfoBanner, PathTrail, SegmentedControl, type Column } from '@ds/components';
import type { AssignmentFact, AssignmentMethod, AssignmentMethodKind } from '@/data/assignment-method';

/** What a tab is called: the records listed under it. */
const TAB_LABEL: Record<AssignmentMethodKind, string> = {
  direct: 'Direct Assignment',
  'access-request': 'Access Requests',
  birthright: 'Birthright Policies',
  'csv-import': 'CSV Imports',
  'technical-role': 'Technical Roles',
  'business-role': 'Business Roles',
  inherited: 'Parent Entitlements',
  'out-of-band': 'Out-of-Band',
};

/** Why each kind gives the access, as the one line above its table. */
const KIND_NOTE: Partial<Record<AssignmentMethodKind, string>> = {
  'out-of-band': 'Added directly in the application, outside IGA. A sync found it, and it was then accepted.',
};

/** What the Assignment Method column sorts by: the first method, then how many more. */
export const assignmentMethodLabel = (methods: AssignmentMethod[]) =>
  `${methods[0]?.label ?? ''}${methods.length > 1 ? ` +${methods.length - 1}` : ''}`;

/**
 * The Assignment Method value, and the ⓘ that opens how it was assigned in a drawer: the same for
 * one method or several. Link blue, since it opens something (ADR-0048).
 */
export function AssignmentMethodCell({ methods, subject, onOpen }: { methods: AssignmentMethod[]; subject: string; onOpen: () => void }) {
  const more = methods.length - 1;
  return (
    <span className="flex min-w-0 items-center gap-1 text-body-sm text-text-primary">
      <span className="min-w-0 truncate">{methods[0]?.label}</span>
      {more > 0 ? <span className="shrink-0 tabular-nums text-text-secondary">{`+${more}`}</span> : null}
      <button
        type="button"
        aria-label={`View how ${subject} was assigned`}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        className="inline-grid shrink-0 place-items-center rounded-full p-1 text-text-link transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <InfoOutlined sx={{ fontSize: 14 }} />
      </button>
    </span>
  );
}

type MethodRow = { id: string; facts: AssignmentFact[] };

function FactCell({ fact }: { fact: AssignmentFact }) {
  if (fact.path) {
    const step = (e: { id: string; name: string }) => ({ id: e.id, label: e.name });
    return (
      <PathTrail
        mode="summary"
        steps={fact.path.via.map(step)}
        label={fact.value}
        from={step(fact.path.from)}
        to={step(fact.path.to)}
        cardTitle="Inheritance Path"
        cardNote={`Removing ${fact.path.from.name} takes away this path only. The other methods keep it.`}
      />
    );
  }
  if (!fact.avatar) return <span className="text-text-secondary">{fact.value}</span>;
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={fact.value} size="s" kind={fact.avatar} />
      <span className="min-w-0">
        <span className="block truncate text-body-sm-medium text-text-primary">{fact.value}</span>
        {fact.note ? <span className="block truncate text-caption text-text-secondary">{fact.note}</span> : null}
      </span>
    </span>
  );
}

/** Methods of one kind: their facts are the columns. */
function MethodsTable({ methods }: { methods: AssignmentMethod[] }) {
  const columns: Column<MethodRow>[] = methods[0].facts.map((f, i) => ({
    id: f.label,
    header: f.label,
    // Names get the room; four equal columns cut them off.
    width: f.avatar && methods[0].facts.length > 2 ? '34%' : undefined,
    sortable: methods.length > 1,
    value: (r) => r.facts[i].value,
    render: (r) => <FactCell fact={r.facts[i]} />,
  }));
  return <DataTable<MethodRow> columns={columns} rows={methods.map((m, i) => ({ id: `${m.kind}-${i}`, facts: m.facts }))} />;
}

/**
 * How an entitlement or a role was assigned. One tab per kind of method it has, each a table, so
 * any number of each fits. A single kind shows its table alone.
 */
export function AssignmentMethodsDrawer({
  subject,
  methods,
  onClose,
}: {
  /** The entitlement or role; null closes it. */
  subject: string | null;
  methods: AssignmentMethod[];
  onClose: () => void;
}) {
  // Holds the last one while the drawer animates closed.
  const [last, setLast] = React.useState({ subject: subject ?? '', methods });
  React.useEffect(() => {
    if (subject) setLast({ subject, methods });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the methods belong to the subject
  }, [subject]);
  const shown = subject ? { subject, methods } : last;
  const n = shown.methods.length;
  const kinds = shown.methods.map((m) => m.kind).filter((k, i, all) => all.indexOf(k) === i);
  const [picked, setPicked] = React.useState<AssignmentMethodKind | null>(null);
  // Each entitlement or role opens on its first method.
  React.useEffect(() => setPicked(null), [subject]);
  const tab = picked && kinds.includes(picked) ? picked : kinds[0];
  return (
    <Drawer
      open={subject !== null}
      onClose={onClose}
      width={640}
      icon={<InfoOutlined />}
      title={n > 1 ? `Assignment Methods (${n})` : 'Assignment Method'}
      subtitle={
        n > 1
          ? `${shown.subject} is assigned ${n} ways. Removing one leaves the ${n > 2 ? 'others' : 'other'} in place.`
          : `How ${shown.subject} was assigned: ${shown.methods[0]?.label ?? ''}.`
      }
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {kinds.length > 1 ? (
        <SegmentedControl
          variant="compact"
          ariaLabel="Assignment method"
          value={tab}
          onChange={(v) => setPicked(v as AssignmentMethodKind)}
          options={kinds.map((k) => ({ value: k, label: `${TAB_LABEL[k]} (${shown.methods.filter((m) => m.kind === k).length})` }))}
        />
      ) : null}
      {tab && KIND_NOTE[tab] ? <InfoBanner description={KIND_NOTE[tab]} /> : null}
      {tab ? <MethodsTable key={tab} methods={shown.methods.filter((m) => m.kind === tab)} /> : null}
    </Drawer>
  );
}
