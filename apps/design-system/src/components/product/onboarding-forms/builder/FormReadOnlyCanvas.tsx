'use client';

import * as React from 'react';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { type FormField } from '@/data/onboarding-forms';
import { FormFieldInput, fieldSpan } from '../FormFieldInput';
import { FormFieldSections } from '../FormSections';
import { StandardSections } from './StandardSections';

/**
 * Read-only twin of the builder canvas, like the workflow overview's flow preview: the same dotted
 * grain and the same paper, with what every request asks on top and the form's own sections below.
 * Fields can be tried, so a reader sees how they behave; nothing is saved.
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
          <section className="rounded-lg bg-subtle p-3" aria-label="Asked on every request">
            <div className="mb-3 flex items-center gap-2">
              <LockOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" />
              <span className="text-body-sm-medium text-text-primary">Asked on every request</span>
            </div>
            <div aria-hidden className="pointer-events-none select-none opacity-70">
              <StandardSections typeNames={typeNames} />
            </div>
          </section>
          <div ref={own} className="flex flex-col gap-4">
          {fields.length ? (
            <FormFieldSections
              fields={fields}
              typeName={typeNames[0]}
              renderField={(f) => (
                <div key={f.id} className={fieldSpan(f)}>
                  <FormFieldInput field={f} value={values[f.id] ?? ''} onChange={(v) => setValues((p) => ({ ...p, [f.id]: v }))} />
                </div>
              )}
            />
          ) : (
            <p className="py-2 text-center text-caption text-text-secondary">No fields beyond what is always asked.</p>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
