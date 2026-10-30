'use client';

import * as React from 'react';
import { PageHeader, Section, PropsTable, DoDont } from '@/components/docs/primitives';
import { ColumnChart } from '@ds/components';

const WEEK = [
  { label: 'Mon', value: 3120 },
  { label: 'Tue', value: 3740 },
  { label: 'Wed', value: 3510 },
  { label: 'Thu', value: 4280 },
  { label: 'Fri', value: 3960 },
  { label: 'Sat', value: 1820 },
  { label: 'Sun', value: 1140 },
];

export default function ColumnChartDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Column Chart"
        description="One measure over ordered steps — days, hours, weeks. The time-series sibling of Bar Chart and Donut Chart."
      />

      <Section
        title="How did this move over time"
        description="Bar Chart ranks named things; Donut Chart splits a whole. Column Chart plots a sequence, where the left-to-right order is the meaning — so it never sorts. Columns rather than a line: at seven to fourteen points each step is read exactly, each is its own hover target, and nothing is drawn between days that were never measured."
      >
        <div className="max-w-xl rounded-xl border border-border bg-surface p-5">
          <div className="mb-4 text-body-sm-strong text-text-secondary">API calls, last 7 days</div>
          <ColumnChart columns={WEEK} unit="API calls" ariaLabel="API calls per day, last 7 days" />
        </div>
      </Section>

      <Section title="Guidance">
        <DoDont
          dos={[
            'Pass the steps in time order; the chart keeps your order.',
            'Keep labels short — "Mon", "09:00", "Wk 32". They sit under narrow columns.',
            'Use one colour: it is one series. Name what is counted with `unit`, so the tooltip reads "Thu · 4,280 API calls".',
            'Keep it to roughly 4–14 columns. Beyond that, aggregate to a coarser step.',
          ]}
          donts={[
            'Don’t use it to rank named things — that is Bar Chart, horizontal so the names stay readable.',
            'Don’t colour columns off the status ramp to mark a high day. A red column reads as danger when the chart is only counting.',
            'Don’t put two measures of different scale on it. Two measures, two charts.',
          ]}
        />
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'columns', type: '{ label: string; value: number }[]', description: 'The steps, in order.' },
            { name: 'color', type: 'string', default: 'chart series 1', description: 'The series colour, as a token.' },
            { name: 'height', type: 'number', default: '180', description: 'Plot height in px, excluding the step labels.' },
            { name: 'unit', type: 'string', description: 'What the value counts, shown in each tooltip.' },
            { name: 'ariaLabel', type: 'string', description: 'Accessible name for the chart.' },
          ]}
        />
      </Section>
    </>
  );
}
