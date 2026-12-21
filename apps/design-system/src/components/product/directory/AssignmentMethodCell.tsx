'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Accordion, Avatar, Button, CopyValue, Drawer, InfoRow, InfoRowGroup, PathTrail } from '@ds/components';
import type { AssignmentFact, AssignmentMethod, AssignmentMethodKind } from '@/data/assignment-method';
import { infoIcon, type InfoIconName } from './infoIcons';

/** Each kind's card title, for one record and for several. */
const CARD_TITLE_PLURAL: Record<AssignmentMethodKind, string> = {
  direct: 'Direct Assignments',
  'access-request': 'Access Requests',
  birthright: 'Birthright Policies',
  'csv-import': 'CSV Imports',
  'technical-role': 'Technical Roles',
  'business-role': 'Business Roles',
  inherited: 'Parent Entitlements',
  'out-of-band': 'Out-of-Band Changes',
};
const CARD_TITLE: Record<AssignmentMethodKind, string> = {
  direct: 'Direct Assignment',
  'access-request': 'Access Request',
  birthright: 'Birthright Policy',
  'csv-import': 'CSV Import',
  'technical-role': 'Technical Role',
  'business-role': 'Business Role',
  inherited: 'Parent Entitlement',
  'out-of-band': 'Out-of-Band Change',
};

/** Each fact's row icon, by what it names: people, dates, records. */
function factIcon(label: string): React.ReactNode {
  const byLabel: Record<string, InfoIconName> = {
    Application: 'application',
    Request: 'id',
    'Requested On': 'submitted',
    'Birthright Policy': 'policy',
    File: 'item',
    'Technical Role': 'technicalRole',
    'Business Role': 'businessRole',
    'Parent Entitlement': 'entitlement',
    'Linked Through': 'hierarchy',
    'Detected On': 'sync',
  };
  if (byLabel[label]) return infoIcon[byLabel[label]];
  if (label.endsWith(' By')) return infoIcon.person;
  if (label.endsWith(' On')) return infoIcon.completed;
  return infoIcon.type;
}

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
  // A record's id is copyable wherever it shows (ADR-0065).
  if (fact.label === 'Request') return <CopyValue value={fact.value} label="Request" />;
  if (!fact.avatar) return <span className="text-text-primary">{fact.value}</span>;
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

/** One label width for every block in the drawer, so values line up across a card's blocks and cards. */
const LABEL_COLUMN = 'grid-cols-[164px_minmax(0,1fr)]';

/** Each kind's mark in its card header. */
const KIND_ICON: Record<AssignmentMethodKind, InfoIconName> = {
  direct: 'person',
  'access-request': 'requestable',
  birthright: 'policy',
  'csv-import': 'item',
  'technical-role': 'technicalRole',
  'business-role': 'businessRole',
  inherited: 'hierarchy',
  'out-of-band': 'sync',
};

/**
 * Every method of one kind as one collapsible card. The header names the method (with a count when the
 * kind has several records) and, under it, what each record is: the person, request, role or file. The
 * body holds each record's facts, split by a rule. Open when it is the only method; with several the
 * cards start closed, so the headers read as the list of ways it is held.
 */
function KindCard({ kind, methods, defaultOpen }: { kind: AssignmentMethodKind; methods: AssignmentMethod[]; defaultOpen: boolean }) {
  const several = methods.length > 1;
  return (
    <Accordion
      title={several ? CARD_TITLE_PLURAL[kind] : CARD_TITLE[kind]}
      count={several ? methods.length : undefined}
      icon={infoIcon[KIND_ICON[kind]]}
      description={methods.map((m) => m.facts[0]?.value).filter(Boolean).join(', ')}
      defaultOpen={defaultOpen}
      padding="none"
    >
      <div className="divide-y divide-border">
        {methods.map((m, i) => (
          <div key={i} className="px-4">
            <InfoRowGroup className={LABEL_COLUMN}>
              {m.facts.map((f) => (
                <InfoRow key={f.label} icon={factIcon(f.label)} label={f.label} value={<FactCell fact={f} />} />
              ))}
            </InfoRowGroup>
          </div>
        ))}
      </div>
    </Accordion>
  );
}

/**
 * How an entitlement or a role was assigned. Each kind of method is a card of its own facts, since every
 * kind records different ones (who approved a request, which file imported it, which role brings it).
 * Several kinds stack as cards in the order they apply; several records of one kind share its card.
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
  // The kinds in the order they first apply; each one's records share its card.
  const kinds = shown.methods.map((m) => m.kind).filter((k, i, all) => all.indexOf(k) === i);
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
      {kinds.map((k) => (
        // Keyed by the subject too, so each entitlement or role opens with its own default.
        <KindCard
          key={`${shown.subject}:${k}`}
          kind={k}
          methods={shown.methods.filter((m) => m.kind === k)}
          defaultOpen={kinds.length === 1}
        />
      ))}
    </Drawer>
  );
}
