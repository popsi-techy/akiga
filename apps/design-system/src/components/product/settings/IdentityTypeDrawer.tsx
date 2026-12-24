'use client';

import * as React from 'react';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import {
  Avatar,
  Button,
  Drawer,
  FormSection,
  InfoBanner,
  Input,
  MultiSelect,
  SettingsNested,
  SettingsNestedRow,
  SettingsRow,
  SettingsStack,
  Switch,
  useToast,
} from '@ds/components';
import { STANDARD_FORM_ID, prebuiltFormFor } from '@/data/onboarding-forms';
import {
  getIdentityType,
  identityTypeNameTaken,
  onboardingPeople,
  saveIdentityType,
  type IdentityType,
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
  globalFormId: STANDARD_FORM_ID,
};

/**
 * Adds or edits an identity type in one place: what it is, how long its access lasts and, for an
 * external type, who can onboard its people. Its onboarding form is chosen on its own page, where
 * there is room to preview it.
 */
export function IdentityTypeDrawer({
  open,
  typeId,
  newClass = 'external',
  startAt,
  onClose,
  onSaved,
}: {
  open: boolean;
  typeId: string | null;
  /** The class of a type being added. */
  newClass?: IdentityTypeDraft['identityClass'];
  /** Open scrolled to External Onboarding, for a nudge about it. */
  startAt?: 'access' | 'onboarding';
  onClose: () => void;
  onSaved: (type: IdentityType) => void;
}) {
  const toast = useToast();
  const editing = typeId !== null;
  const [draft, setDraft] = React.useState<IdentityTypeDraft>(EMPTY);
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setSubmitted(false);
    const existing = typeId ? getIdentityType(typeId) : undefined;
    // People on the payroll usually have no end date.
    setDraft(existing ? { ...existing } : { ...EMPTY, identityClass: newClass, permanent: newClass === 'internal' });
  }, [open, typeId, newClass]);

  const accessRef = React.useRef<HTMLDivElement>(null);
  const onboardingRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open || !startAt) return;
    // After the drawer has slid in: its body is not laid out before that.
    const t = window.setTimeout(() => (startAt === 'access' ? accessRef : onboardingRef).current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 300);
    return () => window.clearTimeout(t);
  }, [open, startAt]);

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

  const save = () => {
    setSubmitted(true);
    if (nameError || lengthError) return;
    const saved = saveIdentityType(
      {
        ...draft,
        name,
        // An internal type is never onboarded by hand, so it keeps no requesters.
        ...(external ? {} : { onboarding: false, requesters: [] }),
        // A new type starts with the prebuilt form its name points to.
        ...(editing ? {} : { globalFormId: prebuiltFormFor(name).id }),
      },
      typeId ?? undefined,
    );
    toast.success(editing ? 'Identity type saved.' : 'Identity type added.');
    onSaved(saved);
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
      title={editing ? 'Edit Identity Type' : `Add ${external ? 'External' : 'Internal'} Identity Type`}
      subtitle={
        external
          ? editing
            ? 'What it is, how long access lasts and who can onboard its people.'
            : draft.onboarding
              ? 'Set the details here. Next, select its onboarding form.'
              : 'What it is and how long access lasts.'
          : 'What it is and how long access lasts.'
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
            {editing ? 'Save' : external && draft.onboarding ? 'Add and Select Onboarding Form' : 'Add Identity Type'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col">
        <FormSection title="Basic Details" icon={<ListAltOutlined sx={{ fontSize: 18 }} />}>
            {/* A new type takes the class of the tab it is added from, and keeps it: its people, form and requesters depend on it. */}
            {editing && (
              <Input
                label="Identity Class"
                readOnly
                value={external ? 'External' : 'Internal'}
                hint={
                  external
                    ? 'For people outside your organization, such as contractors and vendors. It cannot be changed, because people may already have this type.'
                    : 'For people in your organization, such as employees and interns. It cannot be changed, because people may already have this type.'
                }
              />
            )}
            <Input
              label="Name"
              required
              placeholder={external ? 'Enter a name e.g. Contractor' : 'Enter a name e.g. Intern'}
              value={draft.name}
              error={submitted ? nameError : undefined}
              onChange={(e) => patch({ name: e.target.value })}
            />
            <Input
              label="Description"
              multiline
              minRows={2}
              placeholder={external ? 'Describe who this type is for e.g. People hired through a staffing agency' : 'Describe who this type is for e.g. Students on a summer placement'}
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
        </FormSection>
        <div ref={accessRef}>
        <FormSection spaced title="Access Length" icon={<ScheduleOutlined sx={{ fontSize: 18 }} />}>
            <SettingsStack>
              <SettingsRow
                surface="subtle"
                title="Limit Access Length"
                description={draft.permanent ? 'Access has no end date. It stays until someone removes it.' : 'Access ends on a date.'}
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
                  checked={!draft.permanent}
                  // A type that never had an end date has no lengths yet.
                  onChange={(_, on) =>
                    patch({ permanent: !on, defaultDays: draft.defaultDays || EMPTY.defaultDays, maxDays: draft.maxDays || EMPTY.maxDays })
                  }
                  inputProps={{ 'aria-label': 'Limit access length' }}
                />
              </SettingsRow>
            </SettingsStack>
            {submitted && lengthError ? <p className="text-body-sm text-[var(--ds-color-status-danger-fg)]">{lengthError}</p> : null}
        </FormSection>
        </div>
        {external && (
          <div ref={onboardingRef}>
          <FormSection spaced title="External Onboarding" icon={<PersonAddAltOutlined sx={{ fontSize: 18 }} />}>
              <SettingsStack>
                <SettingsRow
                  surface="subtle"
                  title="Allow External Onboarding"
                  description="Let requesters onboard external users of this type."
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
                    searchPlaceholder="Search by name or email e.g. Priya Sharma"
                    placeholder="Select requesters"
                    options={people.map((p) => ({ value: p.id, label: p.name, description: p.email, icon: <Avatar name={p.name} size="sm" kind="person" /> }))}
                    value={draft.requesters.map((r) => r.id)}
                    onChange={(ids) => patch({ requesters: people.filter((p) => ids.includes(p.id)) })}
                  />
                  <InfoBanner description="Each request still needs the sponsor's approval before access starts. Administrators can onboard any type without being added here." />
                </>
              )}
          </FormSection>
          </div>
        )}
      </div>
    </Drawer>
  );
}
