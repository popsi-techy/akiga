'use client';

import * as React from 'react';
import { PageHeader, Section, PropsTable, DoDont } from '@/components/docs/primitives';
import { PathName } from '@ds/components';

const SAMPLES = [
  'GitHub/Folder 1/Folder A/Folder A1/file.pdf : Read',
  'GitHub/Engineering/Quarterly Reviews/Archive 2026/quarterly-review-summary-final.pdf : Read and Download for External Sharing',
  'Org Admin',
];
const WIDTHS = [520, 320, 220, 140];

export default function PathNameDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Path Name"
        description="A long name that is a path, shortened in the order its parts matter: the folders in between go first, then the file, then the application, and the access level last. The full name is always the tooltip."
      />

      <Section
        title="Shortening stages"
        description="The same names at narrower widths. It measures the real width, so it re-fits as a column resizes."
      >
        <div className="flex flex-col gap-5">
          {SAMPLES.map((text) => (
            <div key={text} className="flex flex-col gap-2">
              {WIDTHS.map((w) => (
                <div key={w} className="flex items-center gap-3">
                  <span className="w-12 shrink-0 text-right text-caption tabular-nums text-text-tertiary">{w}px</span>
                  <div className="rounded-md bg-subtle px-2 py-1.5" style={{ width: w }}>
                    <PathName text={text} className="text-body-sm-strong text-text-primary" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'text', type: 'string', description: 'The full name, e.g. "GitHub/Folder 1/file.pdf : Read".' },
            { name: 'className', type: 'string', description: 'Typography and colour. The component owns only its layout.' },
            { name: 'separator', type: 'string', default: "'/'", description: 'Splits the path into segments.' },
            { name: 'qualifierSeparator', type: 'string', default: "' : '", description: 'Splits off the access level, the last part to shorten.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use it wherever an entitlement name can be a path: tables, chips, request items.',
            'Give it a width to fit: a table cell, or a parent with min-w-0.',
            'Keep the access level after " : " so it is the last thing to go.',
          ]}
          donts={[
            'Do not use it for prose or descriptions. Those wrap or clamp.',
            'Do not truncate a path with CSS alone. It cuts the file and access level first.',
          ]}
        />
      </Section>
    </>
  );
}
