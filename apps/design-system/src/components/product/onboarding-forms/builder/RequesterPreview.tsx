'use client';

import * as React from 'react';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import { Button } from '@ds/components';
import { type FormField } from '@/data/onboarding-forms';
import { FormFieldInput, fieldSpan } from '../FormFieldInput';
import { FormFieldSections } from '../FormSections';
import { StandardSections } from './StandardSections';

/**
 * The form as a requester fills it in the Onboard External User drawer: what every request asks,
 * then this form's own sections. Fillable, so it can be tried; nothing is ever sent.
 */
export function RequesterPreview({ fields, typeNames }: { fields: FormField[]; typeNames: string[] }) {
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [round, setRound] = React.useState(0);

  const reset = () => {
    setValues({});
    setRound((r) => r + 1);
  };

  return (
    <div className="ds-scroll min-h-0 flex-1 overflow-y-auto bg-sunken">
      <div className="sticky top-0 z-raised flex items-center justify-between gap-3 border-b border-border bg-canvas px-6 py-2.5">
        <p className="text-body-sm text-text-secondary">
          What a requester sees when they ask to onboard someone with this form. Try it: nothing is sent.
        </p>
        <Button variant="tertiary" size="sm" startIcon={<RestartAltOutlined />} onClick={reset}>
          Clear Answers
        </Button>
      </div>

      <div className="px-6 py-8">
        {/* The drawer body, at the drawer's width. */}
        <div key={round} className="mx-auto flex max-w-[640px] flex-col gap-4 rounded-xl bg-surface px-6 py-5 shadow-md ring-1 ring-border">
          <StandardSections typeNames={typeNames} />
          <FormFieldSections
            fields={fields}
            typeName={typeNames[0]}
            renderField={(f) => (
              <div key={f.id} className={fieldSpan(f)}>
                <FormFieldInput field={f} value={values[f.id] ?? ''} onChange={(v) => setValues((p) => ({ ...p, [f.id]: v }))} />
              </div>
            )}
          />
        </div>
      </div>
    </div>
  );
}
