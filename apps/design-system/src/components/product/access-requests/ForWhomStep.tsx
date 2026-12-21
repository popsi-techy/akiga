'use client';

import * as React from 'react';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import PeopleOutline from '@mui/icons-material/PeopleOutline';
import { ChipPicker, RadioCardGroup, SettingsRow, useToast } from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import type { AccessRequest, BeneficiaryKind } from '@/data/access-request-types';
import { CURRENT_END_USER, updateAccessRequest } from '@/data/access-requests';
import { getUserIdentity, listUserIdentities } from '@/data/directory';

export function ForWhomStep({
  request,
  onChange,
}: {
  request: AccessRequest;
  onChange: (next: AccessRequest) => void;
}) {
  const toast = useToast();
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const kind: BeneficiaryKind = request.beneficiaryKind ?? 'self';
  const other =
    kind === 'other' && request.requestedForId !== CURRENT_END_USER.id
      ? getUserIdentity(request.requestedForId)
      : undefined;

  const applySelf = () => {
    const next = updateAccessRequest(request.id, {
      beneficiaryKind: 'self',
      requestedForId: CURRENT_END_USER.id,
      requestedForName: CURRENT_END_USER.name,
      requestedForEmail: CURRENT_END_USER.email,
      requestedForTitle: CURRENT_END_USER.title,
    });
    if (next) onChange(next);
  };

  const applyOther = () => {
    if (kind === 'other') return;
    const next = updateAccessRequest(request.id, { beneficiaryKind: 'other' });
    if (next) onChange(next);
  };

  const applyUser = (id: string) => {
    const user = getUserIdentity(id);
    if (!user) {
      toast.error('That identity is no longer in the directory.');
      return;
    }
    const next = updateAccessRequest(request.id, {
      beneficiaryKind: 'other',
      requestedForId: user.id,
      requestedForName: user.name,
      requestedForEmail: user.email,
      requestedForTitle: user.jobTitle,
    });
    if (next) onChange(next);
    setPickerOpen(false);
  };

  const people = listUserIdentities();

  return (
    <div className="mx-auto max-w-xl py-6">
      <div className="mb-6 text-center">
        <h2 className="text-h3 text-text-primary">Who Are You Requesting For?</h2>
        <p className="mt-1 text-body text-text-secondary">Request access for yourself, or on behalf of another user.</p>
      </div>

      <RadioCardGroup
        appearance="outlined"
        size="lg"
        iconTone="neutral"
        ariaLabel="Who needs access"
        value={kind}
        onChange={(v) => (v === 'self' ? applySelf() : applyOther())}
        options={[
          {
            value: 'self',
            label: 'For Me',
            description: 'Request access for your own account.',
            icon: <PersonOutline sx={{ fontSize: 22 }} />,
          },
          {
            value: 'other',
            label: 'For Someone Else',
            description: 'Request access on behalf of another user in the directory.',
            icon: <PeopleOutline sx={{ fontSize: 22 }} />,
            // The choice opens in place: who it is for, inside the same card.
            content: (
              // The row says what to choose; the picker holds who was chosen, with an edit mark.
              <SettingsRow
                surface="subtle"
                title="User Who Needs Access"
                description="Choose the user in the directory to request access for."
              >
                <ChipPicker
                  items={other ? [{ id: other.id, name: other.name }] : []}
                  addLabel="Add User"
                  editLabel={other ? `User who needs access: ${other.name}. Edit.` : 'Add User'}
                  tooltip="Change User"
                  onClick={() => setPickerOpen(true)}
                />
              </SettingsRow>
            ),
          },
        ]}
      />

      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Select User"
        icon={<PersonSearchOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        subtitle="The user in the directory who needs the access."
        nameHeader="User"
        descriptionHeader="Email"
        entity="user"
        avatarKind="person"
        selectionMode="single"
        confirmLabel="Select"
        showRisk={false}
        selectedIds={other ? [other.id] : []}
        rows={people.map((p) => ({ id: p.id, name: p.name, description: p.email }))}
        onApply={(ids) => {
          const id = ids[0];
          if (id) applyUser(id);
        }}
      />
    </div>
  );
}
