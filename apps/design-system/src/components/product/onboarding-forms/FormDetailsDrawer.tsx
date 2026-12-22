'use client';

import * as React from 'react';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import { Button, Drawer, Input, RadioCardGroup, Select, useToast } from '@ds/components';
import {
  createOnboardingForm,
  formNameTaken,
  getOnboardingForm,
  listOnboardingForms,
  updateFormDetails,
} from '@/data/onboarding-forms';

/**
 * Create a form (blank, or as a copy of another form's latest fields), or rename an existing one.
 * A new form starts as a v1 draft and opens in the builder.
 */
export function FormDetailsDrawer({
  open,
  formId,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Edit this form's details; omit to create one. */
  formId?: string;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const toast = useToast();
  const editing = Boolean(formId);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [start, setStart] = React.useState<'blank' | 'copy'>('blank');
  const [copyFrom, setCopyFrom] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  const forms = React.useMemo(() => (open ? listOnboardingForms() : []), [open]);

  React.useEffect(() => {
    if (!open) return;
    const f = getOnboardingForm(formId);
    setName(f?.name ?? '');
    setDescription(f?.description ?? '');
    setStart('blank');
    setCopyFrom('');
    setSubmitted(false);
  }, [open, formId]);

  const nameError = !name.trim() ? 'Enter a name.' : formNameTaken(name, formId) ? 'This name is already in use.' : undefined;
  const copyError = start === 'copy' && !copyFrom ? 'Select a form to copy.' : undefined;

  const save = () => {
    setSubmitted(true);
    if (nameError || copyError) return;
    if (formId) {
      updateFormDetails(formId, { name, description });
      toast.success('Form details saved.');
      onSaved(formId);
    } else {
      const f = createOnboardingForm({ name, description, copyFromId: start === 'copy' ? copyFrom : undefined });
      toast.success('Form created as a draft.');
      onSaved(f.id);
    }
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<ListAltOutlined sx={{ fontSize: 22 }} />}
      title={editing ? 'Form Details' : 'Create Form'}
      subtitle={editing ? 'The name and description admins see in the form library.' : 'It starts as a draft. Add fields, then publish it.'}
      width={520}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{editing ? 'Save' : 'Create Form'}</Button>
        </>
      }
    >
        <Input
          label="Name"
          required
          placeholder="Enter a name e.g. Contractor Onboarding"
          value={name}
          error={submitted ? nameError : undefined}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Description"
          multiline
          minRows={2}
          placeholder="Enter who the form is for e.g. People hired through a staffing agency"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        {!editing && forms.length > 0 ? (
          <>
            <div>
              <p className="mb-1.5 text-body-sm-strong text-text-primary">Start From</p>
              <RadioCardGroup
              ariaLabel="Start from"
              columns={2}
              value={start}
              onChange={(v) => setStart(v as 'blank' | 'copy')}
              options={[
                { value: 'blank', label: 'Blank Form', description: 'Only what every request asks.' },
                { value: 'copy', label: 'Copy of a Form', description: 'Its latest fields, to change from there.' },
              ]}
              />
            </div>
            {start === 'copy' ? (
              <Select
                label="Form to Copy"
                required
                placeholder="Select a form"
                options={forms.map((f) => ({ value: f.id, label: f.name }))}
                value={copyFrom}
                onChange={setCopyFrom}
                error={submitted ? copyError : undefined}
                fullWidth
              />
            ) : null}
          </>
        ) : null}
    </Drawer>
  );
}
