'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddIcon from '@mui/icons-material/Add';
import {
  Button,
  ChipPicker,
  RadioCardGroup,
  SettingsRow,
  TableSelectDrawer,
  useToast,
} from '@ds/components';
import type { PolicyKind } from '@/components/product/policies/policyKind';
import type { AppPolicy } from '@/data/policy-store';

/**
 * One kind of policy on an application: settings of its own, or a policy it shares with others.
 *
 * Both choices stay on the card as radio options; the chosen one carries its control. Choosing Policy
 * opens the picker and takes effect once a policy is picked, so an application is never left with neither.
 * Where the whole thing can be off, its switch leads the card and the choice appears only while it is on.
 */
export function PolicyChoiceSetting<T extends AppPolicy>({
  kind,
  title,
  description,
  note,
  policy,
  custom,
  toggle,
  onCustom,
  onAttach,
}: {
  kind: PolicyKind<T>;
  title: string;
  description: string;
  note?: string;
  /** The policy the application follows; null while it has custom settings. */
  policy: T | null;
  /** The application's own settings: what they are now, and the control that edits them. */
  custom: { summary: string; control: React.ReactNode };
  /** The control that turns this on or off, when it can be off. */
  toggle?: { on: boolean; control: React.ReactNode };
  onCustom: () => void;
  onAttach: (policyId: string) => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const noun = kind.name.toLowerCase();

  const goCustom = () => {
    onCustom();
    toast.success(`This application now uses custom settings for ${title}.`);
  };

  // Only an active policy takes effect. The attached one stays listed whatever its status.
  const policies = pickerOpen ? kind.store.list().filter((p) => p.status === 'active' || p.id === policy?.id) : [];

  const inactiveNote =
    policy && policy.status !== 'active'
      ? `This policy is not active, so this application ${kind.fallback.singular}.`
      : undefined;

  const nested =
    toggle && !toggle.on ? undefined : (
      <RadioCardGroup
        appearance="outlined"
        ariaLabel={`${title} settings`}
        value={policy ? 'policy' : 'custom'}
        onChange={(next) => {
          if (next === 'policy' && !policy) setPickerOpen(true);
          if (next === 'custom' && policy) goCustom();
        }}
        options={[
          {
            value: 'policy',
            label: 'Policy',
            description: policy?.description || 'Use rules shared with other applications.',
            action: policy ? (
              <ChipPicker
                items={[{ id: policy.id, name: policy.name }]}
                addLabel="Attach Policy"
                editLabel={`${kind.name}: ${policy.name}. Edit.`}
                onClick={() => setPickerOpen(true)}
              />
            ) : undefined,
          },
          {
            value: 'custom',
            label: 'Custom',
            description: policy ? 'Use settings that apply only to this application.' : custom.summary,
            action: policy ? undefined : custom.control,
          },
        ]}
      />
    );

  return (
    <>
      <SettingsRow
        surface="subtle"
        title={title}
        description={description}
        note={toggle && !toggle.on ? undefined : (inactiveNote ?? note)}
        nested={nested}
      >
        {toggle?.control}
      </SettingsRow>

      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={kind.namePlural}
        subtitle="Choose the policy this application follows."
        icon={<kind.Icon sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Policy"
        descriptionHeader="Description"
        entity={noun}
        entityPlural={kind.namePlural.toLowerCase()}
        selectionMode="single"
        showRisk={false}
        extraColumns={[{ id: 'applications', header: 'Applications', width: 140, align: 'right' }]}
        rows={policies.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description || '—',
          data: { applications: kind.coveredIds(p).length },
        }))}
        selectedIds={policy ? [policy.id] : []}
        onApply={(ids) => {
          const next = ids[0];
          if (!next || next === policy?.id) return;
          onAttach(next);
          toast.success(`This application now follows “${kind.store.get(next)?.name}”.`);
        }}
        emptyTitle={`No Active ${kind.namePlural}`}
        emptyIcon={<kind.Icon />}
        emptyMessage="Create a policy and activate it to attach it here."
        emptyAction={
          <Button size="sm" startIcon={<AddIcon sx={{ fontSize: 18 }} />} onClick={() => router.push(kind.href)}>
            Go to {kind.namePlural}
          </Button>
        }
        confirmLabel="Attach Policy"
      />
    </>
  );
}
