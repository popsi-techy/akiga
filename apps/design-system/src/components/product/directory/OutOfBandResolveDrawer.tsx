'use client';

import * as React from 'react';
import AutoModeOutlined from '@mui/icons-material/AutoModeOutlined';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import Person from '@mui/icons-material/Person';
import Key from '@mui/icons-material/Key';
import {
  Button,
  Checkbox,
  ChipPicker,
  DataTable,
  Drawer,
  IdentityCell,
  SegmentedControl,
  InfoBanner,
  Avatar,
  InfoRow,
  Input,
  FilterPopover,
  type FilterGroup,
  type FilterSelection,
  InfoTip,
  InfoRowGroup,
  Modal,
  NoteCell,
  Radio,
  Select,
  StatusChip,
  TextArea,
  type Column,
  type StatusIntent,
  defineStatusChip,
  Section,
  TextAction,
} from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { ApplicationCell } from './appResources';
import { ApplicationTip } from './ApplicationTip';
import { userIdentityLinkViews } from './LinkUserIdentity';
import { infoIcon } from './infoIcons';
import { oobContext } from '@/data/out-of-band-context';
import { listApplications, listUserIdentities } from '@/data/directory';
import {
  AUTO_APPROVER,
  changeDetails,
  OOB_DECISIONS,
  OOB_STATUS_LABEL,
  decisionLabel,
  oobTypeMeta,
  sharedDecisions,
  type OobChange,
  type OobDecision,
  type OobResolveInput,
  type OobStatus,
} from '@/data/out-of-band';
import { formatDateTime } from '@/lib/datetime';

export const JUSTIFICATION_MAX = 1000;

/** The summary sentence as plain text, for the dark label tooltip beside a change type. */
export function oobSentence(c: OobChange): string {
  const acc = c.accountName ? `Account ${c.accountName}` : 'An account';
  const ent = (lead: boolean) => (c.entitlementName ? `${lead ? 'Entitlement' : 'entitlement'} ${c.entitlementName}` : lead ? 'An entitlement' : 'an entitlement');
  const tail = ` in application ${c.applicationName}.`;
  switch (c.type) {
    case 'entitlement-granted':
      return `${acc} was granted ${ent(false)}${tail}`;
    case 'entitlement-revoked':
      return `${acc} had ${ent(false)} revoked${tail}`;
    case 'entitlement-created':
      return `${ent(true)} was created${tail}`;
    case 'account-created':
      return `${acc} was created${tail}`;
    case 'account-disabled':
      return `${acc} was disabled${tail}`;
    default:
      return `${acc} had ${oobChangeSummary(c)} changed${tail}`;
  }
}

/** What changed in a few words: the attribute and its values, or the entitlement. */
export function oobChangeSummary(c: OobChange): string {
  if (c.type === 'attribute-changed')
    return c.attributes.length === 1
      ? `${c.attributes[0].label}: ${c.attributes[0].from ?? 'Not Set'} → ${c.attributes[0].to ?? 'Not Set'}`
      : c.attributes.map((a) => a.label).join(', ');
  if (c.type === 'entitlement-granted' || c.type === 'entitlement-revoked') return c.entitlementName ?? '';
  return '';
}


/**
 * The resource a change is about, as a table cell: an icon tile (person or key) and the name,
 * tagged Account or Entitlement, so mixed kinds in one column never read alike.
 */
export function OobResourceCell({ change: c }: { change: OobChange }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar size="xs" kind="entity" name={c.accountName ?? c.entitlementName ?? ''} icon={c.accountName ? <Person /> : <Key />} />
      <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{c.accountName ?? c.entitlementName}</span>
      {c.accountName ? <StatusChip intent="info" dot={false} label="Account" /> : <StatusChip intent="caution" dot={false} label="Entitlement" />}
    </span>
  );
}

