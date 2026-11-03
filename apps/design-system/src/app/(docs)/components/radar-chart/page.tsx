import { PageHeader, Section, Example, PropsTable } from '@/components/docs/primitives';
import { RadarChart, Card } from '@ds/components';

const AXES = [
  { id: 'apps', label: 'Applications' },
  { id: 'ents', label: 'Entitlements' },
  { id: 'tech', label: 'Technical Roles' },
  { id: 'biz', label: 'Business Roles' },
  { id: 'priv', label: 'Privileged Access' },
  { id: 'risk', label: 'Average Risk' },
];

export default function RadarChartDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Radar Chart"
        description="A lightweight SVG radar (no chart library) for comparing the shape of a few series across the same measures: one user identity's access against the average member of their peer groups. Each axis is scaled to its own maximum; hover an axis for real values."
      />

      <Section title="Basic">
        <Example label="one emphasised series against two">
          <Card className="w-fit p-5">
            <RadarChart
              axes={AXES}
              series={[
                { id: 'ny', label: 'New York Office average', color: 'var(--ds-color-chart-series2)', values: { apps: 3, ents: 4, tech: 1, biz: 1, priv: 1, risk: 41 } },
                { id: 'ft', label: 'Full-time Employees average', color: 'var(--ds-color-chart-series3)', values: { apps: 2.5, ents: 3, tech: 0.6, biz: 0.8, priv: 1.2, risk: 38 } },
                { id: 'me', label: 'Liam Turner', color: 'var(--ds-color-chart-series1)', emphasis: true, values: { apps: 3, ents: 7, tech: 1, biz: 1, priv: 6, risk: 66 } },
              ]}
              ariaLabel="Liam Turner's access compared with the average member of each peer group"
            />
          </Card>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'axes', type: 'RadarAxis[]', description: '{ id, label, format? }. Five to eight measures; format renders a raw value in the tooltip and table.' },
            { name: 'series', type: 'RadarSeries[]', description: '{ id, label, color, values, emphasis? }. Two to four series; color is a chart.series token in fixed order.' },
            { name: 'size', type: 'number', default: '360', description: 'Width and height of the plot (px).' },
            { name: 'rings', type: 'number', default: '4', description: 'Concentric grid rings.' },
            { name: 'ariaLabel', type: 'string', description: 'What the chart compares; also the caption of the hidden data table.' },
          ]}
        />
      </Section>
    </>
  );
}
