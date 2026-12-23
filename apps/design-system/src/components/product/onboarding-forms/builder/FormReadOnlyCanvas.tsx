'use client';

import * as React from 'react';
import { type FormField } from '@/data/onboarding-forms';
import { FormFieldInput, fieldSpan } from '../FormFieldInput';
import { FormFieldSections } from '../FormSections';
import { StandardSections } from './StandardSections';

/**
 * The form as a requester gets it, on the builder's dotted grain. One plain form: what is fixed and
 * what was added is the builder's concern, so nothing here is locked, dimmed or labelled. Fields can
 * be tried; nothing is saved.
 */
export function FormReadOnlyCanvas({
  fields,
  typeNames,
  startAtFields = false,
}: {
  fields: FormField[];
  typeNames: string[];
  /** Open scrolled to the form's own fields: the part that differs when comparing versions. */
  startAtFields?: boolean;
}) {
  const scroller = React.useRef<HTMLDivElement>(null);
  const own = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (!startAtFields || !scroller.current || !own.current) return;
    const gap = own.current.getBoundingClientRect().top - scroller.current.getBoundingClientRect().top;
    scroller.current.scrollTop += gap - 96;
  }, [startAtFields]);
  const [values, setValues] = React.useState<Record<string, string>>({});
  return (
    <div
      ref={scroller}
      className="ds-scroll h-full overflow-y-auto bg-subtle"
      style={{ backgroundImage: 'radial-gradient(var(--ds-color-border-default) 1px, transparent 1px)', backgroundSize: '20px 20px' }}
    >
      <div className="mx-auto w-full max-w-[760px] px-6 py-8">
        <div className="flex flex-col gap-4 rounded-xl bg-surface p-6 shadow-sm ring-1 ring-border">
          <StandardSections typeNames={typeNames} />
          {fields.length > 0 && (
            <div ref={own} className="flex flex-col gap-4">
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
          )}
        </div>
      </div>
    </div>
  );
}
