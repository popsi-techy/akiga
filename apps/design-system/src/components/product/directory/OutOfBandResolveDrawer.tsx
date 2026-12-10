'use client';

import * as React from 'react';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import {
  Button,
  Checkbox,
  ChipPicker,
  DataTable,
  Drawer,
  EntityTitle,
  IdentityCell,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Modal,
  NoteCell,
  Radio,
  RadioCardGroup,
  Select,
  StatusChip,
  TextArea,
  type Column,
  type StatusChipProps,
} from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { infoIcon } from './infoIcons';
import { RiskScoreChip } from './RiskScoreChip';
import { oobContext } from '@/data/out-of-band-context';
import { listUserIdentities } from '@/data/directory';
import {
  OOB_DECISIONS,
  OOB_STATUS_LABEL,
  decisionLabel,
  oobTypeMeta,
  revertOperation,
  sharedDecisions,
  type OobChange,
  type OobDecision,
  type OobResolveInput,
  type OobStatus,
} from '@/data/out-of-band';
import { formatDateTime } from '@/lib/datetime';

export const JUSTIFICATION_MAX = 1000;

export const OOB_STATUS_INTENT: Record<OobStatus, StatusChipProps['intent']> = {
  open: 'warning',
  accepted: 'success',
  reverting: 'info',
  reverted: 'success',
  'revert-failed': 'danger',
};

export function OobStatusChip({ status }: { status: OobStatus }) {
  return <StatusChip intent={OOB_STATUS_INTENT[status]} label={OOB_STATUS_LABEL[status]} />;
}

/** The one line of before and after each change type shows, except attribute edits (one per attribute). */
function changePair(c: OobChange): { label: string; from: string | null; to: string | null; emptyLabel?: string } {
  switch (c.type) {
    case 'account-created':
      return { label: 'Account', from: null, to: c.accountName, emptyLabel: 'Did not exist' };
    case 'account-disabled':
      return { label: 'Account Status', from: 'Active', to: 'Disabled' };
    case 'entitlement-granted':
      return { label: c.entitlementName ?? 'Entitlement', from: 'Not Assigned', to: 'Assigned' };
    case 'entitlement-revoked':
      return { label: c.entitlementName ?? 'Entitlement', from: 'Assigned', to: 'Not Assigned' };
    case 'entitlement-created':
      return { label: 'Entitlement', from: null, to: c.entitlementName, emptyLabel: 'Did not exist' };
    default:
      return { label: '', from: null, to: null };
  }
}

const decisionsFor = (c: OobChange) => OOB_DECISIONS[c.type];

/** A drawer section: its name, then an outlined panel — as in the report detail drawers. */
function Section({
  title,
  action,
  inset = false,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  /** Side gutter for an InfoRowGroup; lists bring their own. */
  inset?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex min-h-7 items-center justify-between gap-3">
        <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
        {action}
      </div>
      <div className={`rounded-lg border border-border ${inset ? 'px-4' : ''}`}>{children}</div>
    </section>
  );
}

/**
 * Resolve Out-of-Band Change. One column, in the order a reviewer decides:
 *
 * 1. What changed: before and after (the header already says what kind of change, on whom, where).
 * 2. IGA record: whether anything in IGA authorized it. A matching request or task means the
 *    application went ahead of IGA; nothing means the change is truly out of band.
 * 3. Impact: what keeping it costs (risk, SoD, rules that read the attribute, identity status).
 * 4. Details: the account and user identity, when it was found and by which sync.
 * 5. Decision: each choice says what it does before it is submitted; then the justification.
 * With several changes selected the same drawer
 * takes one decision and one justification for all of them, offering only the decisions every
 * selected type shares. A resolved change opens read-only: who decided, what, why and when.
 */
