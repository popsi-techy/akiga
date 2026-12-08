'use client';

import * as React from 'react';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import {
  Button,
  ChipPicker,
  Drawer,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Radio,
  StatusChip,
  TextArea,
  ValueChange,
  type StatusChipProps,
} from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { infoIcon } from './infoIcons';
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
 * Resolve Out-of-Band Change — one layout for every change type: what it is (summary), what
 * changed (before → after), the decision, and why. With several changes selected the same drawer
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
  const [justification, setJustification] = React.useState('');
  const [identity, setIdentity] = React.useState<{ id: string; name: string } | null>(null);
  const [linkOpen, setLinkOpen] = React.useState(false);
  const [triedSubmit, setTriedSubmit] = React.useState(false);

  const key = changes.map((c) => c.id).join(',');
  React.useEffect(() => {
    setDecision(null);
    setAttrDecisions({});
    setJustification('');
    setIdentity(null);
    setTriedSubmit(false);
  }, [key, open]);

  const people = React.useMemo(() => (linkOpen ? listUserIdentities().filter((u) => u.status === 'active') : []), [linkOpen]);

  if (changes.length === 0) return null;

  const options = bulk ? sharedDecisions(changes.map((c) => c.type)) : decisionsFor(single!);
  const attributeSingle = single?.type === 'attribute-changed';
  const decided = attributeSingle ? single!.attributes.every((a) => attrDecisions[a.attribute]) : decision !== null;
  const complete = decided && justification.trim().length > 0;
  const reverts = attributeSingle ? Object.values(attrDecisions).includes('revert') : decision !== null && decision !== 'accept';

  const submit = () => {
    setTriedSubmit(true);
    if (!complete) return;
    onResolve(
      changes.map((c) => c.id),
      {
        decision: attributeSingle ? (reverts ? 'revert' : 'accept') : decision!,
        justification,
        attributeDecisions: attributeSingle ? attrDecisions : undefined,
        linkedIdentityId: identity?.id,
      },
    );
  };

  const typeLabel = single ? oobTypeMeta(single.type).changeLabel : '';
  const title = bulk ? `Resolve ${changes.length} Out-of-Band Changes` : readOnly ? typeLabel : `Resolve ${typeLabel}`;
  const subtitle = bulk
    ? 'One decision and one justification for every selected change.'
    : single!.accountName
      ? `${single!.accountName} · ${single!.applicationName}`
      : `${single!.entitlementName} · ${single!.applicationName}`;

  /* ---------------------------------------------------------------- summary */

  const summary = single ? (
    <Section title="Summary" inset>
      <InfoRowGroup>
        <InfoRow icon={infoIcon.status} label="Change" value={typeLabel} />
        {single.accountName ? (
          <InfoRow
            icon={infoIcon.account}
            label="Account"
            valueWrap
            value={
              <span>
                {single.accountName}
                {single.accountEmail ? <span className="block text-caption text-text-secondary">{single.accountEmail}</span> : null}
              </span>
            }
          />
        ) : null}
        {single.type !== 'entitlement-created' ? (
          <InfoRow
            icon={infoIcon.person}
            label="User Identity"
            value={single.identityName ?? <span className="text-text-tertiary">Not Linked</span>}
          />
        ) : null}
        {single.entitlementName ? (
          <InfoRow
            icon={infoIcon.entitlement}
            label="Entitlement"
            valueWrap
            value={
              <span>
                {single.entitlementName}
                {single.entitlementDescription ? (
                  <span className="block text-caption text-text-secondary">{single.entitlementDescription}</span>
                ) : null}
              </span>
            }
          />
        ) : null}
        <InfoRow icon={infoIcon.created} label="Detected At" value={formatDateTime(single.detectedAt)} />
        {single.syncRun ? (
          <InfoRow icon={infoIcon.sync} label="Found By" value={`${single.syncRun.event} · ${formatDateTime(single.syncRun.at)}`} />
        ) : null}
      </InfoRowGroup>
    </Section>
  ) : (
    <Section title={`Selected Changes (${changes.length})`}>
      <ul className="ds-scroll max-h-64 divide-y divide-border-subtle overflow-y-auto">
        {changes.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-2.5">
            <span className="min-w-0 truncate text-body-sm text-text-primary">{c.accountName ?? c.entitlementName}</span>
            <span className="shrink-0 text-body-sm text-text-secondary">{oobTypeMeta(c.type).changeLabel}</span>
          </li>
        ))}
      </ul>
    </Section>
  );

  /* ---------------------------------------------------------------- what changed */

  const attributeRow = (a: OobChange['attributes'][number]) => {
    const resolvedAs = single?.resolution?.attributeDecisions?.[a.attribute];
    return (
      <li key={a.attribute} className="grid grid-cols-[8.5rem_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3">
        <span className="text-body-sm text-text-secondary">{a.label}</span>
        <ValueChange from={a.from} to={a.to} />
        {readOnly ? (
          resolvedAs ? (
            <StatusChip intent={resolvedAs === 'accept' ? 'success' : 'neutral'} dot={false} label={resolvedAs === 'accept' ? 'Accepted' : 'Reverted'} />
          ) : null
        ) : (
          <div role="radiogroup" aria-label={`Decision for ${a.label}`} className="flex items-center gap-4">
            <Radio checked={attrDecisions[a.attribute] === 'accept'} onChange={() => setAttrDecisions({ ...attrDecisions, [a.attribute]: 'accept' })} label="Accept" />
            <Radio checked={attrDecisions[a.attribute] === 'revert'} onChange={() => setAttrDecisions({ ...attrDecisions, [a.attribute]: 'revert' })} label="Revert" />
          </div>
        )}
      </li>
    );
  };

  const applyAll = (d: 'accept' | 'revert') =>
    setAttrDecisions(Object.fromEntries(single!.attributes.map((a) => [a.attribute, d])));

  const whatChanged = single ? (
    <Section
      title="What Changed"
      action={
        attributeSingle && !readOnly && single.attributes.length > 1 ? (
          <div className="flex items-center gap-1">
            <Button variant="tertiary" size="sm" onClick={() => applyAll('accept')}>
              Accept All
            </Button>
            <Button variant="tertiary" size="sm" onClick={() => applyAll('revert')}>
              Revert All
            </Button>
          </div>
        ) : undefined
      }
    >
      {attributeSingle ? (
        <ul className="divide-y divide-border-subtle">{single.attributes.map(attributeRow)}</ul>
      ) : (
        (() => {
          const p = changePair(single);
          return (
            <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-4 px-4 py-3">
              <span className="truncate text-body-sm text-text-secondary">{p.label}</span>
              <ValueChange from={p.from} to={p.to} emptyLabel={p.emptyLabel} />
            </div>
          );
        })()
      )}
    </Section>
  ) : null;

  /* ---------------------------------------------------------------- decision (open) */

  const chosen = options.find((o) => o.id === decision);
  const hasCreated = changes.some((c) => c.type === 'account-created');
  const operation = single && decision && decision !== 'accept' ? revertOperation(single.type, decision) : null;

  const decisionForm = (
    <div className="space-y-5 rounded-xl bg-subtle p-4">
      {attributeSingle ? (
        <p className="text-body-sm text-text-secondary">
          Choose Accept or Revert for each attribute above.{' '}
          {decided ? (reverts ? 'Reverted attributes are set back in the application through a provisioning task.' : 'IGA takes every new value.') : null}
        </p>
      ) : (
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-2 p-0 text-body-sm-strong text-text-primary">
            Decision <span className="text-danger">*</span>
          </legend>
          <div className="flex flex-wrap items-center gap-5">
            {options.map((o) => (
              <Radio key={o.id} checked={decision === o.id} onChange={() => setDecision(o.id)} label={o.label} />
            ))}
          </div>
          {chosen ? <p className="mt-2 text-caption text-text-secondary">{chosen.description}</p> : null}
          {triedSubmit && !decision ? <p className="mt-2 text-caption text-danger">Choose a decision</p> : null}
        </fieldset>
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

      {reverts && (operation || bulk) ? (
        <InfoBanner
          tone="info"
          description={
            bulk
              ? 'Each change is undone through its own provisioning task. Follow them in Provisioning Tasks.'
              : `Creates a provisioning task: ${operation} in ${single!.applicationName}. The change shows as Reverting until it finishes.`
          }
        />
      ) : null}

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
    </div>
  );

  /* ---------------------------------------------------------------- decision (resolved) */

  const r = single?.resolution;
  const resolvedCard =
    single && r ? (
      <Section title="Decision" inset action={<OobStatusChip status={single.status} />}>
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
          <InfoRow icon={infoIcon.subject} label="Justification" valueWrap value={r.justification} />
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
      <Drawer open={open} onClose={onClose} width={640} icon={<DifferenceOutlined />} title={title} subtitle={subtitle} footer={footer}>
        <div className="space-y-5">
          {summary}
          {whatChanged}
          {readOnly ? resolvedCard : decisionForm}
        </div>
      </Drawer>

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
