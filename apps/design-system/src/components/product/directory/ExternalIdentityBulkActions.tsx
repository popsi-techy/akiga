'use client';

import * as React from 'react';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import PlayCircleOutlined from '@mui/icons-material/PlayCircleOutlined';
import { Button, DatePicker, Dialog, Drawer, InfoBanner, Menu, Tooltip, useToast } from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { contractLimit, listSponsorCandidates, type UserIdentityRow } from '@/data/directory';
import { assignSponsor, endContract, extendContract, resumeAccess, suspendAccess } from '@/data/external-lifecycle';
import { formatDate } from '@/lib/datetime';

type Open = 'sponsor' | 'extend' | 'suspend' | 'end' | null;

const NO_ROWS: string[] = [];
const count = (n: number) => `${n} external ${n === 1 ? 'identity' : 'identities'}`;

/** "Mei Chen", "Mei Chen and Tomas Blum", or the first three and a count past five. */
function nameList(rows: UserIdentityRow[]) {
  const names = rows.map((r) => r.name);
  if (names.length <= 1) return names[0] ?? '';
  return names.length <= 5
    ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
    : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
}

/**
 * The row actions of External Identities for several people at once, in the table's selection strip.
 *
 * Each action applies only to the selected people it can apply to, by the same states as the row menu,
 * and its label says how many when that is not everyone selected.
 */
