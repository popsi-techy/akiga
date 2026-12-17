'use client';

import * as React from 'react';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import { Button, Checkbox, Drawer, InfoBanner, Input, RadioCardGroup } from '@ds/components';
import {
  MAX_INACTIVE_DAYS,
  MIN_INACTIVE_DAYS,
  countInactive,
  type InactivityPolicy,
  type LicensedApplication,
  type PolicyInput,
} from '@/data/license-governance';
import { plural } from './licenseParts';

/** Create or edit an inactivity policy. It says how many licenses match before it is saved. */
export function InactivityPolicyDrawer({
  app,
  policy,
  onClose,
  onSave,
}: {
  app: LicensedApplication;
  /** Null creates one. */
  policy: InactivityPolicy | null;
  onClose: () => void;
  onSave: (input: PolicyInput) => void;
}) {
  const [name, setName] = React.useState(policy?.name ?? '');
  const [description, setDescription] = React.useState(policy?.description ?? '');
  const [days, setDays] = React.useState(String(policy?.inactiveDays ?? 90));
  const [scope, setScope] = React.useState(policy?.licenseIds.length ? 'some' : 'all');
  const [licenseIds, setLicenseIds] = React.useState<string[]>(policy?.licenseIds ?? []);

  const n = Number(days);
  const daysValid = Number.isInteger(n) && n >= MIN_INACTIVE_DAYS && n <= MAX_INACTIVE_DAYS;
  const scopeValid = scope === 'all' || licenseIds.length > 0;
  const ids = scope === 'all' ? [] : licenseIds;
  const matching = daysValid && scopeValid ? countInactive(app.id, n, ids) : null;

  return (
    <Drawer
      open
      onClose={onClose}
      icon={<PolicyOutlined />}
      title={policy ? 'Edit Inactivity Policy' : 'Create Inactivity Policy'}
      subtitle="Set when a license counts as unused."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!name.trim() || !daysValid || !scopeValid}
            onClick={() => onSave({ name, description, inactiveDays: n, licenseIds: ids })}
          >
            {policy ? 'Save Changes' : 'Create Policy'}
          </Button>
        </>
      }
    >
      <Input
        label="Policy Name"
        required
        placeholder="Enter a policy name e.g. Standard Inactivity"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Input
        label="Description"
        placeholder="Describe what it is for e.g. No sign-in for a quarter"
        multiline
        minRows={3}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Input
        label="Days Without a Sign-In"
        required
        type="number"
        value={days}
        onChange={(e) => setDays(e.target.value)}
        helperText={`Between ${MIN_INACTIVE_DAYS} and ${MAX_INACTIVE_DAYS} days`}
        error={daysValid ? undefined : `Enter a whole number between ${MIN_INACTIVE_DAYS} and ${MAX_INACTIVE_DAYS}`}
      />
      <div>
        <p className="mb-1.5 text-body-sm-strong text-text-primary">Applies To</p>
        <RadioCardGroup
          ariaLabel="Applies to"
          appearance="outlined"
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: 'All Licenses' },
            {
              value: 'some',
              label: 'Specific Licenses',
              content: (
                <div className="flex flex-col items-start gap-3">
                  {app.licenses.map((l) => (
                    <Checkbox
                      key={l.id}
                      checked={licenseIds.includes(l.id)}
                      onChange={(on) => setLicenseIds(on ? [...licenseIds, l.id] : licenseIds.filter((x) => x !== l.id))}
                      label={<span className="text-body-sm text-text-primary">{l.name}</span>}
                    />
                  ))}
                </div>
              ),
            },
          ]}
        />
      </div>
      {matching !== null ? (
        <InfoBanner
          description={
            matching === 0
              ? 'No assigned license matches this policy right now.'
              : `${plural(matching, 'assigned license matches', 'assigned licenses match')} this policy right now.`
          }
        />
      ) : null}
    </Drawer>
  );
}
