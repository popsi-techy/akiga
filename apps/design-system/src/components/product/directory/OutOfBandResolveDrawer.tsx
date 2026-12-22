'use client';

import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import * as React from 'react';
import AutoModeOutlined from '@mui/icons-material/AutoModeOutlined';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import HighlightOffOutlined from '@mui/icons-material/HighlightOffOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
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
  StatusSummary,
  CopyValue,
  TextAction,
} from '@ds/components';
import { SodViolationsDrawer } from '@/components/product/access-requests/RequestSodViolations';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { ApplicationCell } from './appResources';
import { WithRecordTip, IdentityTipFor, AccountTipFor, EntitlementTipFor, ApplicationTipFor } from './RecordTips';
import { listObjectSyncRuns } from '@/data/reconciliation';
import { userIdentityLinkViews } from './LinkUserIdentity';
import { infoIcon } from './infoIcons';
import { oobContext } from '@/data/out-of-band-context';
import { listUserIdentities } from '@/data/directory';
import {
  AUTO_APPROVER,
  OOB_DECISIONS,
  OOB_STATUS_LABEL,
  decisionLabel,
  oobReference,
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
  initialDecision,
  showIgaRecord = true,
  locked,
}: {
  /**
   * An open change the reader cannot decide yet (a team's change nobody has claimed, or one
   * someone else claimed): a notice on top, and the footer offers only `action` (Claim).
   */
  locked?: { notice: React.ReactNode; action?: React.ReactNode };
  open: boolean;
  changes: OobChange[];
  /**
   * Shows the matching access request or provisioning task. Off for a reviewer, who cannot open
   * the request and would not know what it refers to.
   */
  showIgaRecord?: boolean;
  onClose: () => void;
  onResolve: (ids: string[], input: OobResolveInput) => void;
  onRetry: (change: OobChange) => void;
  /** Opened from a row's Accept or Revert icon: that decision starts selected; the justification is still asked for. */
  initialDecision?: 'accept' | 'undo';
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
  const [resolvedTab, setResolvedTab] = React.useState<'decision' | 'details'>('decision');
  // Each change opens on its Decision tab.
  const firstId = changes[0]?.id;
  React.useEffect(() => {
    setResolvedTab('decision');
  }, [firstId, open]);
  const [bulkNoteOpen, setBulkNoteOpen] = React.useState(false);
  const [sodOpen, setSodOpen] = React.useState(false);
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
  // One change, one decision: chosen from the footer, confirmed in a modal with its justification.
  const [decisionModal, setDecisionModal] = React.useState<OobDecision | null>(null);
  // Opened from a row's Accept or Revert icon: the modal stands alone, with no drawer behind it.
  const [modalOnly, setModalOnly] = React.useState(false);

  const key = changes.map((c) => c.id).join(',');
  React.useEffect(() => {
    const one = changes.length === 1 ? changes[0] : null;
    // Revert where the type has it, else Delete (a created item is reverted by deleting it).
    const undo: OobDecision | null = one ? (OOB_DECISIONS[one.type].some((o) => o.id === 'revert') ? 'revert' : 'delete') : null;
    const start: OobDecision | null = one && initialDecision ? (initialDecision === 'accept' ? 'accept' : undo) : null;
    setDecision(one?.type === 'attribute-changed' ? null : start);
    // A row's Accept or Revert icon goes straight to that decision's modal, without the drawer.
    const direct = Boolean(one && one.status === 'open' && one.type !== 'attribute-changed' && start);
    setDecisionModal(direct ? start : null);
    setModalOnly(direct);
    setAttrDecisions(
      one?.type === 'attribute-changed' && initialDecision
        ? Object.fromEntries(one.attributes.map((a) => [a.attribute, initialDecision === 'accept' ? 'accept' : 'revert']))
        : {},
    );
    setAttrSelected([]);
    setJustification('');
    setAttrJustifications({});
    setRowDecisions({});
    setRowNotes({});
    setRowSelected([]);
    setOneForAll(false);
    setIdentity(null);
    setTriedSubmit(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens on a new selection only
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
  // A single change with one decision: the decision moves to the footer and a modal (as on a provisioning task).
  const simple = Boolean(single) && !attributeSingle && !readOnly;
  const undoOption = single ? decisionsFor(single).find((o) => o.id !== 'accept') : undefined;
  const acceptOption = single ? decisionsFor(single).find((o) => o.id === 'accept') : undefined;
  const chooseDecision = (d: OobDecision) => {
    setDecision(d);
    setTriedSubmit(false);
    setDecisionModal(d);
  };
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


  const title = bulk ? (
    `Resolve ${changes.length} Out-of-Band Changes`
  ) : (
    // The job, not the record (ADR-0088): the status sits in the Status section below.
    readOnly ? (single!.status === 'revert-failed' ? 'Resolve Failed Revert' : 'Review Out-of-Band Change') : 'Resolve Out-of-Band Change'
  );
  // What the drawer is for, never data (ADR-0047).
  const subtitle = bulk
    ? 'Decide whether IGA keeps each change or sets it back in the application.'
    : readOnly
      ? single!.status === 'revert-failed'
        ? `The revert did not go through in ${single!.applicationName}. Retry it, or undo the change there manually.`
        : `See the decision recorded for this change in ${single!.applicationName} and what it set in motion.`
      : `Decide whether IGA keeps this change or sets it back in ${single!.applicationName}, then add a justification.`;

  /* ---------------------------------------------------------------- summary */

  /* ---------------------------------------------------------------- IGA record */

  const rec = showIgaRecord ? (ctx?.igaRecord ?? null) : null;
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

  // A grant that completes a conflicting set: accepting it breaks an SoD policy. Warned, not blocked.
  const sodNote =
    single?.type === 'entitlement-granted' && ctx?.sodViolations.length && !readOnly ? (
      <InfoBanner
        tone="danger"
        layout="stacked"
        icon={GppMaybeOutlined}
        title={`SoD Policy Violations (${ctx.sodViolations.length})`}
        description={`Accepting this change breaks ${ctx.sodViolations.length === 1 ? '1 SoD policy' : `${ctx.sodViolations.length} SoD policies`}. You can still accept it.`}
        details={
          <div className="pt-1.5">
            <TextAction onClick={() => setSodOpen(true)}>View Violations</TextAction>
          </div>
        }
      />
    ) : null;

  // A new account: whether IGA already knows its owner, said as what it means for Accept.
  const identityNote =
    single?.type === 'account-created' && ctx && !readOnly ? (
      ctx.identityMatch ? (
        <InfoBanner
          tone="info"
          title={`Matches User Identity ${ctx.identityMatch.name}`}
          description={`Their email ${ctx.identityMatch.email} matches the account name. Accepting links the account to them; you can change this when you accept.`}
        />
      ) : (
        <InfoBanner
          tone="warning"
          title="No Matching User Identity"
          description={`No user identity matches ${single.accountName ?? 'this account'}. If you accept, link one then, or the account is kept as an orphan account.`}
        />
      )
    ) : null;

  /* ---------------------------------------------------------------- impact */

  const impactRows: React.ReactNode[] = [];
  if (single && ctx) {
    // Only what changes the decision. SoD shows as a violation banner, and only when one is broken.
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

  // Where it stands, as on a provisioning task: the time it last moved, the status, and what explains it.
  const status = single ? (
    <StatusSummary at={formatDateTime(single.resolution?.at ?? single.detectedAt)} status={<OobStatusChip status={single.status} />}>
      {/* What IGA already knows about this change sits with its status, as a provisioning task's reason does. */}
      {evidence}
      {sodNote}
      {identityNote}
      {single.status === 'revert-failed' && single.task?.reason ? (
        <InfoBanner tone="danger" layout="stacked" title="Revert Failed" description={single.task.reason} />
      ) : null}
      {single.status === 'reverting' ? (
        <p className="flex items-center gap-1.5 text-body-sm text-text-secondary">
          <SyncOutlined sx={{ fontSize: 16 }} className="animate-spin text-icon" aria-hidden />
          The connector is undoing the change in {single.applicationName}.
        </p>
      ) : null}
    </StatusSummary>
  ) : null;
  // The record in the provisioning task's order: what changed, on what, for whom, then how it was found.
  // What the change acted on comes right after the Task: the entitlement, or the account itself
  // when the change is to the account (created, disabled, an attribute changed).
  const accountFirst = Boolean(single?.accountName) && !!single && oobTypeMeta(single.type).subject === 'account';
  const accountRow = single?.accountName ? (
    <InfoRow
      icon={infoIcon.account}
      label="Account"
      value={
        <WithRecordTip tip={<AccountTipFor id={single.accountId} name={single.accountName} applicationId={single.applicationId} />}>
          <IdentityCell compact kind="entity" name={single.accountName} />
        </WithRecordTip>
      }
    />
  ) : null;
  const recordRows = single ? (
    <>
          <InfoRow icon={infoIcon.policy} label="Task" value={oobTypeMeta(single.type).changeLabel} />
          {accountFirst ? accountRow : null}
          {single.entitlementName ? (
            <InfoRow
              icon={infoIcon.entitlement}
              label="Entitlement"
              value={
                <WithRecordTip tip={<EntitlementTipFor name={single.entitlementName} applicationId={single.applicationId} />}>
                  <IdentityCell compact kind="entity" name={single.entitlementName} />
                </WithRecordTip>
              }
            />
          ) : null}
          <InfoRow
            icon={infoIcon.application}
            label="Application"
            value={
              <WithRecordTip tip={<ApplicationTipFor id={single.applicationId} />}>
                <ApplicationCell id={single.applicationId} name={single.applicationName} />
              </WithRecordTip>
            }
          />
          {single.type !== 'entitlement-created' ? (
            <InfoRow
              icon={infoIcon.person}
              label="User Identity"
              value={
                single.identityName ? (
                  <WithRecordTip tip={<IdentityTipFor id={single.identityId} name={single.identityName} />}>
                    <IdentityCell compact name={single.identityName} />
                  </WithRecordTip>
                ) : (
                  <span className="text-text-tertiary">Not Linked</span>
                )
              }
            />
          ) : null}
          {single.accountName && !accountFirst ? accountRow : null}
    </>
  ) : null;
  const syncRows = single ? (
    <>
          {/* The same names as the Out-of-Band Changes table and a provisioning task's drawer. */}
          {single.syncRun ? <InfoRow icon={infoIcon.trigger} label="Operation" value={single.syncRun.event} /> : null}
          {/* A sync finds every out-of-band change, so the mode is always Auto. */}
          <InfoRow icon={infoIcon.reviewer} label="Mode" value={<StatusChip intent="info" dot={false} label="Auto" />} />
          <InfoRow icon={infoIcon.created} label="Created At" value={formatDateTime(single.syncRun?.at ?? single.detectedAt)} />
    </>
  ) : null;
  const details = single ? (
    <Section title="Details" boxed>
      {/* An attribute change sits in the wide drawer: what changed on the left, how it was found on the right. */}
      {attributeSingle ? (
        <div className="grid grid-cols-2 items-start gap-x-5 px-4 [&_[role=row]]:min-h-[49px]">
          <InfoRowGroup>
            {recordRows}
          </InfoRowGroup>
          <InfoRowGroup>
            {syncRows}
          </InfoRowGroup>
        </div>
      ) : (
        <div className="px-4">
          <InfoRowGroup>
            {recordRows}
            {syncRows}
          </InfoRowGroup>
        </div>
      )}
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


  // One change, one decision: a grey decision panel as in access reviews, linking an accepted
  // account when that applies, then why.
  // The modal a footer decision opens: what the decision does, the identity link for an accepted
  // account, and the justification. Submit & Next stays for working through a queue.
  const modalOption = decisionModal && single ? decisionsFor(single).find((o) => o.id === decisionModal) : undefined;
  const modalAccept = decisionModal === 'accept';
  // Closing a standalone modal closes the whole flow; over the drawer it only returns to it.
  const closeDecisionModal = () => (modalOnly ? onClose() : setDecisionModal(null));
  const decisionModalEl = simple && single ? (
    <Modal
      open={open && decisionModal !== null}
      onClose={closeDecisionModal}
      width={560}
      icon={modalAccept ? <CheckCircleOutlineOutlined /> : <HighlightOffOutlined />}
      title={modalAccept ? 'Accept Out-of-Band Change' : 'Revert Out-of-Band Change'}
      subtitle={modalOption?.description}
      footer={
        <>
          <Button variant="secondary" onClick={closeDecisionModal}>
            Cancel
          </Button>
          <Button
            variant={modalAccept ? 'primary' : 'danger'}
            startIcon={modalAccept ? <CheckCircleOutlineOutlined /> : <HighlightOffOutlined />}
            disabled={!complete}
            onClick={() => submit()}
          >
            {modalAccept ? 'Accept' : 'Revert'}
          </Button>
        </>
      }
    >
      <>
        {/* What the decision applies to, as on a provisioning task's modal. */}
        <Section title="Basic Details" boxed>
          <div className="px-4">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.policy} label="Task" value={oobTypeMeta(single.type).changeLabel} />
              {single.syncRun ? <InfoRow icon={infoIcon.trigger} label="Operation" value={single.syncRun.event} /> : null}
              {single.entitlementName ? (
                <InfoRow
                  icon={infoIcon.entitlement}
                  label="Entitlement"
                  value={
                    <WithRecordTip tip={<EntitlementTipFor name={single.entitlementName} applicationId={single.applicationId} />}>
                      <IdentityCell compact kind="entity" name={single.entitlementName} />
                    </WithRecordTip>
                  }
                />
              ) : null}
              {/* A grant or revoke acts on an account too, so it names both. */}
              {single.accountName ? accountRow : null}
            </InfoRowGroup>
          </div>
        </Section>
        {single.type === 'account-created' && modalAccept ? (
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
        <TextArea
          label="Justification"
          required
          rows={3}
          placeholder="Enter the reason e.g. Approved through change ticket CHG-2041"
          error={triedSubmit && !justification.trim() ? 'Enter a justification' : undefined}
          value={justification}
          onChange={(e) => setJustification(e.target.value.slice(0, JUSTIFICATION_MAX))}
        />
      </>
    </Modal>
  ) : null;

  /* ---------------------------------------------------------------- decision (resolved) */

  const r = single?.resolution;
  const resolvedCard =
    single && r ? (
      // Untitled: the Decision tab above names it.
      <Section boxed>
        <div className="px-4">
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
                  // Not a person: the Out-of-Band Changes setting accepted it, so say so plainly.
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

  const footer = locked && !readOnly ? (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>
        Close
      </Button>
      {locked.action}
    </div>
  ) : readOnly ? (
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
  ) : simple ? (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>
        Close
      </Button>
      {undoOption ? (
        <Button variant="secondary" startIcon={<HighlightOffOutlined />} onClick={() => chooseDecision(undoOption.id)}>
          Revert
        </Button>
      ) : null}
      {acceptOption ? (
        <Button startIcon={<CheckCircleOutlineOutlined />} onClick={() => chooseDecision('accept')}>
          Accept
        </Button>
      ) : null}
    </div>
  ) : (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button disabled={!complete} onClick={() => submit()}>
        Submit
      </Button>
    </div>
  );

  return (
    <>
      <Drawer open={open && !modalOnly} onClose={onClose} width={!readOnly && bulk ? 1120 : !readOnly && attributeSingle ? 960 : 640} icon={<DifferenceOutlined />} title={single ? <HeaderTitle title={title} reference={oobReference(single)} /> : title} subtitle={subtitle} footer={footer}>
        {locked && !readOnly ? locked.notice : null}
        {readOnly && resolvedCard ? (
          // A decided change: Decision first (the outcome is what a reader opens it for), the
          // change record second. Inside a drawer, so the compact segmented control, not Tabs.
          <>
            {status}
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
            {status}
            {details}
            {bulkTable}
            {impact}
            {whatChanged}
            {attributeDecisions}
            {readOnly ? resolvedCard : null}
          </>
        )}
      </Drawer>
      {decisionModalEl}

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
      {ctx?.sodViolations.length ? (
        <SodViolationsDrawer
          open={sodOpen}
          conflicts={ctx.sodViolations}
          onClose={() => setSodOpen(false)}
          subtitle={`If this change is accepted, ${single?.identityName ?? 'this identity'} would hold access these policies keep apart.`}
          addedLabel="Granted"
        />
      ) : null}
    </>
  );
}

/** The drawer's title with the change's ID beside it, copyable (ADR-0065: an ID in a header). */
function HeaderTitle({ title, reference }: { title: React.ReactNode; reference: string }) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2">
      <span>{title}</span>
      <CopyValue value={reference} label="Reference" textClassName="text-caption text-text-tertiary" />
    </span>
  );
}