/** The change type as a table cell, with the full sentence in a dark tooltip. */
export function OobChangeCell({ change: c }: { change: OobChange }) {
  const label = oobTypeMeta(c.type).changeLabel;
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="truncate text-body-sm text-text-primary">{label}</span>
      <InfoTip label={`About this ${label.toLowerCase()}`} content={oobSentence(c)} />
    </span>
  );
}

export const OOB_STATUS_INTENT: Record<OobStatus, StatusIntent> = {
  open: 'warning',
  accepted: 'success',
  reverting: 'info',
  reverted: 'success',
  'revert-failed': 'danger',
};

export const OobStatusChip = defineStatusChip<OobStatus>({
  open: { label: OOB_STATUS_LABEL.open, intent: OOB_STATUS_INTENT.open },
  accepted: { label: OOB_STATUS_LABEL.accepted, intent: OOB_STATUS_INTENT.accepted },
  reverting: { label: OOB_STATUS_LABEL.reverting, intent: OOB_STATUS_INTENT.reverting },
  reverted: { label: OOB_STATUS_LABEL.reverted, intent: OOB_STATUS_INTENT.reverted },
  'revert-failed': { label: OOB_STATUS_LABEL['revert-failed'], intent: OOB_STATUS_INTENT['revert-failed'] },
});

const decisionsFor = (c: OobChange) => OOB_DECISIONS[c.type];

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
/** The same marks as the selection strip's Accept and Revert, so a decision reads the same everywhere. */
const DECISION_ICON: Record<OobDecision, React.ReactNode> = {
  accept: <CheckCircleOutlineOutlined sx={{ fontSize: 18 }} />,
  revert: <UndoOutlined sx={{ fontSize: 18 }} />,
  disable: <BlockOutlined sx={{ fontSize: 18 }} />,
  delete: <DeleteOutlineOutlined sx={{ fontSize: 18 }} />,
};

