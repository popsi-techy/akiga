/**
 * Navigation model for the Design System application.
 * The DS is a polished product with its own IA — Foundations first, then
 * Components, Patterns, and IGA-specific sections (added as they're built).
 */
export type NavItem = { label: string; href: string; status?: 'ready' | 'wip' | 'planned' };
export type NavSection = { title: string; items: NavItem[] };

export const navigation: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Introduction', href: '/', status: 'ready' },
      { label: 'Visual language', href: '/overview/visual-language', status: 'ready' },
    ],
  },
  {
    title: 'Foundations',
    items: [
      { label: 'Overview', href: '/foundations', status: 'ready' },
      { label: 'Colors', href: '/foundations/colors', status: 'ready' },
      { label: 'Typography', href: '/foundations/typography', status: 'ready' },
      { label: 'Spacing', href: '/foundations/spacing', status: 'ready' },
      { label: 'Radius', href: '/foundations/radius', status: 'ready' },
      { label: 'Elevation', href: '/foundations/elevation', status: 'ready' },
      { label: 'Iconography', href: '/foundations/iconography', status: 'ready' },
      { label: 'Grid & layout', href: '/foundations/grid', status: 'ready' },
      { label: 'Motion', href: '/foundations/motion', status: 'ready' },
      { label: 'Accessibility', href: '/foundations/accessibility', status: 'ready' },
    ],
  },
  // The component list is grouped by the job a component does. A flat list of
  // thirty-plus entries under one heading cannot be scanned, and alphabetical
  // order puts Checkbox beside Card — adjacency that means nothing.
  {
    title: 'Components',
    items: [
      { label: 'Overview', href: '/components', status: 'ready' },
      { label: 'Button', href: '/components/button', status: 'ready' },
      { label: 'Card', href: '/components/card', status: 'ready' },
      { label: 'Avatar', href: '/components/avatar', status: 'ready' },
      { label: 'Identity cell', href: '/components/identity-cell', status: 'ready' },
      { label: 'App icon', href: '/components/app-icon', status: 'ready' },
      { label: 'Info row', href: '/components/info-row', status: 'ready' },
      { label: 'Overflow chips', href: '/components/overflow-chips', status: 'ready' },
      { label: 'Settings', href: '/components/settings', status: 'ready' },
      { label: 'Status chip', href: '/components/status-chip', status: 'ready' },
      { label: 'Meter', href: '/components/meter', status: 'ready' },
    ],
  },
  {
    title: 'Forms & input',
    items: [
      { label: 'Form section', href: '/components/form-section', status: 'ready' },
      { label: 'Input', href: '/components/input', status: 'ready' },
      { label: 'Select', href: '/components/select', status: 'ready' },
      { label: 'Empty state', href: '/components/empty-state', status: 'ready' },
      { label: 'Icon tile', href: '/components/icon-tile', status: 'ready' },
      { label: 'Last run bar', href: '/components/last-run-bar', status: 'ready' },
      { label: 'Combobox', href: '/components/combobox', status: 'ready' },
      { label: 'Copy button', href: '/components/copy-button', status: 'ready' },
      { label: 'JSON view', href: '/components/json-view', status: 'ready' },
      { label: 'Skeleton', href: '/components/skeleton', status: 'ready' },
      { label: 'Timeline', href: '/components/timeline', status: 'ready' },
      { label: 'Checkbox', href: '/components/checkbox', status: 'ready' },
      { label: 'Radio', href: '/components/radio', status: 'ready' },
      { label: 'Switch', href: '/components/switch', status: 'ready' },
      { label: 'Date picker', href: '/components/date-picker', status: 'ready' },
      { label: 'Time picker', href: '/components/time-picker', status: 'ready' },
      { label: 'Rich text editor', href: '/components/rich-text-editor', status: 'ready' },
      { label: 'Block editor', href: '/components/block-editor', status: 'ready' },
      { label: 'File attachment', href: '/components/file-attachment', status: 'ready' },
      { label: 'Click to edit', href: '/components/click-to-edit', status: 'ready' },
    ],
  },
  {
    title: 'Selection',
    items: [
      { label: 'Radio card group', href: '/components/radio-card-group', status: 'ready' },
      { label: 'Mode bar', href: '/components/mode-bar', status: 'ready' },
      { label: 'Selectable list', href: '/components/selectable-list', status: 'ready' },
      { label: 'Selection panel', href: '/components/selection-panel', status: 'ready' },
      { label: 'Selection dock', href: '/components/selection-dock', status: 'ready' },
      { label: 'Picker slot', href: '/components/picker-slot', status: 'ready' },
      { label: 'Chip picker', href: '/components/chip-picker', status: 'ready' },
      { label: 'Segmented control', href: '/components/segmented-control', status: 'ready' },
      { label: 'Quick filter', href: '/components/quick-filter', status: 'ready' },
    ],
  },
  {
    title: 'Navigation',
    items: [
      { label: 'Tabs', href: '/components/tabs', status: 'ready' },
      { label: 'Nav list', href: '/components/nav-list', status: 'ready' },
      { label: 'Nav card', href: '/components/nav-card', status: 'ready' },
      { label: 'Destination list', href: '/components/destination-list', status: 'ready' },
      { label: 'Menu', href: '/components/menu', status: 'ready' },
      { label: 'Stepper', href: '/components/stepper', status: 'ready' },
      { label: 'Setup bar', href: '/components/setup-bar', status: 'ready' },
      { label: 'Setup checklist dock', href: '/components/setup-checklist-dock', status: 'ready' },
      { label: 'Setup progress', href: '/components/setup-progress', status: 'ready' },
      { label: 'Step tracker', href: '/components/step-tracker', status: 'ready' },
    ],
  },
  {
    title: 'Data display',
    items: [
      { label: 'Data table', href: '/components/data-table', status: 'ready' },
      { label: 'Directory list page', href: '/components/directory-list-page', status: 'ready' },
      { label: 'Row actions', href: '/components/row-actions', status: 'ready' },
      { label: 'Stat tile', href: '/components/stat-tile', status: 'ready' },
      { label: 'Donut chart', href: '/components/donut-chart', status: 'ready' },
      { label: 'Bar chart', href: '/components/bar-chart', status: 'ready' },
    ],
  },
  {
    title: 'Canvas',
    items: [
      { label: 'Flow canvas', href: '/components/flow-canvas', status: 'ready' },
      { label: 'Relationship canvas', href: '/components/relationship-canvas', status: 'ready' },
    ],
  },
  {
    title: 'Overlays',
    items: [
      { label: 'Drawer', href: '/components/drawer', status: 'ready' },
      { label: 'Filter drawer', href: '/components/filter-drawer', status: 'ready' },
      { label: 'Table select drawer', href: '/components/table-select-drawer', status: 'ready' },
      { label: 'Peek panel', href: '/components/peek-panel', status: 'ready' },
      { label: 'Modal', href: '/components/modal', status: 'ready' },
      { label: 'Dialog', href: '/components/dialog', status: 'ready' },
      { label: 'Toast', href: '/components/toast', status: 'ready' },
      { label: 'Tooltip', href: '/components/tooltip', status: 'ready' },
    ],
  },
  {
    title: 'Patterns',
    items: [
      { label: 'Overview', href: '/patterns', status: 'ready' },
      { label: 'Settings page', href: '/patterns/settings-page', status: 'ready' },
      { label: 'Grouped form', href: '/patterns/grouped-form', status: 'ready' },
      { label: 'Catalog list', href: '/patterns/catalog-list', status: 'ready' },
      { label: 'Two-pane collection', href: '/patterns/two-pane-collection', status: 'ready' },
      { label: 'Table select drawer', href: '/patterns/table-select-drawer', status: 'ready' },
      { label: 'Object-detail setup', href: '/patterns/object-detail-setup', status: 'ready' },
    ],
  },
];
