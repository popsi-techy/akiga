'use client';

import * as React from 'react';
import TroubleshootOutlined from '@mui/icons-material/TroubleshootOutlined';
import { AppIcon, Button, Drawer, InfoBanner, Input, MultiSelect, RadioCardGroup } from '@ds/components';
import { listEntitlementRows } from '@/data/directory';
import { defaultCriteria, previewRun, type MiningCriteria } from '@/data/role-mining';
import { minedPopulation } from '@/data/role-mining-population';
import { plural } from './miningParts';

const FIELDS: { key: keyof MiningCriteria; label: string; help: string; max: number }[] = [
  { key: 'minCoverage', label: 'Minimum Coverage (%)', help: 'How many people in a role must already have an entitlement for it to be included', max: 100 },
  { key: 'minEntitlements', label: 'Minimum Entitlements per Role', help: 'Smaller roles are left out', max: 200 },
  { key: 'minIdentities', label: 'Minimum Identities per Role', help: 'Roles for fewer people are left out', max: 10000 },
];

/** Applications someone has access to. An application nobody uses has nothing to mine. */
function minedApplications() {
  const held = new Set(minedPopulation().flatMap((p) => p.entitlementIds));
  const apps = new Map(listEntitlementRows().filter((e) => held.has(e.id)).map((e) => [e.applicationId, e.applicationName]));
  return [...apps].map(([value, label]) => ({ value, label, icon: <AppIcon app={label} size={18} variant="plain" /> })).sort((a, b) => a.label.localeCompare(b.label));
}

/** Scope and criteria for one run. It says what the run would find before it starts. */
export function RunMiningDrawer({ onClose, onRun }: { onClose: () => void; onRun: (applicationIds: string[], criteria: MiningCriteria) => void }) {
  const [scope, setScope] = React.useState<string>('all');
  const [applicationIds, setApplicationIds] = React.useState<string[]>([]);
  const [values, setValues] = React.useState<Record<keyof MiningCriteria, string>>(() => {
    const d = defaultCriteria();
    return { minCoverage: String(d.minCoverage), minEntitlements: String(d.minEntitlements), minIdentities: String(d.minIdentities) };
  });
  const options = React.useMemo(minedApplications, []);

  const valid = (f: (typeof FIELDS)[number]) => /^\d+$/.test(values[f.key]) && Number(values[f.key]) >= 1 && Number(values[f.key]) <= f.max;
  const ids = scope === 'all' ? [] : applicationIds;
  const ready = FIELDS.every(valid) && (scope === 'all' || ids.length > 0);
  const criteria: MiningCriteria = { minCoverage: Number(values.minCoverage), minEntitlements: Number(values.minEntitlements), minIdentities: Number(values.minIdentities) };
  const preview = ready ? previewRun(ids, criteria) : null;

  return (
    <Drawer
      open
      onClose={onClose}
      icon={<TroubleshootOutlined />}
      title="Run Role Mining"
      subtitle="Find people with the same access and suggest roles for them."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!ready} onClick={() => onRun(ids, criteria)}>
            Run Role Mining
          </Button>
        </>
      }
    >
      <div>
        <p className="mb-1.5 text-body-sm-strong text-text-primary">Applications</p>
        <RadioCardGroup
          ariaLabel="Applications"
          appearance="outlined"
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: 'All Applications', description: 'Find roles that span several applications.' },
            {
              value: 'some',
              label: 'Specific Applications',
              description: 'Look at access in the applications you choose.',
              content: <MultiSelect ariaLabel="Specific applications" options={options} value={applicationIds} onChange={setApplicationIds} placeholder="Select applications" searchable searchPlaceholder="Search applications" />,
            },
          ]}
        />
      </div>
      {FIELDS.map((f) => (
        <Input
          key={f.key}
          label={f.label}
          required
          type="number"
          inputProps={{ min: 1, max: f.max }}
          value={values[f.key]}
          onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
          helperText={f.help}
          error={valid(f) ? undefined : `Enter a whole number between 1 and ${f.max.toLocaleString('en-US')}`}
        />
      ))}
      {preview ? (
        <InfoBanner
          tone={preview.roles ? 'info' : 'warning'}
          description={
            preview.roles
              ? `This finds ${plural(preview.roles, 'role')} for ${preview.covered} of ${plural(preview.people, 'person', 'people')}.`
              : 'This finds no roles. Lower a minimum or add applications.'
          }
        />
      ) : null}
    </Drawer>
  );
}
