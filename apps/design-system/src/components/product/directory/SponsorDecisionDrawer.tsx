'use client';

import * as React from 'react';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import { Button, DatePicker, Drawer, InfoBanner, Input, useToast } from '@ds/components';
import { getIdentityType, latestEndDate } from '@/data/external-onboarding';
import type { UserIdentityRow } from '@/data/directory';
import { formatDate } from '@/lib/datetime';

const MIN_JUSTIFICATION = 10;

/** One person's decision. No dates means the dates in their request stand. */
export interface SponsorDecision {
  id: string;
  startsOn?: string;
  endsOn?: string;
  justification: string;
}

/**
 * The form behind a sponsor's yes or no.
 *
 * Approve is when the access period exists — start, end, and a sentence saying
 * why. Reject only needs the sentence: there is no period to date. One drawer,
 * two shapes, so the two decisions cannot grow a second panel that disagrees
 * about what a justification is.
 *
 * Someone who came from an onboarding request already has dates. One person's are filled in and can be
 * changed, up to their identity type's maximum. For several people, each keeps the dates they asked for.
 */
export function SponsorDecisionDrawer({
  open,
  decision,
  people,
  onClose,
  onConfirm,
}: {
  open: boolean;
  decision: 'approved' | 'rejected' | null;
  people: UserIdentityRow[];
  onClose: () => void;
  onConfirm: (decided: SponsorDecision[]) => void;
}) {
  const toast = useToast();
  const [startsOn, setStartsOn] = React.useState('');
  const [endsOn, setEndsOn] = React.useState('');
  const [justification, setJustification] = React.useState('');
  const [touched, setTouched] = React.useState(false);
  const only = people.length === 1 ? people[0].onboarding : undefined;

  React.useEffect(() => {
    if (!open) return;
    setStartsOn(only?.startDate ?? '');
    setEndsOn(only?.endDate ?? '');
    setJustification('');
    setTouched(false);
  }, [open, decision, only?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!decision) return null;

  const approving = decision === 'approved';
  const many = people.length > 1;
  const withDates = many ? people.filter((p) => p.onboarding) : [];
  // The people who need dates picked here: the one person, or those with no request behind them.
  const picking = approving && withDates.length < people.length;
  const type = only && getIdentityType(only.typeId);
  const latestEnd = only && latestEndDate(only.typeId, startsOn);
  const endOptional = Boolean(type?.permanent);
  const who =
    people.length === 0
      ? 'these users'
      : people.length === 1
        ? people[0].name
        : `${people.length} users`;

  const justOk = justification.trim().length >= MIN_JUSTIFICATION;
  const startMissing = touched && picking && startsOn.trim() === '';
  const endMissing = touched && picking && !endOptional && endsOn.trim() === '';
  const rangeBroken = picking && startsOn && endsOn && endsOn < startsOn;
  const tooLong = Boolean(picking && latestEnd && endsOn > latestEnd);
  const maxNote = `${type?.name} access can last up to ${type?.maxDays} days.`;
  const justMissing = touched && !justOk;

  const save = () => {
    setTouched(true);
    if (picking && (startsOn.trim() === '' || (!endOptional && endsOn.trim() === ''))) {
      toast.error(endOptional ? 'Pick a start date.' : 'Pick a start date and an end date.');
      return;
    }
    if (rangeBroken) {
      toast.error('End date must be on or after the start date.');
      return;
    }
    if (tooLong) {
      toast.error(maxNote);
      return;
    }
    if (!justOk) {
      toast.error(`Add a justification of at least ${MIN_JUSTIFICATION} characters.`);
      return;
    }
    onConfirm(
      people.map((p) => ({
        id: p.id,
        justification: justification.trim(),
        ...(approving && !(many && p.onboarding) ? { startsOn, endsOn: endsOn || undefined } : {}),
      })),
    );
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={approving ? `Approve ${who}` : `Reject ${who}`}
      subtitle={
        approving
          ? many
            ? 'Same justification for everyone selected.'
            : only
              ? 'Check the requested dates, and say why you are approving.'
              : 'Set when access starts and ends, and why you are approving.'
          : many
            ? 'Same justification for everyone selected. Access stays disabled.'
            : 'Say why. Their access stays disabled.'
      }
      icon={
        approving ? (
          <HowToRegOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />
        ) : (
          <PersonOffOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />
        )
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={approving ? 'primary' : 'danger'} onClick={save}>
            {approving ? 'Approve' : 'Reject'}
          </Button>
        </>
      }
    >
      <>
        {approving && withDates.length > 0 && (
          <InfoBanner
            title="Requested Dates Are Kept"
            layout="stacked"
            description={`${withDates.map((p) => `${p.name} (${p.onboarding?.endDate ? `until ${formatDate(p.onboarding.endDate)}` : 'no end date'})`).join(', ')}.${
              picking ? ' The dates below are for everyone else.' : ' To change the dates, approve that person on their own.'
            }`}
          />
        )}
        {picking && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-body-sm-strong text-text-primary">
                Start date <span className="text-danger">*</span>
              </span>
              <DatePicker ariaLabel="Start date" value={startsOn} onChange={setStartsOn} />
              {startMissing ? (
                <p className="text-caption text-danger">Required.</p>
              ) : (
                <p className="text-caption text-text-secondary">When access begins.</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-body-sm-strong text-text-primary">
                End date {endOptional ? null : <span className="text-danger">*</span>}
              </span>
              <DatePicker ariaLabel="End date" value={endsOn} onChange={setEndsOn} min={startsOn || undefined} max={latestEnd} />
              {endMissing || rangeBroken || tooLong ? (
                <p className="text-caption text-danger">
                  {endMissing ? 'Required.' : rangeBroken ? 'Must be on or after the start date.' : maxNote}
                </p>
              ) : (
                <p className="text-caption text-text-secondary">{endOptional ? `${type?.name} access can stay open. Leave empty for no end date.` : latestEnd ? maxNote : 'When this access should stop.'}</p>
              )}
            </div>
          </div>
        )}

        <Input
          label="Justification"
          required
          multiline
          minRows={4}
          value={justification}
          onChange={(e) => setJustification(e.target.value)}
          error={justMissing ? `At least ${MIN_JUSTIFICATION} characters.` : undefined}
          placeholder={
            approving
              ? 'Describe why they need access e.g. Contractor on the Workday rollout'
              : 'Describe why you are rejecting e.g. Engagement ended in September'
          }
        />
      </>
    </Drawer>
  );
}
