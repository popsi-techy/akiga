'use client';

import * as React from 'react';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import {
  Button,
  Checkbox,
  Drawer,
  InfoBanner,
  Input,
  MultiSelect,
  Select,
  SettingsNested,
  SettingsNestedRow,
  SettingsRow,
  SettingsStack,
  Switch,
  Tabs,
  Tooltip,
  useToast,
} from '@ds/components';
import {
  getIdentityType,
  identityTypeNameTaken,
  onboardingPeople,
  saveIdentityType,
  type IdentityTypeDraft,
} from '@/data/external-onboarding';

type Tab = 'details' | 'requesters' | 'form';

const EMPTY: IdentityTypeDraft = {
  name: '',
  identityClass: 'external',
  description: '',
  permanent: false,
  defaultDays: 90,
  maxDays: 180,
  onboarding: true,
  requesters: [],
  fields: [],
};

/** What every onboarding form asks for, whatever the type: the fields an admin cannot remove. */
const STANDARD_FIELDS = 'First and last name, work email, company, start and end date, sponsor, and justification';

/**
 * Add or edit an identity type, in three tabs: what the type is and how long its access lasts, who
 * may onboard people of this type, and what else its request form asks for. The last two apply to
 * external types only; an internal type comes from the HR source and is never onboarded by hand.
 */