export function ExternalIdentityBulkActions({ rows, onDone }: { rows: UserIdentityRow[]; onDone: () => void }) {
  const toast = useToast();
  const [open, setOpen] = React.useState<Open>(null);
  const [date, setDate] = React.useState('');
  const candidates = React.useMemo(() => listSponsorCandidates(), []);

  const live = rows.filter((r) => r.status === 'active' || r.status === 'suspended');
  const active = rows.filter((r) => r.status === 'active');
  const suspended = rows.filter((r) => r.status === 'suspended');

  const finish = (message: string) => {
    setOpen(null);
    toast.success(message);
    onDone();
  };

  // People already at their identity type's maximum length cannot be extended, so they are left out.
  const atMaximum = live.filter((r) => contractLimit(r)?.reached);
  const extendable = live.filter((r) => !contractLimit(r)?.reached);

  // Never earlier than today or the latest end date selected, so nobody's contract is shortened.
  const today = new Date().toISOString().slice(0, 10);
  const latestEnd = extendable.reduce((max, r) => ((r.accessEndsOn ?? '').slice(0, 10) > max ? r.accessEndsOn!.slice(0, 10) : max), '');

  const earliest = latestEnd > today ? latestEnd : today;
  // One date for everyone, so the shortest limit among them applies.
  const cap = extendable.reduce<{ name: string; day: string } | undefined>((min, r) => {
    const day = contractLimit(r)?.latestEnd;
    return day && (!min || day < min.day) ? { name: r.name, day } : min;
  }, undefined);
  const noSharedDate = Boolean(cap && cap.day < earliest);

  const applySponsor = (ids: string[]) => {
    const sponsor = candidates.find((c) => c.id === ids[0]);
    if (!sponsor) return;
    rows.filter((r) => r.sponsorId !== sponsor.id).forEach((r) => assignSponsor(r.id, sponsor.id, !r.sponsorId, sponsor.name));
    const waiting = rows.filter((r) => !r.sponsorId).length;
    finish(
      `${sponsor.name} now sponsors ${count(rows.length)}.${waiting > 0 ? ` ${waiting} ${waiting === 1 ? 'is' : 'are'} waiting on their approval.` : ''}`,
    );
  };

  const labelFor = (label: string, eligible: UserIdentityRow[]) =>
    eligible.length > 0 && eligible.length < rows.length ? `${label} (${eligible.length})` : label;

  const action = (label: string, icon: React.ReactNode, eligible: UserIdentityRow[], onClick: () => void, none: string) => {
    const button = (
      <Button variant="tertiary" size="sm" startIcon={icon} disabled={eligible.length === 0} onClick={onClick}>
        {labelFor(label, eligible)}
      </Button>
    );
    return eligible.length === 0 ? <Tooltip title={none}>{button}</Tooltip> : button;
  };

  return (
    <>
      {action('Assign Sponsor', <PersonAddAltOutlined />, rows, () => setOpen('sponsor'), '')}
      {action('Extend Contract', <EventRepeatOutlined />, extendable, () => {
        setDate('');
        setOpen('extend');
      }, live.length > 0 ? 'Everyone selected has reached the maximum length for their identity type.' : 'Only active or suspended identities have a contract to extend.')}
      {action('Suspend Access', <PauseCircleOutlined />, active, () => setOpen('suspend'), 'Nobody selected has active access.')}
      {/* The rarer two sit in a menu, so the strip stays on one line. */}
      {live.length > 0 ? (
        <Menu
          ariaLabel="More bulk actions"
          items={[
            ...(suspended.length > 0
              ? [
                  {
                    label: labelFor('Resume Access', suspended),
                    icon: <PlayCircleOutlined sx={{ fontSize: 18 }} />,
                    onClick: () => {
                      suspended.forEach((r) => resumeAccess(r.id));
                      finish(`Access is live again for ${count(suspended.length)}.`);
                    },
                  },
                ]
              : []),
            { label: labelFor('End Contract', live), icon: <BlockOutlined sx={{ fontSize: 18 }} />, danger: true, onClick: () => setOpen('end') },
          ]}
        />
      ) : null}

      <TableSelectDrawer
        open={open === 'sponsor'}
        onClose={() => setOpen(null)}
        title="Assign Sponsor"
        subtitle={`The sponsor answers for ${count(rows.length)} and replaces any current sponsor.`}
        icon={<PersonAddAltOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Name"
        descriptionHeader="Email"
        entity="sponsor"
        avatarKind="person"
        selectionMode="single"
        confirmLabel="Assign Sponsor"
        showRisk={false}
        selectedIds={NO_ROWS}
        rows={candidates.map((c) => ({ id: c.id, name: c.name, description: c.email }))}
        onApply={applySponsor}
      />

      <Drawer
        open={open === 'extend'}
        onClose={() => setOpen(null)}
        title="Extend Contracts"
        subtitle={`One new end date for ${nameList(extendable)}.`}
        icon={<EventRepeatOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(null)}>
              Cancel
            </Button>
            <Button
              disabled={!date || noSharedDate || Boolean(cap && date > cap.day)}
              onClick={() => {
                extendable.forEach((r) => extendContract(r.id, date));
                finish(`Contracts of ${count(extendable.length)} now end ${formatDate(date)}.`);
              }}
            >
              Extend
            </Button>
          </>
        }
      >
        {atMaximum.length > 0 ? (
          <InfoBanner
            tone="warning"
            layout="stacked"
            title="Some People Are Left Out"
            description={`${nameList(atMaximum)} ${atMaximum.length === 1 ? 'has' : 'have'} reached the maximum length for their identity type.`}
          />
        ) : null}
        {noSharedDate ? (
          <InfoBanner
            layout="stacked"
            title="No Date Fits Everyone"
            description={`${cap!.name} can stay until ${formatDate(cap!.day)} at most, but someone else's access already ends later. Extend them separately.`}
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <DatePicker label="New End Date" required value={date} onChange={setDate} min={earliest} max={cap?.day} />
            {cap ? (
              <p className="text-caption text-text-secondary">{`Up to ${formatDate(cap.day)}, the longest ${cap.name} can stay.`}</p>
            ) : null}
            {latestEnd ? (
              <p className="text-caption text-text-secondary">{`The latest current end date is ${formatDate(latestEnd)}. An earlier date would shorten a contract.`}</p>
            ) : null}
          </div>
        )}
      </Drawer>

      <Dialog
        open={open === 'suspend'}
        onClose={() => setOpen(null)}
        title={`Suspend Access for ${active.length} External ${active.length === 1 ? 'Identity' : 'Identities'}?`}
        confirmLabel="Suspend Access"
        onConfirm={() => {
          active.forEach((r) => suspendAccess(r.id));
          finish(`Access is suspended for ${count(active.length)}.`);
        }}
      >
        {nameList(active)} cannot sign in until access is resumed. Nothing is removed.
      </Dialog>

      <Dialog
        open={open === 'end'}
        onClose={() => setOpen(null)}
        title={`End ${live.length === 1 ? 'the Contract' : `${live.length} Contracts`}?`}
        confirmLabel={live.length === 1 ? 'End Contract' : `End ${live.length} Contracts`}
        tone="danger"
        onConfirm={() => {
          live.forEach((r) => endContract(r.id));
          finish(`Contracts ended for ${count(live.length)}. Their access is revoked.`);
        }}
      >
        Access is revoked immediately for {nameList(live)}, and each identity is marked terminated. Their accounts are not deleted.
      </Dialog>
    </>
  );
}
