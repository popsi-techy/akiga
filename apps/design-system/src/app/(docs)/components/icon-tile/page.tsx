'use client';

import * as React from 'react';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Card, IconTile, StatusChip } from '@ds/components';

const ROWS = [
  { icon: <SyncOutlined />, title: 'Entitlement Fetch', meta: 'Aug 11, 2026 · 5:48 PM' },
  { icon: <PersonAddAltOutlined />, title: 'Assigned Global Administrator to Liam Turner', meta: 'Aug 9, 2026 · 9:12 AM · Catherine Brown' },
];

export default function IconTileDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Icon Tile"
        description="The square that leads a list row: an outlined glyph on a tinted ground. Same footprint and corner as the entity Avatar, so a list of events lines up with a list of named things."
      />

      <Section title="Tones">
        <Example label="brand · danger · warning · success · info · neutral">
          <div className="flex items-center gap-3">
            <IconTile icon={<SyncOutlined />} />
            <IconTile tone="danger" icon={<ErrorOutlineOutlined />} label="Critical" />
            <IconTile tone="warning" icon={<WarningAmberOutlined />} label="Warning" />
            <IconTile tone="success" icon={<CheckCircleOutlined />} />
            <IconTile tone="info" icon={<InfoOutlined />} />
            <IconTile tone="neutral" icon={<TuneOutlined />} />
          </div>
        </Example>
        <Example label="sm · md · lg">
          <div className="flex items-center gap-3">
            <IconTile size="sm" icon={<SyncOutlined />} />
            <IconTile size="md" icon={<SyncOutlined />} />
            <IconTile size="lg" icon={<SyncOutlined />} />
          </div>
        </Example>
      </Section>

      <Section title="In a list row">
        <Example label="tile · title over meta · trailing status">
          <div className="w-full max-w-md">
            <Card title="Recent activity" padding="none">
              <ul className="divide-y divide-border-subtle">
                {ROWS.map((r) => (
                  <li key={r.title} className="flex items-center gap-3 py-3">
                    <IconTile icon={r.icon} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body-sm-strong text-text-primary">{r.title}</p>
                      <p className="mt-0.5 truncate text-caption text-text-secondary">{r.meta}</p>
                    </div>
                    <StatusChip intent="success" label="Success" />
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'icon', type: 'ReactNode', description: 'An outlined MUI icon; the tile sizes it.' },
            { name: 'tone', type: "'brand' | 'danger' | 'warning' | 'success' | 'info' | 'neutral'", default: "'brand'", description: 'brand for ordinary items; a status tone when the row is about that state.' },
            { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: '28 / 36 / 40px. md is the list-row size.' },
            { name: 'label', type: 'string', description: 'Accessible name when the tile carries meaning (e.g. a severity). Omit for decoration.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Pick the glyph for what the row is — a sync, a grant, a severity.',
            'Use brand for ordinary rows; reserve status tones for rows about that state.',
            'Pass label when the tile carries information the text does not.',
          ]}
          donts={[
            'Don’t round it further or hand-roll a tile — the corner matches the entity Avatar.',
            'Don’t use it for a person or named entity; that is an Avatar.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { IconTile } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
