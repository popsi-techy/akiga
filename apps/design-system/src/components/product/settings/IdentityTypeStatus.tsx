'use client';

import * as React from 'react';
import { Dialog, StatusChip, useToast, type StatusIntent } from '@ds/components';
import { needsForm, setIdentityTypeStatus, type IdentityType, type IdentityTypeStatus } from '@/data/external-onboarding';
import { applicationsClassifyingAs } from '@/data/identity-classification';

const STATUS: Record<IdentityTypeStatus, { label: string; intent: StatusIntent }> = {
  draft: { label: 'Draft', intent: 'warning' },
  active: { label: 'Active', intent: 'success' },
  inactive: { label: 'Inactive', intent: 'neutral' },
};

export const IdentityTypeStatusChip = ({ status }: { status: IdentityTypeStatus }) => (
  <StatusChip intent={STATUS[status].intent} label={STATUS[status].label} />
);

/** Why a type cannot be activated yet, or null. */
export const activateBlock = (t: IdentityType) => (needsForm(t) ? 'Activate an onboarding form version first.' : null);

/** Asks before a type is opened to new people, or closed to them. For its page and its row. */
export function IdentityTypeStatusDialog({ type, onClose, onChanged }: { type: IdentityType | null; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  // The last type stays drawn while the dialog fades out.
  const last = React.useRef(type);
  if (type) last.current = type;
  const t = last.current;
  if (!t) return null;
  const deactivate = t.status === 'active';
  const apps = deactivate ? applicationsClassifyingAs(t.id).length : 0;
  return (
    <Dialog
      open={type !== null}
      onClose={onClose}
      title={`${deactivate ? 'Deactivate' : 'Activate'} ${t.name}?`}
      confirmLabel={deactivate ? 'Deactivate' : 'Activate'}
      onConfirm={() => {
        setIdentityTypeStatus(t.id, deactivate ? 'inactive' : 'active');
        toast.success(`“${t.name}” ${deactivate ? 'deactivated' : 'activated'}.`);
        onClose();
        onChanged();
      }}
    >
      {deactivate
        ? [
            'Nobody new can get this type until you activate it again. People who have it keep their access.',
            apps > 0 && `${apps} ${apps === 1 ? 'application gives' : 'applications give'} people this type and will need another one.`,
          ]
            .filter(Boolean)
            .join(' ')
        : t.identityClass === 'external' && t.onboarding
          ? 'Its requesters can onboard external users, and applications can give people this type.'
          : 'Applications can give people this type.'}
    </Dialog>
  );
}
