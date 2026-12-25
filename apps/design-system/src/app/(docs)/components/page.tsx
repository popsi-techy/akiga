import Link from 'next/link';
import { PageHeader, Section, Card } from '@/components/docs/primitives';

/**
 * The component index, grouped by the job a component does — the same grouping the
 * sidebar uses, so the two never disagree about where something lives. Every entry
 * here has a documented page; when a component ships, it lands in both places.
 */
const groups: { title: string; description: string; items: [string, string, string][] }[] = [
  {
    title: 'Core',
    description: 'The pieces almost every screen is built from.',
    items: [
      ['Button', '/components/button', 'Action trigger — 4 variants, sizes, loading, icons.'],
      ['Icon Button', '/components/icon-button', 'A bare icon with a required name, which is its tooltip.'],
      ['Decision Button', '/components/decision-button', 'One half of a yes or no pair in a row: Certify, Revoke.'],
      ['Pressable', '/components/pressable', 'A row, card or tile that is one button as a whole.'],
      ['Disclosure Header', '/components/disclosure-header', 'The full-width row that opens what is under it.'],
      ['Card', '/components/card', 'Border-first content container with header/footer slots.'],
      ['Avatar', '/components/avatar', 'Rounded identity mark — initials or image, groups.'],
      ['Identity Cell', '/components/identity-cell', 'Table cell for a person or account — 28px avatar, email under the name.'],
      ['App Icon', '/components/app-icon', 'Application mark — real logo, or a first-letter tile.'],
      ['Info Row', '/components/info-row', 'Label/value rows that share one column, for detail rails.'],
      ['Overflow Chips', '/components/overflow-chips', 'A few named things plus a +n that reveals the rest.'],
      ['Path Name', '/components/path-name', 'A long path-style name shortened middle first, keeping the file and access level.'],
      ['Settings', '/components/settings', 'Tenant-admin column: page, section save, stacked gray wells.'],
      ['Status Chip', '/components/status-chip', 'Status & risk pills — one intent→color mapping.'],
      ['Availability', '/components/availability', 'What is down, then what still works — one callout, two stacked lists.'],
      ['Meter', '/components/meter', 'Slim proportion bar for completion and coverage.'],
    ],
  },
  {
    title: 'Forms & Input',
    description: 'Every control shares one height scale, so a toolbar row lines up without adjustment.',
    items: [
      ['Form Section', '/components/form-section', 'Named field group in a Drawer — heading and a hairline, not a card.'],
      ['Input', '/components/input', 'Text field — labels, states, adornments.'],
      ['Text Area', '/components/text-area', 'Fixed-height multi-line text that fades where there is more.'],
      ['Select', '/components/select', 'Single-choice dropdown, matched to Input.'],
      ['Empty State', '/components/empty-state', 'What an empty card shows: icon, message, optional action.'],
      ['JSON View', '/components/json-view', 'A read-only payload: line numbers, colors by type, folding and copy.'],
      ['Skeleton', '/components/skeleton', 'Placeholder blocks that draw a loading page in its real geometry.'],
      ['Spinner', '/components/spinner', 'Something is running and its end is not known.'],
      ['Info Banner', '/components/info-banner', 'A note that is always in view, in a status color.'],
      ['Copy Button', '/components/copy-button', 'The one copy behavior: icon, click, green check and “Copied” — in fields, inline values and on its own.'],
      ['Combobox', '/components/combobox', 'A text field with grouped suggestions — pick one, type your own, or edit what you picked.'],
      ['Last Run Bar', '/components/last-run-bar', 'When a job last ran, how it went, and the action to run it again.'],
      ['Job Progress', '/components/job-progress', 'A slow job in progress: stepped track, current step, cancel, and the result when it ends.'],
      ['Icon Tile', '/components/icon-tile', 'The tinted square that leads a list row — brand or status tone.'],
      ['Timeline', '/components/timeline', 'Dated events with a status-tinted node and a connector.'],
      ['Checkbox', '/components/checkbox', 'The 18px box — checked, mixed, brand or danger tone.'],
      ['Radio', '/components/radio', 'The 18px dot — single choice, in lists and table rows.'],
      ['Switch', '/components/switch', 'On/off toggle — contained thumb inside a pill track.'],
      ['Date Picker', '/components/date-picker', 'Themed month grid — replaces the native date input.'],
      ['Time Picker', '/components/time-picker', '12-hour field over a 24-hour value, three columns.'],
      ['Rich Text Editor', '/components/rich-text-editor', 'Lightweight formatted text for justifications and notes.'],
      ['File Attachment', '/components/file-attachment', 'Optional supporting files — PDF, Word, or image.'],
      ['Click to Edit', '/components/click-to-edit', 'In-place title or description — the field overlays the line.'],
    ],
  },
  {
    title: 'Selection',
    description: 'Choosing one thing, choosing many, and showing what was chosen.',
    items: [
      ['Radio Card Group', '/components/radio-card-group', 'Single-choice selector as icon + label cards.'],
      ['Mode Bar', '/components/mode-bar', 'Equal tiles that pick which body lives below them — pin in a Drawer subheader.'],
      ['Selectable List', '/components/selectable-list', 'Multi-select rows with descriptions and trailing content.'],
      ['Selection Panel', '/components/selection-panel', 'The “what you selected” side panel for multi-select drawers.'],
      ['Selection Dock', '/components/selection-dock', 'Bottom-aligned floating card for bulk work on a list.'],
      ['Picker Slot', '/components/picker-slot', 'One row standing in for a collection chosen in a drawer.'],
      ['Chip Picker', '/components/chip-picker', 'Add, then one chip-plus-pencil capsule that edits the set.'],
      ['Segmented Control', '/components/segmented-control', 'Connected toggle where one segment is always on.'],
      ['Dismiss Button', '/components/dismiss-button', 'The one ✕ that removes an item or clears a selection.'],
      ['Facet Filter Bar', '/components/facet-filter-bar', 'Filter pills on the toolbar, one per facet, applied live.'],
      ['Quick Filter', '/components/quick-filter', 'Standalone filter chips where cleared is a real state.'],
    ],
  },
  {
    title: 'Navigation',
    description: 'Moving between views, sections, and steps.',
    items: [
      ['Tabs', '/components/tabs', 'Detail-page section nav with the brand underline.'],
      ['Nav List', '/components/nav-list', 'Vertical in-panel section switcher with counts.'],
      ['Nav Card', '/components/nav-card', 'Launcher card for landing pages that route into a section.'],
      ['Destination List', '/components/destination-list', 'Two-column destination cards — icon, title, muted description.'],
      ['Menu', '/components/menu', 'Dropdown action menu — the ⋮ row actions.'],
      ['Popover', '/components/popover', 'A small panel under the control that opened it.'],
      ['Stepper', '/components/stepper', 'Numbered progress for short linear flows.'],
      ['Setup Bar', '/components/setup-bar', 'Parked floating strip. Live pattern is Setup Checklist Dock.'],
      ['Setup Checklist Dock', '/components/setup-checklist-dock', 'Right-hand remaining work on a draft object.'],
      ['Setup Progress', '/components/setup-progress', 'Segmented donut counting the steps that gate Activate.'],
      ['Step Tracker', '/components/step-tracker', 'Vertical progress rail beside a multi-step form.'],
    ],
  },
  {
    title: 'Data Display',
    description: 'Reading a lot of records, and summarizing them.',
    items: [
      ['Data Table', '/components/data-table', 'Sortable, selectable, paginated list with states.'],
      ['Directory List Page', '/components/directory-list-page', 'Catalog frame — search, optional filter, fill-height table.'],
      ['Row Actions', '/components/row-actions', 'Peek and remove on a table row — not a kebab.'],
      ['Cell Actions', '/components/cell-actions', 'Actions on a value in a table column, shown on row hover.'],
      ['Text Action', '/components/text-action', 'A blue text action with a leading icon, for an empty value.'],
      ['Stat Tile', '/components/stat-tile', 'KPI tile — label, value, tinted icon.'],
      ['Donut Chart', '/components/donut-chart', 'SVG part-to-whole breakdown.'],
      ['Progress Ring', '/components/progress-ring', 'One percentage as a ring.'],
      ['Radar Chart', '/components/radar-chart', 'Compares the shape of a few series across the same measures.'],
      ['Bar Chart', '/components/bar-chart', 'Horizontal ranked comparison — which of these is biggest.'],
      ['Column Chart', '/components/column-chart', 'One measure over ordered steps — how did this move over time.'],
    ],
  },
  {
    title: 'Canvas',
    description: 'Derived-layout graphs. Nodes are never dragged — position comes from the data.',
    items: [
      ['Flow Canvas', '/components/flow-canvas', 'Builder graph for a sequence — fan-out/merge, quick-insert.'],
      ['Relationship Canvas', '/components/relationship-canvas', 'Layered relationship graph — typed edges, focus dimming.'],
    ],
  },
  {
    title: 'Overlays',
    description: 'Four surfaces, four jobs. Picking the wrong one is the most common overlay mistake.',
    items: [
      ['Drawer', '/components/drawer', 'Right-side panel for long forms and browsing.'],
      ['Filter Drawer', '/components/filter-drawer', 'Two-pane filtering — categories left, options right, staged until Apply.'],
      ['Table Select Drawer', '/components/table-select-drawer', 'Two-pane catalog pick — table left, selection right.'],
      ['Peek Panel', '/components/peek-panel', 'Side-read that takes width from the table beside it.'],
      ['Modal', '/components/modal', 'Centered panel for a short form or a rich decision.'],
      ['Dialog', '/components/dialog', 'Focused prompt for confirmations and consequences.'],
      ['Toast', '/components/toast', 'Transient feedback with a depleting progress bar.'],
      ['Tooltip', '/components/tooltip', 'Contextual label on hover/focus — label or rich card.'],
      ['Scrollbar Overlay', '/components/scrollbar-overlay', 'The scrollbar of every region: thin on hover, full when pointed at.'],
    ],
  },
];

