'use client';

import * as React from 'react';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Button, Drawer, Input, Select, SettingsRow, Switch, Tooltip } from '@ds/components';
import { createEntitlement, updateEntitlement, type CreateEntitlementInput } from '@/data/entitlements-store';
import { listEntitlementTypes } from '@/data/entitlement-types';
import { listApplications } from '@/data/directory';
import { RiskScoreChip } from './RiskScoreChip';

function FieldHint({ text }: { text: string }) {
  return (
    <Tooltip title={text}>
      <span className="inline-flex text-icon">
        <InfoOutlined sx={{ fontSize: 16 }} aria-hidden />
      </span>
    </Tooltip>
  );
}

export function AddEntitlementDrawer({
  open,
  onClose,
  onCreated,
  lockedApplicationId,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  /** Called with the entitlement's id after it is created — or saved, when editing. */
  onCreated: (id: string) => void;
  /** When set, the entitlement is created on this application and the picker is hidden. */
  lockedApplicationId?: string;
  /** Edit this entitlement instead of creating one: the form opens filled, and saves in place. */
  editing?: { id: string } & Omit<CreateEntitlementInput, 'applicationId'>;
}) {
  const [name, setName] = React.useState('');
  const [value, setValue] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [entitlementTypeId, setEntitlementTypeId] = React.useState('');
  const [risk, setRisk] = React.useState('1');
  const [requestable, setRequestable] = React.useState(false);
  const [applicationId, setApplicationId] = React.useState('');
  const [touched, setTouched] = React.useState(false);

  const apps = React.useMemo(() => listApplications(), [open]);
  const types = React.useMemo(() => listEntitlementTypes(), [open]);

  React.useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setValue(editing?.value ?? '');
    setDescription(editing?.description ?? '');
    setEntitlementTypeId(editing?.entitlementTypeId ?? '');
    setRisk(String(editing?.risk ?? 1));
    setRequestable(editing?.requestable ?? false);
    setApplicationId(lockedApplicationId ?? '');
    setTouched(false);
  }, [open, lockedApplicationId, editing?.id]);

  const trimmedName = name.trim();
  const trimmedValue = value.trim();
  const trimmedDescription = description.trim();
  const riskNum = Number.parseInt(risk, 10);
  const riskValid = Number.isFinite(riskNum) && riskNum >= 0 && riskNum <= 100;

  const nameError = touched && !trimmedName ? 'Entitlement name is required.' : undefined;
  const valueError = touched && !trimmedValue ? 'Value is required.' : undefined;
  const descriptionError = touched && !trimmedDescription ? 'Description is required.' : undefined;
  const typeError = touched && !entitlementTypeId ? 'Select an entitlement type.' : undefined;
  const resolvedAppId = lockedApplicationId || applicationId;
  const appError = !lockedApplicationId && touched && !applicationId ? 'Select an application.' : undefined;
  const riskError = touched && !riskValid ? 'Enter a risk score from 0 to 100.' : undefined;

  const save = () => {
    setTouched(true);
    if (!trimmedName || !trimmedValue || !trimmedDescription || !entitlementTypeId || !resolvedAppId || !riskValid) {
      return;
    }
    const input: CreateEntitlementInput = {
      name: trimmedName,
      value: trimmedValue,
      description: trimmedDescription,
      entitlementTypeId,
      risk: riskNum,
      requestable,
      applicationId: resolvedAppId,
    };
    if (editing) {
      updateEntitlement(editing.id, input);
      onCreated(editing.id);
      return;
    }
    const created = createEntitlement(input);
    onCreated(created.id);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<ShieldOutlined sx={{ fontSize: 22 }} />}
      title={editing ? 'Edit Entitlement' : 'Add Entitlement'}
      subtitle={
        editing
          ? 'Change how this entitlement is named, described and governed.'
          : 'Create a new entitlement that defines access within this application.'
      }
      width={520}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{editing ? 'Save Entitlement' : 'Create Entitlement'}</Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <Input
            label="Entitlement Name"
            required
            placeholder="Enter the entitlement name e.g. Sales User"
            value={name}
            // `maxLength` is a native input attribute, not a TextField prop — it has to
            // go through `inputProps` to reach the element. It still caps the name at 100.
            inputProps={{ maxLength: 100 }}
            onChange={(e) => setName(e.target.value)}
            error={nameError}
          />
        </div>

        <Input
          label="Value"
          hint="The technical value stored in the target application."
          required
          placeholder="Enter the value e.g. sales_user"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={valueError}
        />

        <Input
          label="Description"
          required
          placeholder="Describe the access it grants e.g. Edit Opportunities in Salesforce"
          multiline
          minRows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={descriptionError}
        />

        <SettingsRow
          surface="subtle"
          title="Entitlement Type"
          titleAdornment={
            <>
              <span aria-hidden className="text-danger">*</span>
              <FieldHint text="The category of access this entitlement represents." />
            </>
          }
        >
          <div className="w-56">
            <Select
              ariaLabel="Entitlement Type"
              required
              placeholder="Select entitlement type"
              value={entitlementTypeId}
              onChange={setEntitlementTypeId}
              error={typeError}
              options={types.map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
        </SettingsRow>

        {/* Risk and Requestable are settings on the entitlement, so each is a grey row: the label
            on the left, its control on the right. */}
        <div className="rounded-lg bg-subtle px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-body-sm-strong text-text-primary">
              Risk Score
              <span aria-hidden className="text-danger">
                *
              </span>
              <FieldHint text="0 is lowest risk; 100 is critical." />
            </span>
            {/* The reading, then the number that sets it — the field ends the row at the right edge. */}
            <div className="flex items-center gap-3">
              {riskValid ? <RiskScoreChip score={riskNum} showLabel /> : null}
              <div className="w-20">
                <Input
                  aria-label="Risk Score"
                  type="number"
                  inputProps={{ min: 0, max: 100 }}
                  value={risk}
                  onChange={(e) => setRisk(e.target.value)}
                />
              </div>
            </div>
          </div>
          {riskError ? <p className="mt-1.5 text-right text-caption text-danger">{riskError}</p> : null}
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg bg-subtle px-4 py-3">
          <span className="inline-flex items-center gap-1.5 text-body-sm-strong text-text-primary">
            Requestable
            <FieldHint text="When on, end users can request this entitlement through the portal." />
          </span>
          <Switch
            checked={requestable}
            onChange={(_, checked) => setRequestable(checked)}
            aria-label="Requestable"
          />
        </div>

        {/* Always shown, so the form says where the entitlement lives; opened from an application
            it is that application, and fixed. */}
        <SettingsRow
          surface="subtle"
          title="Application"
          titleAdornment={
            <>
              <span aria-hidden className="text-danger">*</span>
              <FieldHint text="The application this entitlement belongs to." />
            </>
          }
        >
          <div className="w-56">
            <Select
              ariaLabel="Application"
              required
              placeholder="Select application"
              value={lockedApplicationId || applicationId}
              onChange={setApplicationId}
              disabled={Boolean(lockedApplicationId)}
              error={appError}
              searchable
              searchPlaceholder="Search applications"
              options={apps.map((a) => ({ value: a.id, label: a.name }))}
            />
          </div>
        </SettingsRow>
      </div>
    </Drawer>
  );
}