export function OutOfBandResolveDrawer({
  open,
  changes,
  onClose,
  onResolve,
  onRetry,
}: {
  open: boolean;
  changes: OobChange[];
  onClose: () => void;
  onResolve: (ids: string[], input: OobResolveInput) => void;
  onRetry: (change: OobChange) => void;
}) {
  const bulk = changes.length > 1;
  const single = changes.length === 1 ? changes[0] : null;
  const readOnly = Boolean(single && single.status !== 'open');

  const [decision, setDecision] = React.useState<OobDecision | null>(null);
  const [attrDecisions, setAttrDecisions] = React.useState<Record<string, 'accept' | 'revert'>>({});
  const [attrSelected, setAttrSelected] = React.useState<string[]>([]);
  const [justification, setJustification] = React.useState('');
  // Attribute changes: one justification per attribute, unless the reviewer opts for one for all.
  const [attrJustifications, setAttrJustifications] = React.useState<Record<string, string>>({});
  const [oneForAll, setOneForAll] = React.useState(false);
  const [bulkNoteOpen, setBulkNoteOpen] = React.useState(false);
  const [bulkNote, setBulkNote] = React.useState('');
  // Bulk: a decision and a justification per change, set row by row or for the ticked rows.
  const [rowDecisions, setRowDecisions] = React.useState<Record<string, OobDecision>>({});
  const [rowNotes, setRowNotes] = React.useState<Record<string, string>>({});
  const [rowSelected, setRowSelected] = React.useState<string[]>([]);
  const [identity, setIdentity] = React.useState<{ id: string; name: string } | null>(null);
  const [linkOpen, setLinkOpen] = React.useState(false);
  const [triedSubmit, setTriedSubmit] = React.useState(false);

  const key = changes.map((c) => c.id).join(',');
  React.useEffect(() => {
    setDecision(null);
    setAttrDecisions({});
    setAttrSelected([]);
    setJustification('');
    setAttrJustifications({});
    setRowDecisions({});
    setRowNotes({});
    setRowSelected([]);
    setOneForAll(false);
    setIdentity(null);
    setTriedSubmit(false);
  }, [key, open]);

  const people = React.useMemo(() => (linkOpen ? listUserIdentities().filter((u) => u.status === 'active') : []), [linkOpen]);
  const single0 = changes.length === 1 ? changes[0] : null;
  const ctx = React.useMemo(() => (single0 ? oobContext(single0) : null), [single0]);
  // A user identity whose email matches the new account is offered as the link up front.
  React.useEffect(() => {
    if (ctx?.identityMatch) setIdentity({ id: ctx.identityMatch.id, name: ctx.identityMatch.name });
  }, [ctx]);

  if (changes.length === 0) return null;

  const options = bulk ? sharedDecisions(changes.map((c) => c.type)) : decisionsFor(single!);
  const attributeSingle = single?.type === 'attribute-changed';
  const decided = attributeSingle ? single!.attributes.every((a) => attrDecisions[a.attribute]) : decision !== null;
  const perAttribute = attributeSingle;
  const justified = perAttribute
    ? single!.attributes.every((a) => (attrJustifications[a.attribute] ?? '').trim().length > 0)
    : justification.trim().length > 0;
  const bulkDone = bulk && changes.every((c) => rowDecisions[c.id] && (rowNotes[c.id] ?? '').trim());
  const complete = bulk ? bulkDone : decided && justified;
  const reverts = attributeSingle ? Object.values(attrDecisions).includes('revert') : decision !== null && decision !== 'accept';

  const submit = () => {
    setTriedSubmit(true);
    if (!complete) return;
    if (bulk) {
      onResolve(
        changes.map((c) => c.id),
        {
          decision: 'accept',
          justification: '',
          perChange: Object.fromEntries(changes.map((c) => [c.id, { decision: rowDecisions[c.id], justification: rowNotes[c.id].trim() }])),
        },
      );
      return;
    }
    onResolve(
      changes.map((c) => c.id),
      {
        decision: attributeSingle ? (reverts ? 'revert' : 'accept') : decision!,
        justification: perAttribute
          ? single!.attributes.length === 1
            ? attrJustifications[single!.attributes[0].attribute].trim()
            : single!.attributes.map((a) => `${a.label}: ${attrJustifications[a.attribute].trim()}`).join(' · ')
          : justification,
        attributeDecisions: attributeSingle ? attrDecisions : undefined,
        attributeJustifications: perAttribute ? attrJustifications : undefined,
        linkedIdentityId: identity?.id,
      },
    );
  };


  /** The heading names the change, on whom and where, as one phrase (ADR-0046). */
  const titlePhrase = (c: OobChange): React.ComponentProps<typeof EntityTitle>['parts'] => {
    const app = { name: c.applicationName };
    const acct = { name: c.accountName ?? '' };
    const ent = { name: c.entitlementName ?? '' };
    switch (c.type) {
      case 'attribute-changed':
        return [{ name: c.attributes.length === 1 ? c.attributes[0].label : `${c.attributes.length} Attributes` }, 'Changed on', acct, 'in', app];
      case 'account-created':
        return ['Account', acct, 'Created in', app];
      case 'account-disabled':
        return ['Account', acct, 'Disabled in', app];
      case 'entitlement-granted':
        return ['Entitlement', ent, 'Granted to', acct, 'in', app];
      case 'entitlement-revoked':
        return ['Entitlement', ent, 'Revoked from', acct, 'in', app];
      default:
        return ['Entitlement', ent, 'Created in', app];
    }
  };
  const title = bulk ? (
    `Resolve ${changes.length} Out-of-Band Changes`
  ) : (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <EntityTitle parts={titlePhrase(single!)} />
      {readOnly ? <OobStatusChip status={single!.status} /> : null}
    </span>
  );
  // What the drawer is for, never data (ADR-0047).
  const subtitle = bulk
    ? 'Decide whether IGA keeps each change or sets it back in the application.'
    : readOnly
      ? 'The decision recorded for this change and what it set in motion.'
      : 'Decide whether IGA keeps this change or sets it back in the application.';

  /* ---------------------------------------------------------------- summary */

  /* ---------------------------------------------------------------- IGA record */

  const rec = ctx?.igaRecord ?? null;
  const evidence =
    single && !readOnly ? (
      rec ? (
        <InfoBanner
          tone="info"
          title={`Matches ${rec.kind === 'request' ? 'Access Request' : 'Provisioning Task'} ${rec.reference}`}
          description={`${rec.state} since ${formatDateTime(rec.at)}. The application went ahead of IGA, so this change was expected.`}
        />
      ) : null
    ) : null;

  /* ---------------------------------------------------------------- impact */

  const impactRows: React.ReactNode[] = [];
  if (single && ctx) {
    if (ctx.entitlementRisk != null)
      impactRows.push(<InfoRow key="risk" icon={infoIcon.risk} label="Entitlement Risk" value={<RiskScoreChip score={ctx.entitlementRisk} />} />);
    if (single.type === 'entitlement-granted' || single.type === 'entitlement-revoked')
      impactRows.push(
        <InfoRow
          key="sod"
          icon={infoIcon.policy}
          label="SoD Policies"
          valueWrap
          value={ctx.sodPolicies.length ? ctx.sodPolicies.join(', ') : <span className="text-text-tertiary">Not in any SoD policy</span>}
        />,
      );
    if (ctx.identityStatus)
      impactRows.push(
        <InfoRow
          key="idstatus"
          icon={infoIcon.status}
          label="Identity Status in IGA"
          value={
            <StatusChip
              intent={ctx.identityStatus === 'active' ? 'warning' : 'neutral'}
              label={ctx.identityStatus === 'active' ? 'Active, yet the account was disabled' : ctx.identityStatus.charAt(0).toUpperCase() + ctx.identityStatus.slice(1)}
            />
          }
        />,
      );
    if (single.type === 'account-created')
      impactRows.push(
        <InfoRow
          key="match"
          icon={infoIcon.person}
          label="Matching User Identity"
          value={
            ctx.identityMatch ? (
              <IdentityCell compact name={ctx.identityMatch.name} />
            ) : (
              <span className="text-text-tertiary">No user identity with this account name</span>
            )
          }
        />,
      );
  }
  const impact = impactRows.length ? (
    <Section title="Impact" inset>
      <InfoRowGroup>{impactRows}</InfoRowGroup>
    </Section>
  ) : null;

  /* ---------------------------------------------------------------- details */

  // Two balanced columns, the left taking the extra row when the count is odd.
  const detailRows: React.ReactNode[] = single
    ? [
        single.accountName ? (
          <InfoRow key="account" icon={infoIcon.account} label="Account" value={<IdentityCell compact kind="entity" name={single.accountName} />} />
        ) : null,
        single.type !== 'entitlement-created' ? (
          <InfoRow
            key="identity"
            icon={infoIcon.person}
            label="User Identity"
            value={single.identityName ? <IdentityCell compact name={single.identityName} /> : <span className="text-text-tertiary">Not Linked</span>}
          />
        ) : null,
        single.type === 'entitlement-created' && single.entitlementDescription ? (
          <InfoRow key="desc" icon={infoIcon.entitlement} label="Description" valueWrap value={single.entitlementDescription} />
        ) : null,
        <InfoRow key="detected" icon={infoIcon.created} label="Detected" value={formatDateTime(single.detectedAt)} />,
        single.syncRun ? <InfoRow key="sync" icon={infoIcon.trigger} label="Detected By" value={`${single.syncRun.event} Sync`} /> : null,
      ].filter(Boolean)
    : [];
  const half = Math.ceil(detailRows.length / 2);
  const details = single ? (
    <section>
      <h3 className="mb-2 flex min-h-7 items-center text-body-sm-strong text-text-primary">Details</h3>
      <div className="grid gap-x-8 rounded-lg border border-border px-4 md:grid-cols-2">
        <InfoRowGroup>{detailRows.slice(0, half)}</InfoRowGroup>
        <InfoRowGroup>{detailRows.slice(half)}</InfoRowGroup>
      </div>
    </section>
  ) : null;

  /* ---------------------------------------------------------------- bulk table */

  /** The decision that undoes a change: Revert where the type has it, else Delete. */
  const undoOf = (c: OobChange): OobDecision => (decisionsFor(c).some((o) => o.id === 'revert') ? 'revert' : 'delete');
  const summaryOf = (c: OobChange): string => {
    if (c.type === 'attribute-changed')
      return c.attributes.length === 1
        ? `${c.attributes[0].label}: ${c.attributes[0].from ?? 'Not Set'} → ${c.attributes[0].to ?? 'Not Set'}`
        : c.attributes.map((a) => a.label).join(', ');
    if (c.type === 'entitlement-granted' || c.type === 'entitlement-revoked') return c.entitlementName ?? '';
    return '';
  };
  const bulkColumns: Column<OobChange>[] = [
    {
      id: 'subject',
      header: 'Account or Entitlement',
      width: 220,
      render: (c) => <IdentityCell compact kind="entity" name={c.accountName ?? c.entitlementName ?? ''} />,
    },
    {
      id: 'change',
      header: 'Change',
      width: 220,
      wrap: true,
      render: (c) => (
        <div className="min-w-0">
          <p className="text-body-sm-medium text-text-primary">{oobTypeMeta(c.type).changeLabel}</p>
          {summaryOf(c) ? <p className="truncate text-caption text-text-secondary" title={summaryOf(c)}>{summaryOf(c)}</p> : null}
        </div>
      ),
    },
    {
      id: 'decision',
      header: 'Decision',
      width: 180,
      render: (c) => (
        <Select
          size="sm"
          aria-label={`Decision for ${c.accountName ?? c.entitlementName}`}
          placeholder="Select decision"
          value={rowDecisions[c.id] ?? ''}
          onChange={(v) => setRowDecisions({ ...rowDecisions, [c.id]: v as OobDecision })}
          options={decisionsFor(c).map((o) => ({ value: o.id, label: o.label }))}
          error={triedSubmit && !rowDecisions[c.id] ? 'Select a decision' : undefined}
        />
      ),
    },
    {
      id: 'justification',
      header: 'Justification',
      wrap: true,
      render: (c) => (
        <NoteCell
          label="Justification"
          ariaLabel={`Justification for ${c.accountName ?? c.entitlementName}`}
          maxLength={JUSTIFICATION_MAX}
          placeholder="Enter the reason e.g. Approved through change ticket CHG-2041"
          error={triedSubmit && !(rowNotes[c.id] ?? '').trim()}
          value={rowNotes[c.id] ?? ''}
          onChange={(v) => setRowNotes({ ...rowNotes, [c.id]: v })}
        />
      ),
    },
  ];
  const bulkReverts = bulk ? changes.filter((c) => rowDecisions[c.id] && rowDecisions[c.id] !== 'accept').length : 0;
  const bulkAcceptedAccounts = bulk && changes.some((c) => c.type === 'account-created' && rowDecisions[c.id] === 'accept');
  const bulkTable = bulk ? (
    <section>
      <h3 className="mb-2 text-body-sm-strong text-text-primary">Selected Changes ({changes.length})</h3>
      {bulkReverts > 0 || bulkAcceptedAccounts ? (
        <div className="mb-3 space-y-2">
          {bulkReverts > 0 ? (
            <InfoBanner
              tone="info"
              description={`Creates a provisioning task for each of the ${bulkReverts} ${bulkReverts === 1 ? 'change' : 'changes'} being undone. Follow them in Provisioning Tasks.`}
            />
          ) : null}
          {bulkAcceptedAccounts ? (
            <InfoBanner tone="info" description="Accepted accounts are kept as orphan accounts. Link each one to a user identity from Application Resources." />
          ) : null}
        </div>
      ) : null}
      <DataTable<OobChange>
        layout="fixed"
        columns={bulkColumns}
        rows={changes}
        stickyFirstColumn={false}
        selectable
        selectedIds={rowSelected}
        onSelectionChange={setRowSelected}
        selectionToolbar={
          <>
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<CheckCircleOutlineOutlined sx={{ fontSize: 18 }} />}
              onClick={() => setRowDecisions({ ...rowDecisions, ...Object.fromEntries(rowSelected.map((id) => [id, 'accept' as OobDecision])) })}
            >
              Accept
            </Button>
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<UndoOutlined sx={{ fontSize: 18 }} />}
              onClick={() =>
                setRowDecisions({
                  ...rowDecisions,
                  ...Object.fromEntries(changes.filter((c) => rowSelected.includes(c.id)).map((c) => [c.id, undoOf(c)])),
                })
              }
            >
              Revert
            </Button>
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<EditNoteOutlined sx={{ fontSize: 18 }} />}
              onClick={() => {
                setBulkNote('');
                setBulkNoteOpen(true);
              }}
            >
              Add Justification
            </Button>
          </>
        }
      />
    </section>
  ) : null;

  /* ---------------------------------------------------------------- what changed */

  /*
    What Changed is a plain comparison: the value IGA knew, the value the application now has. No
    controls here; the decision lives in the action column on the right.
  */
  /** Bulk decision for the ticked attributes; the selection clears once it is applied. */
  const applyToSelected = (d: 'accept' | 'revert') => {
    setAttrDecisions({ ...attrDecisions, ...Object.fromEntries(attrSelected.map((id) => [id, d])) });
    setAttrSelected([]);
  };

  type DiffRow = { id: string; label: string; from: string | null; to: string | null; emptyLabel?: string };
  const diffRows: DiffRow[] = !single
    ? []
    : attributeSingle
      ? single.attributes.map((a) => ({ id: a.attribute, label: a.label, from: a.from, to: a.to }))
      : (() => {
          const p = changePair(single);
          return [{ id: 'change', label: p.label, from: p.from, to: p.to, emptyLabel: p.emptyLabel }];
        })();
  const empty = (label = 'Not Set') => <span className="text-text-tertiary">{label}</span>;
  const resolvedAs = (id: string) => single?.resolution?.attributeDecisions?.[id];
  const diffColumns: Column<DiffRow>[] = [
    { id: 'label', header: attributeSingle ? 'Attribute' : single && oobTypeMeta(single.type).subject === 'entitlement' ? 'Entitlement' : 'Account', width: '24%', wrap: true, render: (d) => <span className="text-body-sm-medium text-text-primary">{d.label}</span> },
    { id: 'from', header: 'Previous Value', wrap: true, render: (d) => (d.from ? <span className="text-text-secondary [overflow-wrap:anywhere]">{d.from}</span> : empty(d.emptyLabel)) },
    { id: 'to', header: 'Current Value', wrap: true, render: (d) => (d.to ? <span className="text-body-sm-medium text-text-primary [overflow-wrap:anywhere]">{d.to}</span> : empty()) },
    ...(!readOnly && attributeSingle
      ? [
          {
            id: 'decision',
            header: 'Decision',
            width: 180,
            render: (d: DiffRow) => (
              <div role="radiogroup" aria-label={`Decision for ${d.label}`} className="flex items-center gap-3">
                <Radio checked={attrDecisions[d.id] === 'accept'} onChange={() => setAttrDecisions({ ...attrDecisions, [d.id]: 'accept' })} label="Accept" />
                <Radio checked={attrDecisions[d.id] === 'revert'} onChange={() => setAttrDecisions({ ...attrDecisions, [d.id]: 'revert' })} label="Revert" />
              </div>
            ),
          } satisfies Column<DiffRow>,
        ]
      : []),
    ...(readOnly && attributeSingle
      ? [
          {
            id: 'decision',
            header: 'Decision',
            width: 112,
            render: (d: DiffRow) => {
              const v = resolvedAs(d.id);
              return v ? <StatusChip intent={v === 'accept' ? 'success' : 'neutral'} dot={false} label={v === 'accept' ? 'Accepted' : 'Reverted'} /> : null;
            },
          } satisfies Column<DiffRow>,
        ]
      : []),
  ];

  /*
    An open attribute change is one table: each row holds the attribute's change, its decision and
    the justification for that decision. Tick rows to Accept, Revert or justify them together from
    the table's selection strip.
  */
  const setSelected = (d: 'accept' | 'revert') => {
    setAttrDecisions({ ...attrDecisions, ...Object.fromEntries(attrSelected.map((id) => [id, d])) });
  };
  type AttrRow = { id: string; label: string; from: string | null; to: string | null };
  const attrRows: AttrRow[] = attributeSingle ? single!.attributes.map((a) => ({ id: a.attribute, label: a.label, from: a.from, to: a.to })) : [];
  const attrColumns: Column<AttrRow>[] = [
    { id: 'label', header: 'Attribute', width: 130, wrap: true, render: (d) => <span className="text-body-sm-medium text-text-primary">{d.label}</span> },
    { id: 'from', header: 'Previous Value', width: 170, wrap: true, render: (d) => (d.from ? <span className="text-text-secondary [overflow-wrap:anywhere]">{d.from}</span> : empty()) },
    { id: 'to', header: 'Current Value', width: 170, wrap: true, render: (d) => (d.to ? <span className="text-body-sm-medium text-text-primary [overflow-wrap:anywhere]">{d.to}</span> : empty()) },
    {
      id: 'decision',
      header: 'Decision',
      width: 180,
      render: (d) => (
        <div>
          <div role="radiogroup" aria-label={`Decision for ${d.label}`} className="flex items-center gap-3">
            <Radio checked={attrDecisions[d.id] === 'accept'} onChange={() => setAttrDecisions({ ...attrDecisions, [d.id]: 'accept' })} label="Accept" />
            <Radio checked={attrDecisions[d.id] === 'revert'} onChange={() => setAttrDecisions({ ...attrDecisions, [d.id]: 'revert' })} label="Revert" />
          </div>
          {triedSubmit && !attrDecisions[d.id] ? <p className="mt-1 text-caption text-danger">Choose a decision</p> : null}
        </div>
      ),
    },
    {
      id: 'justification',
      header: 'Justification',
      wrap: true,
      render: (d) => (
        <NoteCell
          label="Justification"
          ariaLabel={`Justification for ${d.label}`}
          maxLength={JUSTIFICATION_MAX}
          placeholder={
            attrDecisions[d.id] === 'revert'
              ? `Enter why ${d.label} is reverted e.g. Not requested through IGA`
              : 'Enter the reason e.g. Approved through change ticket CHG-2041'
          }
          error={triedSubmit && !(attrJustifications[d.id] ?? '').trim()}
          value={attrJustifications[d.id] ?? ''}
          onChange={(v) => setAttrJustifications({ ...attrJustifications, [d.id]: v })}
        />
      ),
    },
  ];

  const attributeDecisions =
    attributeSingle && !readOnly ? (
      <section>
        <h3 className="mb-2 text-body-sm-strong text-text-primary">Changed Attributes ({single!.attributes.length})</h3>
        {reverts ? (
          <div className="mb-3">
            <InfoBanner
              tone="info"
              description={`Creates a provisioning task to set ${Object.values(attrDecisions).filter((v) => v === 'revert').length} of ${single!.attributes.length} attributes back in ${single!.applicationName}. The change shows as Reverting until it finishes.`}
            />
          </div>
        ) : null}
        <DataTable<AttrRow>
          layout="fixed"
          columns={attrColumns}
          rows={attrRows}
          stickyFirstColumn={false}
          selectable={single!.attributes.length > 1}
          selectedIds={attrSelected}
          onSelectionChange={setAttrSelected}
          selectionToolbar={
            <>
              <Button variant="tertiary" size="sm" startIcon={<CheckCircleOutlineOutlined sx={{ fontSize: 18 }} />} onClick={() => setSelected('accept')}>
                Accept
              </Button>
              <Button variant="tertiary" size="sm" startIcon={<UndoOutlined sx={{ fontSize: 18 }} />} onClick={() => setSelected('revert')}>
                Revert
              </Button>
              <Button
                variant="tertiary"
                size="sm"
                startIcon={<EditNoteOutlined sx={{ fontSize: 18 }} />}
                onClick={() => {
                  setBulkNote('');
                  setBulkNoteOpen(true);
                }}
              >
                Add Justification
              </Button>
            </>
          }
        />
      </section>
    ) : null;

  const whatChanged = single && !(attributeSingle && !readOnly) ? (
    <section>
      <h3 className="mb-2 text-body-sm-strong text-text-primary">
        {attributeSingle ? `Changed Attributes (${single.attributes.length})` : 'Detected Change'}
      </h3>
      <DataTable<DiffRow>
        layout="fixed"
        columns={diffColumns}
        rows={diffRows}
        paginated={false}
        stickyFirstColumn={false}
        // Tick attributes, then Accept or Revert them together from the table's selection strip.
        selectable={!readOnly && attributeSingle && single.attributes.length > 1}
        selectedIds={attrSelected}
        onSelectionChange={setAttrSelected}
        selectionToolbar={
          <>
            <Button variant="tertiary" size="sm" startIcon={<CheckCircleOutlineOutlined sx={{ fontSize: 18 }} />} onClick={() => applyToSelected('accept')}>
              Accept
            </Button>
            <Button variant="tertiary" size="sm" startIcon={<UndoOutlined sx={{ fontSize: 18 }} />} onClick={() => applyToSelected('revert')}>
              Revert
            </Button>
          </>
        }
      />
    </section>
  ) : null;

  /* ---------------------------------------------------------------- decision (open) */

  const hasCreated = changes.some((c) => c.type === 'account-created');
  const operation = single && decision && decision !== 'accept' ? revertOperation(single.type, decision) : null;

  const decisionForm = (
    <div className="space-y-5">
      {attributeSingle ? null : (
        <div>
          <p className="mb-2 text-body-sm-strong text-text-primary">
            Decision <span className="text-danger">*</span>
          </p>
          {/* Each choice says what it does, so the outcome is known before Submit. */}
          <RadioCardGroup
            ariaLabel="Decision"
            appearance="outlined"
            columns={options.length >= 3 ? 3 : 2}
            value={decision ?? undefined}
            onChange={(v) => setDecision(v as OobDecision)}
            options={options.map((o) => ({ value: o.id, label: o.label, description: o.description }))}
          />
          {triedSubmit && !decision ? <p className="mt-2 text-caption text-danger">Choose a decision</p> : null}
        </div>
      )}

      {single?.type === 'account-created' && decision === 'accept' ? (
        <div>
          <p className="mb-1.5 text-body-sm-strong text-text-primary">Link to User Identity</p>
          <ChipPicker
            items={identity ? [identity] : []}
            addLabel="Link User Identity"
            editLabel={`Linked user identity: ${identity?.name ?? ''}. Edit.`}
            onClick={() => setLinkOpen(true)}
          />
          <p className="mt-1.5 text-caption text-text-secondary">
            {identity ? `The account will be governed as ${identity.name}’s.` : 'Without a user identity, the account is kept as an orphan account.'}
          </p>
        </div>
      ) : null}

      {bulk && hasCreated && decision === 'accept' ? (
        <InfoBanner
          tone="info"
          description="Accepted accounts are kept as orphan accounts. Link each one to a user identity from Application Resources."
        />
      ) : null}

      {!attributeSingle && reverts && (operation || bulk) ? (
        <InfoBanner
          tone="info"
          description={
            bulk
              ? 'Each change is undone through its own provisioning task. Follow them in Provisioning Tasks.'
              : `Creates a provisioning task: ${operation} in ${single!.applicationName}. The change shows as Reverting until it finishes.`
          }
        />
      ) : null}

      {attributeSingle ? null : (
        <TextArea
          label="Justification"
          required
          rows={3}
          inputProps={{ maxLength: JUSTIFICATION_MAX }}
          placeholder="Enter the reason e.g. Approved through change ticket CHG-2041"
          error={triedSubmit && !justification.trim() ? 'Enter a justification' : undefined}
          value={justification}
          onChange={(e) => setJustification(e.target.value)}
        />
      )}
    </div>
  );

  /* ---------------------------------------------------------------- decision (resolved) */

  const r = single?.resolution;
  const resolvedCard =
    single && r ? (
      <Section title="Decision" inset>
        {single.status === 'revert-failed' && single.task?.reason ? (
          <div className="pt-3">
            <InfoBanner tone="danger" layout="stacked" title="Revert Failed" description={single.task.reason} />
          </div>
        ) : null}
        {single.status === 'reverting' ? (
          <p className="flex items-center gap-1.5 pt-3 text-body-sm text-text-secondary">
            <SyncOutlined sx={{ fontSize: 16 }} className="animate-spin text-icon" aria-hidden />
            The connector is undoing the change in {single.applicationName}.
          </p>
        ) : null}
        <InfoRowGroup>
          <InfoRow icon={infoIcon.outcome} label="Decision" value={decisionLabel(single.type, r.decision)} />
          {r.linkedIdentity ? <InfoRow icon={infoIcon.link} label="Linked To" value={r.linkedIdentity.name} /> : null}
          <InfoRow icon={infoIcon.person} label="Decided By" value={r.bulk ? `${r.by} · in a bulk decision` : r.by} />
          <InfoRow icon={infoIcon.completed} label="Decided At" value={formatDateTime(r.at)} />
          {r.attributeJustifications && single.type === 'attribute-changed' ? (
            single.attributes.map((a) =>
              r.attributeJustifications?.[a.attribute] ? (
                <InfoRow
                  key={a.attribute}
                  icon={infoIcon.subject}
                  label={`${a.label} Justification`}
                  valueWrap
                  value={r.attributeJustifications[a.attribute]}
                />
              ) : null,
            )
          ) : (
            <InfoRow icon={infoIcon.subject} label="Justification" valueWrap value={r.justification} />
          )}
          {single.task ? (
            <InfoRow
              icon={infoIcon.item}
              label="Provisioning Task"
              value={
                <a
                  href={`/iga/provisioning-tasks?task=${encodeURIComponent(single.task.id)}`}
                  className="rounded-sm text-body-sm-strong text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  {single.task.reference} · {single.task.operation}
                </a>
              }
            />
          ) : null}
        </InfoRowGroup>
      </Section>
    ) : null;

  const footer = readOnly ? (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>
        Close
      </Button>
      {single?.status === 'revert-failed' ? (
        <Button startIcon={<ReplayOutlined />} onClick={() => onRetry(single)}>
          Retry Revert
        </Button>
      ) : null}
    </div>
  ) : (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button onClick={submit}>{bulk ? `Resolve ${changes.length} Changes` : 'Submit Decision'}</Button>
    </div>
  );

  return (
    <>
      <Drawer open={open} onClose={onClose} width={(attributeSingle || bulk) && !readOnly ? 960 : 720} icon={<DifferenceOutlined />} title={title} subtitle={subtitle} footer={footer}>
        <div className="space-y-6">
          {details}
          {bulkTable}
          {evidence}
          {impact}
          {whatChanged}
          {attributeDecisions}
          {readOnly ? resolvedCard : attributeSingle || bulk ? null : <section aria-label="Resolve" className="border-t border-border pt-5">{decisionForm}</section>}
        </div>
      </Drawer>

      <Modal
        open={bulkNoteOpen}
        onClose={() => setBulkNoteOpen(false)}
        width={520}
        title="Add Justification"
        subtitle={
          bulk
            ? `Applies one justification to the ${rowSelected.length} selected ${rowSelected.length === 1 ? 'change' : 'changes'}.`
            : `Applies one justification to the ${attrSelected.length} selected ${attrSelected.length === 1 ? 'attribute' : 'attributes'}.`
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setBulkNoteOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!bulkNote.trim()}
              onClick={() => {
                if (bulk) setRowNotes({ ...rowNotes, ...Object.fromEntries(rowSelected.map((id) => [id, bulkNote.trim()])) });
                else setAttrJustifications({ ...attrJustifications, ...Object.fromEntries(attrSelected.map((id) => [id, bulkNote.trim()])) });
                setBulkNoteOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        }
      >
        <TextArea
          label="Justification"
          required
          rows={3}
          inputProps={{ maxLength: JUSTIFICATION_MAX }}
          placeholder="Enter the reason e.g. Approved through change ticket CHG-2041"
          value={bulkNote}
          onChange={(e) => setBulkNote(e.target.value)}
        />
      </Modal>

      <TableSelectDrawer
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Link User Identity"
        subtitle={single?.accountName ? `Who ${single.accountName} belongs to.` : undefined}
        icon={<PersonSearchOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Name"
        descriptionHeader="Email"
        descriptionPlacement="below-name"
        avatarKind="person"
        entity="user identity"
        entityPlural="user identities"
        selectionMode="single"
        confirmLabel="Link"
        rows={people.map((p) => ({ id: p.id, name: p.name, description: p.email, data: { department: p.department || '—' } }))}
        extraColumns={[{ id: 'department', header: 'Department', width: 160 }]}
        selectedIds={identity ? [identity.id] : []}
        onApply={(ids) => {
          const p = people.find((x) => x.id === ids[0]);
          setIdentity(p ? { id: p.id, name: p.name } : null);
          setLinkOpen(false);
        }}
        showRisk={false}
      />
    </>
  );
}
