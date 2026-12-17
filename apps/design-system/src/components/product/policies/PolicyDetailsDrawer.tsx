'use client';

import * as React from 'react';
import { Button, Drawer, Input, useToast } from '@ds/components';
import type { AppPolicy } from '@/data/policy-store';
import type { PolicyKind } from './policyKind';

/** A policy's name and description, for creating and for editing. The caller decides what happens after. */
export function PolicyDetailsDrawer<T extends AppPolicy>({
  kind,
  open,
  onClose,
  policy,
  onSaved,
}: {
  kind: PolicyKind<T>;
  open: boolean;
  onClose: () => void;
  /** The policy being edited, or null to create one. */
  policy: T | null;
  onSaved: (policy: T) => void;
}) {
  const toast = useToast();
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');

  // Loaded on every open, so a cancelled edit leaves nothing behind.
  React.useEffect(() => {
    if (!open) return;
    setName(policy?.name ?? '');
    setDescription(policy?.description ?? '');
  }, [open, policy]);

  const save = () => {
    if (!name.trim()) return;
    const saved = policy ? kind.store.updateDetails(policy.id, { name, description }) : kind.store.create({ name, description });
    if (!saved) return;
    toast.success(policy ? 'Policy details saved.' : `“${saved.name}” created as a draft.`);
    onSaved(saved);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={policy ? 'Edit Policy Details' : `Create ${kind.name}`}
      subtitle={policy ? 'Change the name and description.' : 'Name it now; set its rules and applications next.'}
      icon={<kind.Icon sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!name.trim()}>
            {policy ? 'Save Changes' : 'Create Policy'}
          </Button>
        </>
      }
    >
      <Input
        label="Policy Name"
        required
        placeholder={`Enter a policy name e.g. ${kind.example.name}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Input
        label="Description"
        placeholder={`Describe what it is for e.g. ${kind.example.description}`}
        multiline
        minRows={3}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
    </Drawer>
  );
}
