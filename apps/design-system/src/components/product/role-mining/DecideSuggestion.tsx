'use client';

import * as React from 'react';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import { Button, Drawer, InfoBanner, Input, Modal, RadioCardGroup, Select, TextArea } from '@ds/components';
import { personOptions } from '@/components/product/directory/personOptions';
import { listWorkforceIdentities } from '@/data/directory';
import { roleNameTaken, type RoleSuggestion } from '@/data/role-mining';
import { plural } from './miningParts';

export interface NewRole {
  name: string;
  description: string;
  ownerIds: string[];
  assign: boolean;
}

/** A starting description, from what the people share. */
function describe({ shared: [first] }: RoleSuggestion): string {
  if (!first) return '';
  return `Access for people ${first.label === 'Job Title' ? 'with the job title' : first.label === 'Department' ? 'in the department' : 'in'} ${first.value}`;
}

/** Turns a suggestion into a technical role, and says who gets new access before it happens. */
export function CreateRoleDrawer({ suggestion, onClose, onCreate }: { suggestion: RoleSuggestion; onClose: () => void; onCreate: (role: NewRole) => void }) {
  const { entitlements, members } = suggestion.included;
  const gaining = members.filter((m) => m.gains.length).length;
  const [name, setName] = React.useState(suggestion.name);
  const [description, setDescription] = React.useState(() => describe(suggestion));
  const [ownerId, setOwnerId] = React.useState('');
  const [assign, setAssign] = React.useState('yes');
  const [tried, setTried] = React.useState(false);
  const owners = React.useMemo(() => personOptions(listWorkforceIdentities().filter((p) => p.status === 'active')), []);

  const nameError = !name.trim() ? 'Enter a role name' : roleNameTaken(name) ? 'A technical role with this name already exists' : undefined;
  const submit = () => {
    setTried(true);
    if (!nameError && ownerId) onCreate({ name, description, ownerIds: [ownerId], assign: assign === 'yes' });
  };

  return (
    <Drawer
      open
      onClose={onClose}
      icon={<LaptopOutlined />}
      title="Create Technical Role"
      subtitle={`The role holds ${plural(entitlements.length, 'entitlement')}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Create Role</Button>
        </>
      }
    >
      {suggestion.conflicts.map((c) => (
        <InfoBanner
          key={c.id}
          layout="stacked"
          tone="danger"
          title="SoD Conflict"
          description={`${c.name} does not allow one person to have ${c.access.join(' and ')}. Everyone with this role would violate it.`}
        />
      ))}
      <Input
        label="Role Name"
        required
        placeholder="Enter a role name e.g. Accounts Payable"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={tried ? nameError : undefined}
      />
      <Input
        label="Description"
        multiline
        minRows={3}
        placeholder="Describe who the role is for e.g. People who process supplier invoices"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Select
        label="Role Owner"
        required
        fullWidth
        searchable
        placeholder="Select who is accountable for this role"
        options={owners}
        value={ownerId}
        onChange={setOwnerId}
        error={tried && !ownerId ? 'Select a role owner' : undefined}
      />
      <div>
        <p className="mb-1.5 text-body-sm-strong text-text-primary">Who Gets the Role</p>
        <RadioCardGroup
          ariaLabel="Who gets the role"
          appearance="outlined"
          value={assign}
          onChange={setAssign}
          options={[
            {
              value: 'yes',
              label: `Assign to ${plural(members.length, 'Person', 'People')}`,
              description: gaining ? `${gaining} of them ${gaining === 1 ? 'gets' : 'get'} access they do not have today.` : 'They already have all of this access.',
            },
            { value: 'no', label: 'Do Not Assign Yet', description: 'Create the role now and assign people later.' },
          ]}
        />
      </div>
    </Drawer>
  );
}

export function RejectSuggestionModal({ suggestion, onClose, onReject }: { suggestion: RoleSuggestion; onClose: () => void; onReject: (reason: string) => void }) {
  const [reason, setReason] = React.useState('');
  const [tried, setTried] = React.useState(false);
  const text = reason.trim();
  return (
    <Modal
      open
      onClose={onClose}
      icon={<CloseOutlined />}
      title="Reject Suggested Role"
      subtitle={`${suggestion.name} is not created. Nobody loses access, and you can reopen it later.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setTried(true);
              if (text) onReject(text);
            }}
          >
            Reject
          </Button>
        </>
      }
    >
      <TextArea
        label="Reason"
        required
        rows={3}
        placeholder="Enter the reason e.g. An existing role already covers this"
        value={reason}
        error={tried && !text ? 'Enter a reason' : undefined}
        onChange={(e) => setReason(e.target.value.slice(0, 1000))}
      />
    </Modal>
  );
}
