'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { Button, Drawer, Input, Select, SettingsNested, SettingsRow, Tooltip, useToast } from '@ds/components';
import {
  CLASSIFICATION_OPERATORS,
  IDENTITY_TYPES,
  blankClassificationRule,
  getIdentityClassification,
  saveIdentityClassification,
  type ClassificationRule,
  type IdentityClassification,
} from '@/data/identity-classification';

const TYPE_OPTIONS = IDENTITY_TYPES.map((t) => ({ value: t.value, label: t.label }));
const OPERATOR_OPTIONS = CLASSIFICATION_OPERATORS.map((o) => ({ value: o.value, label: o.label }));

/**
 * Identity classification — the type given to user identities from an application's app accounts.
 *
 * One form in one drawer, laid out as settings wells: the default type, then optional rules that
 * give some user identities a different type based on an app account field. The rules are edited in place — no second
 * drawer — and Cancel / Save classification sit in the drawer's footer. Opened from the
 * sub-row under the account-import event (Accounts Fetch on REST, User import on SCIM).
 */
export function IdentityClassificationDrawer({
  open,
  applicationId,
  applicationName,
  onClose,
  onSaved,
}: {
  open: boolean;
  applicationId: string;
  applicationName: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = React.useState<IdentityClassification>(() => getIdentityClassification(applicationId));
  const [touched, setTouched] = React.useState(false);

  // Fresh from the store every time it opens, so Cancel never leaves edits behind.
  React.useEffect(() => {
    if (!open) return;
    setDraft(getIdentityClassification(applicationId));
    setTouched(false);
  }, [open, applicationId]);

  const patch = (p: Partial<IdentityClassification>) => setDraft((d) => ({ ...d, ...p }));
  const updateRule = (id: string, p: Partial<ClassificationRule>) =>
    setDraft((d) => ({ ...d, rules: d.rules.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  const addRule = () => setDraft((d) => ({ ...d, rules: [...d.rules, blankClassificationRule(d.rules.length)] }));
  const removeRule = (id: string) => setDraft((d) => ({ ...d, rules: d.rules.filter((r) => r.id !== id) }));

  const field = draft.classifyBasedOn.trim();
  const started = draft.rules.filter((r) => r.value.trim() !== '' || r.identityType !== '');
  const hasRules = draft.rules.length > 0;

  const save = () => {
    setTouched(true);
    const ruleGap = started.length > 0 && (field === '' || started.some((r) => r.value.trim() === '' || r.identityType === ''));
    if (draft.defaultIdentityType === '' || ruleGap) {
      toast.error('Some required fields are still empty.');
      return;
    }
    saveIdentityClassification({
      applicationId,
      defaultIdentityType: draft.defaultIdentityType,
      classifyBasedOn: started.length > 0 ? field : '',
      rules: started,
    });
    toast.success('Identity classification saved.');
    onSaved?.();
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<BadgeOutlined sx={{ fontSize: 22 }} />}
      title="Identity classification"
      subtitle={`The type given to user identities created from ${applicationName}'s app accounts.`}
      width={760}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save classification</Button>
        </>
      }
    >
      {/* Two settings wells, the same pattern as the Configure tab: each well names its
          setting with a short description, the control sits on the right, and the rules
          open into a white nested panel under their well. */}
      <div className="flex flex-col gap-3">
        <SettingsRow
          surface="subtle"
          title="Default identity type"
          description="Applied to every user identity from this application unless a rule matches."
        >
          <div className="w-48">
            <Select
              ariaLabel="Default identity type"
              size="sm"
              options={TYPE_OPTIONS}
              value={draft.defaultIdentityType}
              onChange={(v) => patch({ defaultIdentityType: v as IdentityClassification['defaultIdentityType'] })}
              placeholder="Select identity type"
              required
              error={touched && draft.defaultIdentityType === '' ? 'Select an identity type.' : undefined}
            />
          </div>
        </SettingsRow>

        <SettingsRow
          surface="subtle"
          title="Classification rules"
          description="Overrides the default type when an app account field matches. Rules apply in listed order."
          nested={
            hasRules ? (
              <SettingsNested>
                {/* One flow, left to right: the app account field the rules read, then each
                    rule's condition, value and the identity type it gives. The field is shared, so
                    it sits once beside the first rule; the headers line up over every column. */}
                <div className="py-4">
                  <div className="grid grid-cols-[140px_96px_minmax(0,1fr)_168px_32px] gap-x-2">
                    <span className="text-caption-medium text-text-secondary">App account field</span>
                    <span className="text-caption-medium text-text-secondary">Condition</span>
                    <span className="text-caption-medium text-text-secondary">Value</span>
                    <span className="text-caption-medium text-text-secondary">Identity type</span>
                    <span aria-hidden />
                  </div>
                  <div className="mt-1.5 flex items-start gap-2">
                    <div className="w-[140px] shrink-0">
                      <Input
                        aria-label="App account field"
                        placeholder="Enter field e.g. userType"
                        value={draft.classifyBasedOn}
                        onChange={(e) => patch({ classifyBasedOn: e.target.value })}
                        error={touched && started.length > 0 && field === '' ? 'Required.' : undefined}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <ol className="space-y-2" aria-label="Classification rules">
                        {draft.rules.map((rule, index) => (
                          <li
                            key={rule.id}
                            className="grid grid-cols-[96px_minmax(0,1fr)_168px_32px] items-start gap-x-2"
                          >
                            <Select
                              ariaLabel={`Rule ${index + 1} condition`}
                              options={OPERATOR_OPTIONS}
                              value={rule.operator}
                              onChange={(v) => updateRule(rule.id, { operator: v as ClassificationRule['operator'] })}
                            />
                            <Input
                              aria-label={`Rule ${index + 1} value`}
                              placeholder="Enter value e.g. vendor"
                              value={rule.value}
                              onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                              error={touched && rule.identityType !== '' && rule.value.trim() === '' ? 'Required.' : undefined}
                            />
                            <Select
                              ariaLabel={`Rule ${index + 1} identity type`}
                              placeholder="Select type"
                              options={TYPE_OPTIONS}
                              value={rule.identityType}
                              onChange={(v) => updateRule(rule.id, { identityType: v as ClassificationRule['identityType'] })}
                              error={touched && rule.value.trim() !== '' && rule.identityType === '' ? 'Required.' : undefined}
                            />
                            <Tooltip title="Remove rule">
                              <button
                                type="button"
                                onClick={() => removeRule(rule.id)}
                                aria-label={`Remove rule ${index + 1}`}
                                className="grid h-9 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                              >
                                <DeleteOutline sx={{ fontSize: 18 }} />
                              </button>
                            </Tooltip>
                          </li>
                        ))}
                      </ol>

                      {/* Add sits under the rules it grows. */}
                      <Button variant="secondary" size="xs" startIcon={<AddOutlined />} className="mt-3" onClick={addRule}>
                        Add rule
                      </Button>
                    </div>
                  </div>
                </div>
              </SettingsNested>
            ) : undefined
          }
        >
          {/* Starts the first rule; once rules exist, Add rule lives under the list. */}
          {hasRules ? null : (
            <Button variant="secondary" size="xs" startIcon={<AddOutlined />} onClick={addRule}>
              Add rule
            </Button>
          )}
        </SettingsRow>
      </div>
    </Drawer>
  );
}

export default IdentityClassificationDrawer;