export function OutOfBandResolveDrawer({
  open,
  changes,
  onClose,
  onResolve,
  onRetry,
  hasNext = false,
}: {
  open: boolean;
  changes: OobChange[];
  onClose: () => void;
  /** `next`: the reviewer chose Submit & Next, so the list opens its next pending change. */
  onResolve: (ids: string[], input: OobResolveInput, next?: boolean) => void;
  /** Another pending change follows this one in the list: offers Submit & Next. */
  hasNext?: boolean;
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
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [resolvedTab, setResolvedTab] = React.useState<'decision' | 'details'>('decision');
  // Each change opens on its Decision tab.
  const firstId = changes[0]?.id;
  React.useEffect(() => {
    setResolvedTab('decision');
    setDetailsOpen(false);
  }, [firstId, open]);
  const [bulkNoteOpen, setBulkNoteOpen] = React.useState(false);
  const [bulkNote, setBulkNote] = React.useState('');
  // Bulk: a decision and a justification per change, set row by row or for the ticked rows.
  const [rowDecisions, setRowDecisions] = React.useState<Record<string, OobDecision>>({});
  const [rowNotes, setRowNotes] = React.useState<Record<string, string>>({});
  const [rowSelected, setRowSelected] = React.useState<string[]>([]);
  const [bulkQuery, setBulkQuery] = React.useState('');
  const [bulkFilters, setBulkFilters] = React.useState<FilterSelection>({});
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
  // The same two views as linking from an account list: Potential Matches, then everyone.
  const linkViews = React.useMemo(
    () => (linkOpen && single ? userIdentityLinkViews({ accountName: single.accountName ?? '', email: single.accountEmail ?? '' }, people) : { rows: [], views: [] }),
    [linkOpen, single, people],
  );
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

  const submit = (next = false) => {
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
        next,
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
      next,
    );
  };


  const title = bulk ? (
    `Resolve ${changes.length} Inbound Changes`
  ) : (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      {/* The task, not the change: the summary card below already says what changed. */}
      {readOnly ? 'Inbound Change' : 'Resolve Inbound Change'}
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

  // A new account: whether IGA already knows its owner, said as what it means for Accept.
  const identityNote =
    single?.type === 'account-created' && ctx && !readOnly ? (
      ctx.identityMatch ? (
        <InfoBanner
          tone="info"
          title={`Matches User Identity ${ctx.identityMatch.name}`}
          description={`Their email ${ctx.identityMatch.email} matches the account name. Accepting links the account to them; you can change this below.`}
        />
      ) : (
        <InfoBanner
          tone="warning"
          title="No Matching User Identity"
          description={`No user identity matches ${single.accountName ?? 'this account'}. If you accept, link one below, or the account is kept as an orphan account.`}
        />
      )
    ) : null;

  /* ---------------------------------------------------------------- impact */

  const impactRows: React.ReactNode[] = [];
  if (single && ctx) {
    // Only what changes the decision: SoD policies the change touches. Nothing to say, no row.
    if ((single.type === 'entitlement-granted' || single.type === 'entitlement-revoked') && ctx.sodPolicies.length)
      impactRows.push(<InfoRow key="sod" icon={infoIcon.policy} label="SoD Policies" valueWrap value={ctx.sodPolicies.join(', ')} />);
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
  }
  const impact = impactRows.length ? (
    <Section title="Impact" boxed>
      <div className="px-4">
        <InfoRowGroup>{impactRows}</InfoRowGroup>
      </div>
    </Section>
  ) : null;

  /* ---------------------------------------------------------------- details */

  // Two balanced columns, the left taking the extra row when the count is odd.
  const appRow = single ? listApplications().find((a) => a.id === single.applicationId) : undefined;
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
        single.entitlementName ? (
          <InfoRow key="entitlement" icon={infoIcon.entitlement} label="Entitlement" value={<IdentityCell compact kind="entity" name={single.entitlementName} />} />
        ) : null,
        <InfoRow
          key="app"
          icon={infoIcon.application}
          label="Application"
          value={
            // The app's hover card beside its name, as elsewhere in the product.
            <span className="flex min-w-0 items-center gap-1.5">
              <ApplicationCell id={single.applicationId} name={single.applicationName} />
              {appRow ? <ApplicationTip app={appRow} /> : null}
            </span>
          }
        />,
        <InfoRow key="detected" icon={infoIcon.created} label="Detected" value={formatDateTime(single.detectedAt)} />,
        single.syncRun ? <InfoRow key="sync" icon={infoIcon.trigger} label="Detected By" value={`${single.syncRun.event} Sync`} /> : null,
      ].filter(Boolean)
    : [];
  // Summary sentence: says what happened, every name saying what it is ("Account bob.smith was
  // granted entitlement Tenant Admin in application X"). Names are strong, the joining words
  // regular weight in the same ink (not grey, so the sentence reads as one line).
  const headline = (c: OobChange): React.ReactNode => {
    const n = (v: React.ReactNode) => <span className="font-emphasis">{v}</span>;
    const acc = c.accountName ? <>Account {n(c.accountName)}</> : <>An account</>;
    const ent = (lead: boolean) =>
      c.entitlementName ? <>{lead ? 'Entitlement' : 'entitlement'} {n(c.entitlementName)}</> : <>{lead ? 'An entitlement' : 'an entitlement'}</>;
    const tail = <> in application {n(c.applicationName)}</>;
    switch (c.type) {
      case 'entitlement-granted':
        return <>{acc} was granted {ent(false)}{tail}</>;
      case 'entitlement-revoked':
        return <>{acc} had {ent(false)} revoked{tail}</>;
      case 'entitlement-created':
        return <>{ent(true)} was created{tail}</>;
      case 'account-created':
        return <>{acc} was created{tail}</>;
      case 'account-disabled':
        return <>{acc} was disabled{tail}</>;
      default:
        return <>{acc} had {n(changeDetails(c))} changed{tail}</>;
    }
  };
  // Show Details opens the whole record, in two balanced columns.
  const moreRows = detailRows;
  const moreHalf = Math.ceil(moreRows.length / 2);
  const details = single ? (
    // One card: the sentence and its meta line, the toggle on the right; the extra properties
    // open inside the same card under a rule.
    <Section title="Change Summary" boxed>
      <div className="flex items-start justify-between gap-4 px-4 py-3">
        <div className="min-w-0">
          <p className="text-body text-text-primary">{headline(single)}</p>
          <p className="mt-1 text-caption text-text-secondary">
            {single.syncRun ? `Found by ${single.syncRun.event} Sync` : 'Found by a sync'} · {formatDateTime(single.detectedAt)}
          </p>
        </div>
        {moreRows.length > 0 ? (
          // Never wraps: the story beside it takes the narrower width.
          <span className="shrink-0 whitespace-nowrap">
            <TextAction
            expanded={detailsOpen}
            onClick={() => setDetailsOpen(!detailsOpen)}
            iconPosition="end"
            icon={<ExpandMoreOutlined className={`transition-transform ${detailsOpen ? 'rotate-180' : ''}`} />}
          >
            {detailsOpen ? 'Hide Details' : 'Show Details'}
            </TextAction>
          </span>
        ) : null}
      </div>
      {detailsOpen ? (
        // Rows that hold an avatar are 6px taller than plain text rows; one row height for both
        // columns keeps their dividers level across the card.
        <div className="grid items-start gap-x-8 border-t border-border px-4 md:grid-cols-2 [&_[role=row]]:min-h-[49px]">
          <InfoRowGroup>{moreRows.slice(0, moreHalf)}</InfoRowGroup>
          <InfoRowGroup>{moreRows.slice(moreHalf)}</InfoRowGroup>
        </div>
      ) : null}
    </Section>
  ) : null;

  /* ---------------------------------------------------------------- bulk table */

  /** The decision that undoes a change: Revert where the type has it, else Delete. */
  const undoOf = (c: OobChange): OobDecision => (decisionsFor(c).some((o) => o.id === 'revert') ? 'revert' : 'delete');
  const bulkColumns: Column<OobChange>[] = [
    {
      id: 'subject',
      header: 'Affected Resource',
      width: 300,
      // The resource the change is about, tagged with its kind so an account and an
      // entitlement never read alike.
      render: (c) => <OobResourceCell change={c} />,
    },
    {
      id: 'change',
      header: 'Change',
      width: 220,
      render: (c) => <OobChangeCell change={c} />,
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
          options={decisionsFor(c).map((o) => ({ value: o.id, label: o.label, icon: DECISION_ICON[o.id] }))}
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
  // Search and filter narrow the rows shown; decisions stay on every change, shown or not.
  const bulkTypes = bulkFilters.type ?? [];
  const bulkDecided = bulkFilters.decision ?? [];
  const bulkQ = bulkQuery.trim().toLowerCase();
  const bulkRows = changes
    .filter((c) => bulkTypes.length === 0 || bulkTypes.includes(c.type))
    .filter((c) => bulkDecided.length === 0 || bulkDecided.includes(rowDecisions[c.id] ? (rowDecisions[c.id] === 'accept' ? 'accept' : 'undo') : 'none'))
    .filter(
      (c) =>
        !bulkQ ||
        [c.accountName, c.entitlementName, oobTypeMeta(c.type).changeLabel, ...c.attributes.map((a) => a.label)].some((v) => v?.toLowerCase().includes(bulkQ)),
    );
  const bulkFilterGroups: FilterGroup[] = [
    {
      id: 'type',
      label: 'Change',
      options: Array.from(new Set(changes.map((c) => c.type))).map((t) => ({ id: t, label: oobTypeMeta(t).changeLabel })),
    },
    {
      id: 'decision',
      label: 'Decision',
      options: [
        { id: 'none', label: 'Not Decided' },
        { id: 'accept', label: 'Accept' },
        { id: 'undo', label: 'Revert' },
      ],
    },
  ];
  // The table fills the drawer body (basis 0, grow) and scrolls inside, so its footer stays
  // pinned above the drawer's buttons; the 320px floor keeps it usable on a short screen.
  const bulkTable = bulk ? (
    <div className="flex min-h-[320px] flex-1 basis-0 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            aria-label="Search selected changes"
            placeholder="Search by account, entitlement or attribute"
            value={bulkQuery}
            onChange={(e) => setBulkQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <FilterPopover groups={bulkFilterGroups} value={bulkFilters} onApply={setBulkFilters} />
      </div>
      {bulkReverts > 0 || bulkAcceptedAccounts ? (
        <div className="mb-3 shrink-0 space-y-2">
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
        rows={bulkRows}
        fillHeight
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
    </div>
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

  // A resolved attribute change, read-only: one row per attribute with the decision it got.
  type DiffRow = { id: string; label: string; from: string | null; to: string | null };
  const diffRows: DiffRow[] = attributeSingle ? single!.attributes.map((a) => ({ id: a.attribute, label: a.label, from: a.from, to: a.to })) : [];
  const empty = (label = 'Not Set') => <span className="text-text-tertiary">{label}</span>;
  const resolvedAs = (id: string) => single?.resolution?.attributeDecisions?.[id];
  const diffColumns: Column<DiffRow>[] = [
    { id: 'label', header: 'Attribute', width: readOnly ? '24%' : 150, wrap: true, render: (d) => <span className="text-body-sm-medium text-text-primary">{d.label}</span> },
    { id: 'from', header: 'Previous Value', width: readOnly ? undefined : 140, wrap: true, render: (d) => (d.from ? <span className="text-text-secondary [overflow-wrap:anywhere]">{d.from}</span> : empty()) },
    { id: 'to', header: 'Current Value', width: readOnly ? undefined : 140, wrap: true, render: (d) => (d.to ? <span className="text-body-sm-medium text-text-primary [overflow-wrap:anywhere]">{d.to}</span> : empty()) },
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
      <Section title={`Changed Attributes (${single!.attributes.length})`}>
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
      </Section>
    ) : null;

  // Only attribute changes get a table: any other change is one value, already told by the
  // Change Summary sentence above.
  const whatChanged = single && attributeSingle && readOnly ? (
    <Section title={attributeSingle ? `Changed Attributes (${single.attributes.length})` : 'Detected Change'}>
      <DataTable<DiffRow>
        layout="fixed"
        columns={diffColumns}
        rows={diffRows}
        paginated={diffRows.length > 10}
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
    </Section>
  ) : null;

  /* ---------------------------------------------------------------- decision (open) */

  const hasCreated = changes.some((c) => c.type === 'account-created');

  // One change, one decision: a grey decision panel as in access reviews, linking an accepted
  // account when that applies, then why.
  const decisionForm = (
    <div className="space-y-4 rounded-xl bg-subtle p-4">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-2 p-0 text-body-sm-strong text-text-primary">
          Decision <span className="text-danger">*</span>
        </legend>
        <div role="radiogroup" aria-label="Decision" className="flex flex-wrap items-center gap-5">
          {options.map((o) => (
            <Radio key={o.id} checked={decision === o.id} onChange={() => setDecision(o.id)} label={o.label} />
          ))}
        </div>
        {triedSubmit && !decision ? <p className="mt-1.5 text-caption text-danger">Choose a decision</p> : null}
      </fieldset>
      {single?.type === 'account-created' && decision === 'accept' ? (
        <div>
          <p className="mb-1.5 text-body-sm-strong text-text-primary">Link to User Identity</p>
          <ChipPicker
            items={identity ? [identity] : []}
            addLabel="Link User Identity"
            editLabel={`Linked user identity: ${identity?.name ?? ''}. Edit.`}
            onClick={() => setLinkOpen(true)}
          />
        </div>
      ) : null}

      {bulk && hasCreated && decision === 'accept' ? (
        <InfoBanner
          tone="info"
          description="Accepted accounts are kept as orphan accounts. Link each one to a user identity from Application Resources."
        />
      ) : null}


      <TextArea
        label="Justification"
        required
        rows={3}
        placeholder="Enter the reason e.g. Approved through change ticket CHG-2041"
        error={triedSubmit && !justification.trim() ? 'Enter a justification' : undefined}
        value={justification}
        onChange={(e) => setJustification(e.target.value.slice(0, JUSTIFICATION_MAX))}
      />
    </div>
  );

  /* ---------------------------------------------------------------- decision (resolved) */

  const r = single?.resolution;
  const resolvedCard =
    single && r ? (
      // Untitled: the Decision tab above names it.
      <Section boxed>
        <div className="px-4">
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
            <InfoRow
              icon={infoIcon.outcome}
              label="Decision"
              value={<StatusChip intent={r.decision === 'accept' ? 'success' : 'neutral'} dot={false} label={decisionLabel(single.type, r.decision)} />}
            />
            {r.linkedIdentity ? <InfoRow icon={infoIcon.link} label="Linked To" value={r.linkedIdentity.name} /> : null}
            <InfoRow
              icon={infoIcon.person}
              label="Decided By"
              value={
                r.by === AUTO_APPROVER ? (
                  // Not a person: the Review Inbound Changes setting accepted it, so say so plainly.
                  <StatusChip intent="info" dot={false} icon={<AutoModeOutlined />} label="Auto" />
                ) : (
                  <span className="flex min-w-0 items-center gap-2">
                    <IdentityCell compact name={r.by} />
                    {r.bulk ? <span className="shrink-0 text-caption text-text-secondary">In a bulk decision</span> : null}
                  </span>
                )
              }
            />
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
        </div>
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
      {/* Working through a queue: moving on is the main path, so Submit & Next is primary. */}
      {!bulk && hasNext ? (
        <>
          <Button variant="secondary" disabled={!complete} onClick={() => submit()}>
            Submit
          </Button>
          <Button disabled={!complete} onClick={() => submit(true)}>
            Submit &amp; Next
          </Button>
        </>
      ) : (
        <Button disabled={!complete} onClick={() => submit()}>
          Submit
        </Button>
      )}
    </div>
  );

  return (
    <>
      <Drawer open={open} onClose={onClose} width={!readOnly && bulk ? 1120 : !readOnly && attributeSingle ? 960 : 720} icon={<DifferenceOutlined />} title={title} subtitle={subtitle} footer={footer}>
        {readOnly && resolvedCard ? (
          // A decided change: Decision first (the outcome is what a reader opens it for), the
          // change record second. Inside a drawer, so the compact segmented control, not Tabs.
          <>
            <SegmentedControl
              variant="compact"
              ariaLabel="Resolved change section"
              value={resolvedTab}
              onChange={setResolvedTab}
              options={[
                { value: 'decision', label: 'Decision' },
                { value: 'details', label: 'Details' },
              ]}
            />
            {resolvedTab === 'decision' ? (
              resolvedCard
            ) : (
              // No Impact here: it weighs a decision still to be made, and this one is made.
              <>
                {details}
                {evidence}
                {whatChanged}
              </>
            )}
          </>
        ) : (
          <>
            {details}
            {bulkTable}
            {evidence}
            {identityNote}
            {impact}
            {whatChanged}
            {attributeDecisions}
            {readOnly ? resolvedCard : attributeSingle || bulk ? null : decisionForm}
          </>
        )}
      </Drawer>

      <Modal
        open={bulkNoteOpen}
        onClose={() => setBulkNoteOpen(false)}
        width={520}
        icon={<EditNoteOutlined />}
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
        subtitle={single?.accountName ? `Choose the user identity that owns ${single.accountName}. An account belongs to one user identity.` : undefined}
        icon={<PersonSearchOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="User Identity"
        descriptionHeader="Email"
        descriptionPlacement="below-name"
        avatarKind="person"
        entity="user identity"
        entityPlural="user identities"
        selectionMode="single"
        confirmLabel="Link"
        rows={linkViews.rows}
        views={linkViews.views}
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