const planned = ['Badge', 'Breadcrumbs', 'Pagination', 'Empty State', 'Skeleton'];

export default function ComponentsOverview() {
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Components"
        description={`Reusable building blocks, extended from MUI wherever possible and themed by our tokens. All ${total} are documented end-to-end — variants, states, props, guidelines, accessibility — and grouped below by the job they do.`}
      />

      {groups.map((group) => (
        <Section key={group.title} title={group.title} description={group.description}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map(([label, href, desc]) => (
              <Link key={href} href={href} className="group">
                <Card className="h-full p-5 transition-shadow group-hover:shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-h5 text-text-primary">{label}</span>
                    <span className="shrink-0 text-text-brand transition-transform group-hover:translate-x-0.5">→</span>
                  </div>
                  <p className="mt-1.5 text-body-sm leading-5 text-text-secondary">{desc}</p>
                </Card>
              </Link>
            ))}
          </div>
        </Section>
      ))}

      <Section title="Planned next" description="Same doc format — variants, states, props, guidelines, accessibility.">
        <div className="flex flex-wrap gap-2">
          {planned.map((c) => (
            <span key={c} className="rounded-pill border border-border bg-surface px-3 py-1 text-body-sm text-text-secondary">
              {c}
            </span>
          ))}
        </div>
      </Section>
    </>
  );
}
