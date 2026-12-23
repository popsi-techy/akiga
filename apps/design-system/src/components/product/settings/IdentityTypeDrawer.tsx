'use client';

import * as React from 'react';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import {
  Avatar,
  Button,
  Drawer,
  InfoBanner,
  Input,
  MultiSelect,
  FormSection,
  Select,
  SettingsNested,
  SettingsNestedRow,
  SettingsRow,
  SettingsStack,
  Switch,
  useToast,
} from '@ds/components';
import { activeVersion, listOnboardingForms } from '@/data/onboarding-forms';
import { FORMS_HREF } from '@/components/product/onboarding-forms/labels';
import {
  getIdentityType,
  identityTypeNameTaken,
  onboardingPeople,
  saveIdentityType,
  type IdentityTypeDraft,
} from '@/data/external-onboarding';

const EMPTY: IdentityTypeDraft = {
  name: '',
  identityClass: 'external',
  description: '',
  permanent: false,
  defaultDays: 90,
  maxDays: 180,
  onboarding: true,
  requesters: [],
  formId: null,
};

/**
 * Add or edit an identity type on one form: what the type is, how long its access lasts, and, for an
 * external type, who may onboard its people and with which form. An internal type comes from the HR
 * source and is never onboarded by hand, so it gets no onboarding section.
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
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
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
  const people = onboardingPeople();
  const forms = React.useMemo(() => (open ? listOnboardingForms() : []), [open]);

  const save = () => {
    setSubmitted(true);
    if (nameError || lengthError) return;
    saveIdentityType(
      {
        ...draft,
        name,
        // An internal type is never onboarded by hand, so it keeps no requesters or form.
        ...(external ? {} : { onboarding: false, requesters: [], formId: null }),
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
      <div className="flex flex-col">
        <FormSection title="Basic Details" icon={<ListAltOutlined sx={{ fontSize: 18 }} />}>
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
            />
            <Input
              label="Name"
              required
              placeholder="Enter a name e.g. Contractor"
              value={draft.name}
              error={submitted ? nameError : undefined}
              onChange={(e) => patch({ name: e.target.value })}
            />
            <Input
              label="Description"
              multiline
              minRows={2}
              placeholder="Describe who this type is for e.g. People hired through a staffing agency"
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
        </FormSection>
        <FormSection spaced title="Access Length" icon={<ScheduleOutlined sx={{ fontSize: 18 }} />}>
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
        </FormSection>
        {external && (
          <FormSection spaced title="External Onboarding" icon={<PersonAddAltOutlined sx={{ fontSize: 18 }} />}>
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
                  <Select
                    label="Onboarding Form"
                    placeholder="Select a form"
                    searchable
                    searchPlaceholder="Search forms"
                    // Only forms with an active version: a draft has nothing for requesters to fill in yet.
                    options={forms
                      .filter((f) => activeVersion(f) || f.id === draft.formId)
                      .map((f) => ({
                        value: f.id,
                        label: f.name,
                        icon: <Avatar name={f.name} size="s" kind="entity" />,
                        description: f.description || undefined,
                      }))}
                    value={draft.formId ?? ''}
                    onChange={(id) => patch({ formId: id || null })}
                    menuAction={{ label: 'Manage External Onboarding Forms', href: FORMS_HREF, newTab: true }}
                  />
                </>
              )}
          </FormSection>
        )}
      </div>
    </Drawer>
  );
}
