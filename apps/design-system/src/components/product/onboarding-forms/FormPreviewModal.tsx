'use client';

import * as React from 'react';
import DynamicFormOutlined from '@mui/icons-material/DynamicFormOutlined';
import { Modal } from '@ds/components';
import type { FormField } from '@/data/onboarding-forms';
import { FormReadOnlyCanvas } from './builder/FormReadOnlyCanvas';

/** A form as requesters get it, in a modal: to look before choosing or editing. */
export function FormPreviewModal({
  form,
  typeName,
  chip,
  onClose,
  footer,
}: {
  /** Null keeps it closed. */
  form: { id: string; name: string; description?: React.ReactNode; fields: FormField[] } | null;
  typeName: string;
  /** The status beside the name. */
  chip?: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
}) {
  return (
    <Modal
      open={form !== null}
      onClose={onClose}
      icon={<DynamicFormOutlined sx={{ fontSize: 22 }} />}
      title={
        <span className="flex items-center gap-2">
          {form?.name}
          {chip}
        </span>
      }
      subtitle={form?.description || undefined}
      width={920}
      height="88vh"
      footer={footer}
    >
      {form && (
        <div className="h-full overflow-hidden rounded-md border border-border-subtle">
          <FormReadOnlyCanvas key={form.id} fields={form.fields} typeNames={[typeName]} />
        </div>
      )}
    </Modal>
  );
}
