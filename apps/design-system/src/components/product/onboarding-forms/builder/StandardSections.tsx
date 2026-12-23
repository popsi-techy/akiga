'use client';

import * as React from 'react';
import EventOutlined from '@mui/icons-material/EventOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import { Avatar, DatePicker, FormSection, Input, Select } from '@ds/components';
import { onboardingPeople } from '@/data/external-onboarding';

/**
 * What the Onboard External User drawer asks before any form's fields: the identity type, then
 * Person, Access, and Sponsor and Justification. Same labels, examples and icons as the drawer, so
 * the builder shows the request exactly as it opens. Set by the system: never part of a form.
 */
export function StandardSections({ typeNames }: { typeNames: string[] }) {
  const [v, setV] = React.useState<Record<string, string>>({});
  const set = (k: string) => (x: string) => setV((p) => ({ ...p, [k]: x }));
  const types = typeNames.length ? typeNames : ['Contractor'];
  const sponsors = React.useMemo(() => onboardingPeople().slice(0, 8), []);
  return (
    <div className="flex flex-col gap-4">
      <Select
        label="Identity Type"
        required
        fullWidth
        placeholder="Select an identity type"
        value={v.type ?? types[0]}
        onChange={set('type')}
        options={types.map((t) => ({ value: t, label: t, icon: <Avatar name={t} size="sm" kind="entity" /> }))}
        hint="The type sets how long their access can last and what else the form asks for."
      />
      <FormSection title="Person" icon={<PersonOutline sx={{ fontSize: 18 }} />}>
        <div className="grid grid-cols-2 gap-4">
          <Input label="First Name" required placeholder="Enter a first name e.g. Asha" value={v.first ?? ''} onChange={(e) => set('first')(e.target.value)} />
          <Input label="Last Name" required placeholder="Enter a last name e.g. Verma" value={v.last ?? ''} onChange={(e) => set('last')(e.target.value)} />
          <Input label="Work Email" required placeholder="Enter an email e.g. asha@acme-staffing.com" value={v.email ?? ''} onChange={(e) => set('email')(e.target.value)} />
          <Input label="Company" placeholder="Enter a company e.g. Acme Staffing" value={v.company ?? ''} onChange={(e) => set('company')(e.target.value)} />
        </div>
      </FormSection>
      <FormSection title="Access" icon={<EventOutlined sx={{ fontSize: 18 }} />}>
        <div className="grid grid-cols-2 gap-4">
          <DatePicker label="Start Date" required value={v.start ?? ''} onChange={set('start')} />
          <DatePicker label="End Date" required value={v.end ?? ''} min={v.start || undefined} onChange={set('end')} />
        </div>
      </FormSection>
      <FormSection title="Sponsor and Justification" icon={<HowToRegOutlined sx={{ fontSize: 18 }} />}>
        <div className="flex flex-col gap-4">
          <Select
            label="Sponsor"
            required
            fullWidth
            searchable
            searchPlaceholder="Search by name e.g. Catherine Brown"
            placeholder="Select a sponsor"
            value={v.sponsor ?? ''}
            onChange={set('sponsor')}
            options={sponsors.map((p) => ({ value: p.id, label: p.name, description: p.title || p.email, icon: <Avatar name={p.name} size="sm" kind="person" /> }))}
            hint="The sponsor approves this request and is responsible for the person while they have access. You cannot sponsor your own request."
          />
          <Input
            label="Justification"
            required
            multiline
            minRows={3}
            placeholder="Describe why they need access e.g. The Q1 data migration project needs two more engineers"
            value={v.why ?? ''}
            onChange={(e) => set('why')(e.target.value)}
          />
        </div>
      </FormSection>
    </div>
  );
}
