import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import WorkOutline from '@mui/icons-material/WorkOutline';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Card, InfoRow, InfoRowGroup, Avatar } from '@ds/components';
import Person from '@mui/icons-material/Person';
import { infoIcon } from '@/components/product/directory';

export default function InfoRowDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="InfoRow"
        description="Label/value rows for framed Card flush lists. Laid out like a two-column table: values share one left edge so short and long labels don’t shift the value column. A leading icon is the default on a scan list; omit it on every row in a tight peek. Pair with InfoRowGroup and Card padding=&quot;none&quot;."
      />

      <Section title="Basic" description="Wrap rows in InfoRowGroup so the value column lines up.">
        <Example label="table columns — values left-aligned">
          <div className="w-full max-w-sm">
            <Card title="Information" padding="none">
              <InfoRowGroup>
                <InfoRow icon={infoIcon.department} label="Department" value="IT" />
                <InfoRow icon={infoIcon.jobTitle} label="Job title" value="Cloud Architect" />
                <InfoRow icon={infoIcon.person} label="Manager" value="Nadia Rahman" />
              </InfoRowGroup>
            </Card>
          </div>
        </Example>
      </Section>

      <Section title="Under a profile header" description="A group sits happily beneath other content in the same card — here an avatar block, divided by the same hairline the rows use.">
        <Example label="profile card">
          <div className="w-full max-w-sm">
            <Card
              title="Violated by"
              icon={<Person />}
              padding="none"
            >
              <div className="flex items-center gap-3 border-b border-border py-3">
                <Avatar name="Henry Adams" size="md" kind="person" />
                <div className="min-w-0">
                  <div className="text-body-strong text-text-primary">Henry Adams</div>
                  <div className="truncate text-caption text-text-secondary">
                    henry.adams@acme.com
                  </div>
                </div>
              </div>
              <InfoRowGroup>
                <InfoRow
                  icon={<ApartmentOutlined sx={{ fontSize: 18 }} />}
                  label="Department"
                  value="IT"
                />
                <InfoRow
                  icon={<WorkOutline sx={{ fontSize: 18 }} />}
                  label="Job title"
                  value="Cloud Architect"
                />
              </InfoRowGroup>
            </Card>
          </div>
        </Example>
      </Section>

      <Section
        title="Emphasis"
        description="Which half of the pair carries the weight. Set it on the group — a group with two emphases has no hierarchy left to read."
      >
        <Example label="value (default) — the label names the field, the value answers">
          <Card padding="none" className="w-full max-w-md">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.person} label="Owner" value="Marcus Lee" />
              <InfoRow icon={infoIcon.department} label="Department" value="IT" />
            </InfoRowGroup>
          </Card>
        </Example>
        <Example label='emphasis="label" — for a summary read cold, e.g. a peek drawer'>
          <Card padding="none" className="w-full max-w-md">
            <InfoRowGroup emphasis="label">
              <InfoRow icon={infoIcon.person} label="Owner" value="Marcus Lee" />
              <InfoRow icon={infoIcon.department} label="Department" value="IT" />
            </InfoRowGroup>
          </Card>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'label', type: 'string', description: 'Label cell. Column width follows the widest label in the group.' },
            { name: 'value', type: 'ReactNode', description: 'Value cell — left-aligned; all values share the same start edge.' },
            { name: 'icon', type: 'ReactNode', description: 'Leading icon in the label cell, outlined at 18px. Default on a scan list. Omit on every row in a group — never on one row only. Product code takes these from the shared infoIcon vocabulary. Colour follows the group emphasis: icon.subtle by default, icon.default when the label leads.' },
            { name: 'className', type: 'string', description: 'Applied to the row (e.g. px-4 outside a DS Card gutter).' },
            { name: 'InfoRowGroup', type: 'wrapper', description: 'table w-full — required so rows share one column layout and one emphasis.' },
            { name: 'InfoRowGroup density', type: "'default' | 'comfortable'", default: "'default'", description: 'default: 12px above and below, flush — drawers and peeks. comfortable: 14px, 4px in from each side — overview cards, matching an IconTile list beside them.' },
            { name: 'InfoRowGroup emphasis', type: "'value' | 'label'", default: "'value'", description: 'value: the label is quiet and the value is emphasised — right on a detail rail, where you know the fields and are scanning for what they say. label: the label is emphasised, the value recedes and the icon darkens to icon.default — for a summary read cold, where the reader is learning which fields exist.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Wrap sibling InfoRows in InfoRowGroup.',
            'Use inside Card with padding="none".',
            'Keep values left-aligned in the value column (table layout).',
            'Take icons from the shared infoIcon vocabulary so the same concept looks the same on every page.',
          ]}
          donts={[
            'Don’t right-align or justify-between label/value.',
            'Don’t let values hug the label — they must share a column edge.',
            'Don’t add horizontal padding on the row when Card already supplies the gutter.',
            'Don’t invent a one-off icon for a concept the vocabulary already names — add it there instead.',
            'Don’t mix icon and icon-less rows in the same group — the scan column breaks.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { InfoRow, InfoRowGroup, Card } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