export function IdentityTypeDrawer({
  open,
  typeId,
  onClose,
  onSaved,
}: {
  open: boolean;
  typeId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const editing = typeId !== null;
  const [draft, setDraft] = React.useState<IdentityTypeDraft>(EMPTY);
  const [tab, setTab] = React.useState<Tab>('details');
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setTab('details');
    setSubmitted(false);
    const existing = typeId ? getIdentityType(typeId) : undefined;
    setDraft(existing ? { ...existing } : EMPTY);
  }, [open, typeId]);

  const patch = (p: Partial<IdentityTypeDraft>) => setDraft((d) => ({ ...d, ...p }));
  const external = draft.identityClass === 'external';
  const name = draft.name.trim();
  const nameError = !name ? 'Enter a name.' : identityTypeNameTaken(name, typeId ?? undefined) ? 'This name is already in use.' : undefined;
  const lengthError = draft.permanent
    ? undefined
    : draft.defaultDays < 1 || draft.maxDays < 1
      ? 'Enter a number of days.'
      : draft.defaultDays > draft.maxDays
        ? 'The default cannot be longer than the maximum.'
        : undefined;
  const fieldError = draft.fields.some((f) => !f.label.trim());
  const people = onboardingPeople();

  const save = () => {
    setSubmitted(true);
    if (nameError || lengthError || fieldError) {
      setTab('details');
      if (!nameError && !lengthError && fieldError) setTab('form');
      return;
    }
    saveIdentityType(
      {
        ...draft,
        name,
        // An internal type is never onboarded by hand, so it keeps no requesters or form.
        ...(external ? {} : { onboarding: false, requesters: [], fields: [] }),
        fields: external ? draft.fields.map((f) => ({ ...f, label: f.label.trim() })) : [],
      },
      typeId ?? undefined,
    );
    toast.success(editing ? 'Identity type saved.' : 'Identity type added.');
    onSaved();
    window.setTimeout(onClose, 0);
  };

  const days = (label: string, value: number, onChange: (n: number) => void) => (
    <div className="w-[160px]">
      <Input
        size="sm"
        type="number"
        aria-label={label}
        value={String(value || '')}
        onChange={(e) => onChange(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
        endAdornment={<span className="text-body-sm text-text-secondary">Days</span>}
      />
    </div>
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={600}
      icon={<BadgeOutlined sx={{ fontSize: 22 }} />}
      title={editing ? `Edit ${draft.name || 'Identity Type'}` : 'Add Identity Type'}
      subtitle="How long its people can have access, who can onboard them, and what the request form asks."
      toolbar={
        <Tabs
          aria-label="Identity type settings"
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          items={[
            { value: 'details', label: 'Details' },
            { value: 'requesters', label: 'Requesters', count: external && draft.onboarding ? draft.requesters.length : undefined, disabled: !external },
            { value: 'form', label: 'Onboarding Form', disabled: !external || !draft.onboarding },
          ]}
        />
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={(e) => {
              e.stopPropagation();
              save();
            }}
          >
            {editing ? 'Save' : 'Add Identity Type'}
          </Button>
        </>
      }
    >
      {tab === 'details' && (
        <div className="flex flex-col gap-4">
          <Input
            label="Name"
            required
            placeholder="Enter a name e.g. Contractor"
            value={draft.name}
            error={submitted ? nameError : undefined}
            onChange={(e) => patch({ name: e.target.value })}
          />
          <Select
            label="Identity Class"
            required
            fullWidth
            value={draft.identityClass}
            onChange={(v) => patch({ identityClass: v as IdentityTypeDraft['identityClass'] })}
            options={[
              { value: 'external', label: 'External' },
              { value: 'internal', label: 'Internal' },
            ]}
            helperText={
              external
                ? 'People from outside the organization. They can be onboarded from the end-user console.'
                : 'People on the payroll, created from the HR source. They are never onboarded by hand.'
            }
          />
          <Input
            label="Description"
            multiline
            minRows={2}
            placeholder="Describe who this type is for e.g. People hired through a staffing agency"
            value={draft.description}
            onChange={(e) => patch({ description: e.target.value })}
          />

          <SettingsStack>
            <SettingsRow
              surface="subtle"
              title="Access Without an End Date"
              description="People of this type keep their access until someone removes it."
              nested={
                draft.permanent ? null : (
                  <SettingsNested>
                    <SettingsNestedRow title="Default Length" description="Used when a request or source sends no end date.">
                      {days('Default length in days', draft.defaultDays, (n) => patch({ defaultDays: n }))}
                    </SettingsNestedRow>
                    <SettingsNestedRow title="Maximum Length" description="The longest end date a request can ask for.">
                      {days('Maximum length in days', draft.maxDays, (n) => patch({ maxDays: n }))}
                    </SettingsNestedRow>
                  </SettingsNested>
                )
              }
            >
              <Switch
                checked={draft.permanent}
                onChange={(_, on) => patch({ permanent: on })}
                inputProps={{ 'aria-label': 'Access without an end date' }}
              />
            </SettingsRow>
          </SettingsStack>
          {submitted && lengthError ? <p className="text-body-sm text-[var(--ds-color-status-danger-fg)]">{lengthError}</p> : null}
        </div>
      )}

      {tab === 'requesters' && (
        <div className="flex flex-col gap-4">
          <SettingsStack>
            <SettingsRow
              surface="subtle"
              title="Allow External Onboarding"
              description={`Let the people below onboard ${draft.name || 'this type'} from the end-user console.`}
            >
              <Switch
                checked={draft.onboarding}
                onChange={(_, on) => patch({ onboarding: on })}
                inputProps={{ 'aria-label': 'Allow external onboarding' }}
              />
            </SettingsRow>
          </SettingsStack>
          {draft.onboarding && (
            <>
              <MultiSelect
                label="Requesters"
                searchable
                searchPlaceholder="Search people"
                emptyLabel="Select people"
                options={people.map((p) => ({ value: p.id, label: p.name }))}
                value={draft.requesters.map((r) => r.id)}
                onChange={(ids) => patch({ requesters: people.filter((p) => ids.includes(p.id)) })}
              />
              <InfoBanner description="Each request still needs the sponsor's approval before access starts. Administrators can onboard any type without being added here." />
            </>
          )}
        </div>
      )}

      {tab === 'form' && (
        <div className="flex flex-col gap-4">
          <InfoBanner title="Always Asked" layout="stacked" description={`${STANDARD_FIELDS}. Add what else a ${draft.name || 'request'} needs below.`} />
          {draft.fields.length > 0 && (
            <ul className="flex flex-col gap-2">
              {draft.fields.map((f, i) => (
                <li key={f.id} className="flex items-start gap-3 rounded-md border border-border bg-surface p-3">
                  <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
                    <Input
                      size="sm"
                      label="Field Name"
                      placeholder="Enter a name e.g. PO Number"
                      value={f.label}
                      error={submitted && !f.label.trim() ? 'Enter a field name.' : undefined}
                      onChange={(e) => patch({ fields: draft.fields.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })}
                    />
                    <Input
                      size="sm"
                      label="Example"
                      placeholder="Enter an example e.g. PO-48213"
                      value={f.example ?? ''}
                      onChange={(e) => patch({ fields: draft.fields.map((x, j) => (j === i ? { ...x, example: e.target.value } : x)) })}
                    />
                    <Checkbox
                      label="Required"
                      checked={f.required}
                      onChange={(on) => patch({ fields: draft.fields.map((x, j) => (j === i ? { ...x, required: on } : x)) })}
                    />
                  </div>
                  <Tooltip title="Remove Field">
                    <Button
                      variant="tertiary"
                      size="sm"
                      iconOnly
                      aria-label={`Remove ${f.label || 'field'}`}
                      onClick={() => patch({ fields: draft.fields.filter((_, j) => j !== i) })}
                    >
                      <DeleteOutline sx={{ fontSize: 18 }} />
                    </Button>
                  </Tooltip>
                </li>
              ))}
            </ul>
          )}
          <div>
            <Button
              variant="secondary"
              size="sm"
              startIcon={<AddOutlined />}
              onClick={() =>
                patch({ fields: [...draft.fields, { id: `f-${Math.random().toString(36).slice(2, 8)}`, label: '', required: false }] })
              }
            >
              Add Field
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
