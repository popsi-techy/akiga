'use client';

import * as React from 'react';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import { Button, IdentityCell, InfoRow, InfoRowGroup, Modal, Section, Select, TextArea } from '@ds/components';
import { infoIcon } from '@/components/product/directory';
import type { ReclaimCandidate } from '@/data/license-governance';
import { lastSignIn, plural } from './licenseParts';

const JUSTIFICATION_MAX = 1000;
const NO_END = 'none';

/** What the decision applies to: one license in full, or how many of them. */
function BasicDetails({ candidates }: { candidates: ReclaimCandidate[] }) {
  const one = candidates.length === 1 ? candidates[0] : null;
  return (
    <Section title="Basic Details" boxed>
      <div className="px-4">
        {one ? (
          <InfoRowGroup>
            <InfoRow
              icon={infoIcon.person}
              label="User"
              value={<IdentityCell compact name={one.holder} kind={one.identityName ? 'person' : 'entity'} />}
            />
            <InfoRow icon={infoIcon.license} label="License" value={one.licenseName} />
            <InfoRow icon={infoIcon.updated} label="Last Sign-In" value={lastSignIn(one)} />
          </InfoRowGroup>
        ) : (
          <InfoRowGroup>
            <InfoRow icon={infoIcon.license} label="Licenses" value={candidates.length} />
            <InfoRow icon={infoIcon.person} label="Users" value={new Set(candidates.map((c) => c.email || c.holder)).size} />
          </InfoRowGroup>
        )}
      </div>
    </Section>
  );
}

/** The required reason both decisions ask for. `read` returns null and marks the field when it is empty. */
function useJustification(placeholder: string) {
  const [value, setValue] = React.useState('');
  const [tried, setTried] = React.useState(false);
  const text = value.trim();
  return {
    read: () => {
      setTried(true);
      return text || null;
    },
    field: (
      <TextArea
        label="Justification"
        required
        rows={3}
        placeholder={placeholder}
        error={tried && !text ? 'Enter a justification' : undefined}
        value={value}
        onChange={(e) => setValue(e.target.value.slice(0, JUSTIFICATION_MAX))}
      />
    ),
  };
}

export function ReclaimLicenseModal({
  candidates,
  onClose,
  onConfirm,
}: {
  candidates: ReclaimCandidate[];
  onClose: () => void;
  onConfirm: (justification: string) => void;
}) {
  const justification = useJustification('Enter the reason e.g. Moved to a team that does not use it');
  const many = candidates.length > 1;
  const submit = () => {
    const text = justification.read();
    if (text) onConfirm(text);
  };
  return (
    <Modal
      open
      onClose={onClose}
      icon={<ReplayOutlined />}
      title={many ? 'Reclaim Licenses' : 'Reclaim License'}
      subtitle={
        many
          ? 'The licenses are removed from these users and become available to assign.'
          : 'The license is removed from this user and becomes available to assign.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button startIcon={<ReplayOutlined />} onClick={submit}>
            {many ? `Reclaim ${plural(candidates.length, 'License')}` : 'Reclaim'}
          </Button>
        </>
      }
    >
      <BasicDetails candidates={candidates} />
      {justification.field}
    </Modal>
  );
}

export function DismissCandidateModal({
  candidates,
  onClose,
  onConfirm,
}: {
  candidates: ReclaimCandidate[];
  onClose: () => void;
  /** `days` is null when the dismissal has no end date. */
  onConfirm: (days: number | null, justification: string) => void;
}) {
  const [period, setPeriod] = React.useState('90');
  const justification = useJustification('Enter the reason e.g. On leave until March');
  const many = candidates.length > 1;
  const submit = () => {
    const text = justification.read();
    if (text) onConfirm(period === NO_END ? null : Number(period), text);
  };
  return (
    <Modal
      open
      onClose={onClose}
      icon={<EventRepeatOutlined />}
      title={many ? 'Dismiss Candidates' : 'Dismiss Candidate'}
      subtitle={many ? 'These users keep their licenses.' : 'This user keeps the license.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>{many ? `Dismiss ${plural(candidates.length, 'Candidate')}` : 'Dismiss'}</Button>
        </>
      }
    >
      <BasicDetails candidates={candidates} />
      <Select
        label="Dismiss For"
        required
        value={period}
        onChange={setPeriod}
        options={[
          ...['30', '60', '90', '180'].map((d) => ({ value: d, label: `${d} days` })),
          { value: NO_END, label: 'No end date' },
        ]}
        helperText={
          period === NO_END
            ? 'Detection skips it until you restore it.'
            : 'After this, detection can flag it again if it is still unused.'
        }
      />
      {justification.field}
    </Modal>
  );
}
