'use client';

import * as React from 'react';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import { Button, Drawer, Input, useToast } from '@ds/components';
import { createOnboardingForm, formNameTaken, getOnboardingForm, updateFormDetails, type FormTemplate } from '@/data/onboarding-forms';

/**
 * Create a form (blank, or from a template's fields), or rename an existing one.
 * A new form starts as a Version 1 draft and opens in the builder.
 */
export function FormDetailsDrawer({
  open,
  formId,
  onClose,
  onSaved,
  template,
  initialName,
}: {
  open: boolean;
  /** Edit this form's details; omit to create one. */
  formId?: string;
  onClose: () => void;
  onSaved: (id: string) => void;
  /** Creating from a template: its fields, and its name and summary as the starting text. */
  template?: FormTemplate | null;
  /** The starting name when creating. */
  initialName?: string;
}) {
  const toast = useToast();
  const editing = Boolean(formId);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const f = getOnboardingForm(formId);
    setName(f?.name ?? initialName ?? '');
    setDescription(f?.description ?? template?.summary ?? '');
    setSubmitted(false);
  }, [open, formId, template, initialName]);

  const nameError = !name.trim() ? 'Enter a name.' : formNameTaken(name, formId) ? 'This name is already in use.' : undefined;

  const save = () => {
    setSubmitted(true);
    if (nameError) return;
    if (formId) {
      updateFormDetails(formId, { name, description });
      toast.success('Form details saved.');
      onSaved(formId);
    } else {
      const f = createOnboardingForm({ name, description, fields: template ? structuredClone(template.fields) : undefined });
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
      subtitle={editing ? 'The name and description admins see in the form library.' : 'It starts as a draft. Add fields, then activate it.'}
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
    </Drawer>
  );
}
