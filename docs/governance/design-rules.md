# Design Rules Index

One line per rule, with a link to where it is decided. This is the single place to look before
building or changing UI (ADR-0059). A rule that is not here, in an ADR or in the docs linked below
is not a rule yet: write it down and add its line.

**Adding a rule:** write an ADR (a design or component convention) or add it to the right product doc
(terminology, business rules, scope, navigation), add one line here, and add a `check:*` gate if it can
be checked mechanically. Never edit a decided ADR's meaning; supersede it with a new one.

## Start here

- Visual language, the binding aesthetic spec (protagonist rule, colour budget, screen archetypes,
  building from a screenshot, review pass): [visual-language.md](../product/07-experience/visual-language.md)
- UX principles and interaction patterns: [ux-principles.md](../product/07-experience/ux-principles.md),
  [interaction-patterns.md](../product/07-experience/interaction-patterns.md)
- The quality bar: every new screen should hold up next to Linear, Stripe or Figma. Hierarchy comes
  from spacing and type, not boxes; MUI is the implementation library, never the visual language.
- [ADR-0059](../architecture/decisions/0059-design-rules-live-in-the-repo.md) Every design, copy and domain rule lives in the repo, indexed in one place
- [ADR-0097](../architecture/decisions/0097-handoffs-live-in-one-folder.md) Developer handoffs live in `docs/handoffs/`, one current file per screen

## Layout and spacing

- [ADR-0039](../architecture/decisions/0039-page-content-caps-at-1600-centered.md) Page content caps at 1600px, centered; canvases stay full width
- [ADR-0050](../architecture/decisions/0050-layout-spacing-ladder.md) Layout spacing is a proximity ladder, not a per-screen choice
- [ADR-0051](../architecture/decisions/0051-concentric-corner-radius.md) Nested corners are concentric: inner radius = outer radius − padding
- [ADR-0052](../architecture/decisions/0052-drawer-and-modal-bodies-own-section-rhythm.md) Drawer and Modal bodies own the section rhythm; one `Section` primitive
- [ADR-0053](../architecture/decisions/0053-heading-scale.md) Four heading roles; the gap below a heading is half its line height
- [ADR-0054](../architecture/decisions/0054-fewer-boxes.md) Group by space, not boxes; a border only where it holds rows
- [ADR-0062](../architecture/decisions/0062-balanced-split-columns.md) A detail list split into columns keeps its columns balanced
- [ADR-0076](../architecture/decisions/0076-settings-row-wraps-under-200px.md) A settings row stacks its control when the label would get under 200px
- [ADR-0086](../architecture/decisions/0086-summary-cards-replace-the-page-title.md) A page that opens with summary cards hides its title band (`hideTitle`)
- [ADR-0091](../architecture/decisions/0091-scrollbars-on-hover.md) Every scroll region carries `.ds-scroll`; its scrollbar shows on hover and floats over the content
- [ADR-0096](../architecture/decisions/0096-scroll-shadow.md) Shadows come from the elevation scale; `shadow-scroll` is the one under a pinned header, only while content is beneath it

## Colour, contrast and type

- A `text-*` class is the complete type style; emphasis is the `-strong` partner, never `font-*`
  (enforced by `npm run check:type`).
- [ADR-0005](../architecture/decisions/0005-wcag-contrast-guardrail.md) Enforce WCAG contrast with an automated token check
- [ADR-0017](../architecture/decisions/0017-selected-surface-orange.md) Selected surfaces use orange 50
- [ADR-0057](../architecture/decisions/0057-quiet-colour.md) Colour carries meaning only; everything else is neutral
- [ADR-0071](../architecture/decisions/0071-link-colour-for-text-controls.md) A control without button chrome is link blue, and a value is not a control

## Tables

- [ADR-0037](../architecture/decisions/0037-table-first-column-opens-row.md) A table row opens from its first column, not from the whole row
- [ADR-0040](../architecture/decisions/0040-type-is-a-column-in-tables.md) In a table, a type is its own column
- [ADR-0056](../architecture/decisions/0056-datatable-defaults.md) DataTable defaults: first column not pinned, fixed layout kept, no row clicks
- [ADR-0060](../architecture/decisions/0060-application-column-cell.md) A secondary Application column is always ApplicationCell
- [ADR-0075](../architecture/decisions/0075-table-selection-strip.md) Bulk selection uses DataTable's built-in strip
- [ADR-0077](../architecture/decisions/0077-table-name-column-letter-avatar.md) A table's name column leads with a letter avatar, not a repeated icon
- [ADR-0078](../architecture/decisions/0078-table-footer-always-shown.md) Every DataTable shows its footer, however few rows
- [ADR-0079](../architecture/decisions/0079-table-action-column-header.md) Every table column has a header; action columns are "Actions"
- [ADR-0092](../architecture/decisions/0092-tabs-when-a-column-does-not-apply.md) Kinds of record that need different columns get their own tabs; no "Not Applicable" columns
- [ADR-0049](../architecture/decisions/0049-note-cell.md) NoteCell — a written note inside a table row

## Cards, lists and rows

- [ADR-0009](../architecture/decisions/0009-profile-avatar-and-card-content-gutter.md) Profile avatar shape and Card content gutter
- [ADR-0029](../architecture/decisions/0029-inforow-icons-scan-lists-only.md) InfoRow icons are for scan lists, not compact panels
- [ADR-0031](../architecture/decisions/0031-card-link-show-all.md) A card's way out — "Show All (n)" for lists, the arrow for charts
- [ADR-0032](../architecture/decisions/0032-list-row-names-medium.md) Card list-row names use the medium weight
- [ADR-0063](../architecture/decisions/0063-card-header-icons-filled.md) Card header icons are filled, never outlined
- [ADR-0067](../architecture/decisions/0067-empty-states-use-emptystate.md) Empty cards and panels use the DS EmptyState
- [ADR-0070](../architecture/decisions/0070-icon-tile-for-row-icons.md) A list row that leads with an icon uses IconTile
- [ADR-0046](../architecture/decisions/0046-entity-title.md) EntityTitle for headings that name records
- [ADR-0047](../architecture/decisions/0047-panel-descriptions-state-purpose.md) A panel's description says what the panel is for, never its data

## Status, chips and icons

- [ADR-0022](../architecture/decisions/0022-status-chip-dot-only-on-statuses.md) StatusChip dot only on lifecycle statuses
- [ADR-0072](../architecture/decisions/0072-status-is-always-a-status-chip.md) A status is always a StatusChip, never hand-built
- [ADR-0048](../architecture/decisions/0048-info-icon-hover-vs-click.md) A grey ⓘ explains on hover; a link-blue ⓘ opens on click
- [ADR-0080](../architecture/decisions/0080-view-details-info-icon.md) "View Details" uses the ⓘ icon; the eye is for reveal and preview
- [ADR-0081](../architecture/decisions/0081-no-strike-through-for-removed.md) Removed or inactive items are muted with a status, never struck through

## People and entities

- [ADR-0061](../architecture/decisions/0061-avatar-shape-by-kind.md) Avatar shape says what the subject is: a person is round, an entity is square
- [ADR-0090](../architecture/decisions/0090-avatars-have-no-outline.md) Avatars have no outline, for people or things
- [ADR-0073](../architecture/decisions/0073-person-display-identity-cell.md) A name shown with its email is an IdentityCell
- [ADR-0036](../architecture/decisions/0036-assigned-person-change-and-unlink.md) An assigned person offers Change and Unlink

## Controls

- [ADR-0021](../architecture/decisions/0021-chip-picker-add-then-edit.md) ChipPicker for add-then-edit chosen sets
- [ADR-0024](../architecture/decisions/0024-input-placeholder-pattern.md) One pattern for input placeholders
- [ADR-0025](../architecture/decisions/0025-one-radio-drawing.md) One radio drawing — ring and dot
- [ADR-0030](../architecture/decisions/0030-segmented-control-variants.md) Segmented controls are picked by job (`variant`), never by raw props
- [ADR-0041](../architecture/decisions/0041-compact-segmented-sized-to-labels.md) A compact segmented control keeps its track, segments at label width from the left
- [ADR-0033](../architecture/decisions/0033-cell-actions-on-hover.md) Actions on a value column appear on hover — CellActions
- [ADR-0034](../architecture/decisions/0034-text-action-icon-and-text.md) A text-only action carries a leading icon — TextAction
- [ADR-0038](../architecture/decisions/0038-view-details-button-and-checklist-menu.md) One View Details button, one checklist menu, and a described menu item
- [ADR-0064](../architecture/decisions/0064-setup-state-on-the-button.md) A setup row shows its state through its button, never a status chip
- [ADR-0065](../architecture/decisions/0065-one-copy-behaviour.md) One copy-to-clipboard behaviour across the product
- [ADR-0068](../architecture/decisions/0068-filter-button-and-filter-only-lists.md) Filter drawers open from FilterButton; some lists have no search
- A field's error line leads with a filled error icon, drawn by the DS field:
  [copywriting-guidelines.md](../product/08-content/copywriting-guidelines.md)
- Sign-in and forgot-password forms: the submit button is always active and errors show under each
  field: [interaction-patterns.md](../product/07-experience/interaction-patterns.md)

## Drawers, modals and settings

- [ADR-0012](../architecture/decisions/0012-settings-page-anatomy.md) Tenant settings page anatomy
- [ADR-0013](../architecture/decisions/0013-form-section-in-overlays.md) Form grouping in drawers uses FormSection
- [ADR-0093](../architecture/decisions/0093-no-section-heading-for-a-single-group.md) A drawer with one group of fields has no section heading
- [ADR-0014](../architecture/decisions/0014-mode-bar-in-drawer-subheader.md) Mode switchers that replace a drawer body use ModeBar in subheader
- [ADR-0026](../architecture/decisions/0026-modal-header-rule.md) Every modal header closes with a rule
- [ADR-0085](../architecture/decisions/0085-every-modal-has-a-header-mark.md) Every modal header leads with a mark: an `icon` tile, or a `leading` logo or avatar (enforced by `ModalProps`)
- [ADR-0088](../architecture/decisions/0088-overlay-titles-name-the-job.md) A drawer or modal title names the job the user does there (verb + object, Title Case); the subtitle explains how in one sentence; identifiers go in the body
- [ADR-0055](../architecture/decisions/0055-settings-rows-are-always-ds-settings.md) A label-and-control row is always the DS Settings row
- [ADR-0015](../architecture/decisions/0015-promote-object-setup-compositions.md) Promote object-setup compositions into the Design System
- [ADR-0094](../architecture/decisions/0094-choosing-is-not-activating.md) What an admin picks to start from is a Draft until a button that says so activates it; leaving asks to save, discard or keep editing
- [ADR-0016](../architecture/decisions/0016-selection-dock.md) Selection Dock for bulk table actions
- [ADR-0089](../architecture/decisions/0089-grouped-selection-panel.md) A selection that spans parents is grouped in the SelectionPanel; a table beside one hides its own selection strip

## Fields and content

- [ADR-0018](../architecture/decisions/0018-file-attachment-field.md) File attachments as a Design System field
- [ADR-0019](../architecture/decisions/0019-block-editor-on-tiptap.md) A block editor, built on Tiptap (MIT)
- [ADR-0020](../architecture/decisions/0020-word-preview-in-the-browser.md) Preview .docx in the browser, via mammoth (BSD-2-Clause)
- [ADR-0042](../architecture/decisions/0042-notice-list.md) NoticeList, a status note that lists what it is about
- [ADR-0043](../architecture/decisions/0043-accordion-and-workflow-versions.md) An Accordion for secondary records, and the workflow page leads with its Active version
- [ADR-0044](../architecture/decisions/0044-value-change-and-textarea-count.md) ValueChange for a before and after, and a character count on TextArea
- [ADR-0087](../architecture/decisions/0087-status-summary.md) StatusSummary: a record's current status first in its drawer, a heading with the time and the chip in one filled row
- [ADR-0045](../architecture/decisions/0045-textarea-attach-files.md) AttachmentTextArea, a reason and its evidence in one field
- [ADR-0035](../architecture/decisions/0035-availability-down-beside-up.md) Availability — what is down, then what still works

## Copy

- Copywriting guidelines (numbers, tone): [copywriting-guidelines.md](../product/08-content/copywriting-guidelines.md)
- Terminology, including domain nouns (user identity, app account, resource, Governance Team,
  Internal Identities, orphan, roles): [terminology.md](../product/08-content/terminology.md)
- Never "IGA" in product copy or emails; name the product as the platform or miniOrange:
  [terminology.md](../product/08-content/terminology.md#domain-nouns-in-ui-copy)
- Glossary: [glossary.md](../product/08-content/glossary.md) and `registries/product/glossary.json`
- [ADR-0023](../architecture/decisions/0023-professional-titles-and-descriptions.md) Professional governance vocabulary for titles and descriptions
- [ADR-0027](../architecture/decisions/0027-copy-casing-and-locale.md) Sentence case, American English, no contractions
- [ADR-0028](../architecture/decisions/0028-title-case-for-names.md) Title Case for names, sentence case for sentences
- [ADR-0066](../architecture/decisions/0066-date-time-format.md) Dates and times use one format from lib/datetime
- [ADR-0069](../architecture/decisions/0069-heading-counts-in-brackets.md) A heading states its count in brackets in the heading text
- [ADR-0074](../architecture/decisions/0074-entity-names-are-required.md) The name field of an entity being created or edited is required

## Domain and product behaviour

- Business rules, including applications and accounts (`BR-ACCOUNT-*`) and SoD parties:
  [rules-reference.md](../product/05-business-rules/rules-reference.md)
- Scope and constraints (no AI features): [scope-and-assumptions.md](../product/00-foundation/scope-and-assumptions.md)
- Navigation, including the central Imports list: [navigation.md](../product/03-information-architecture/navigation.md)
- [ADR-0008](../architecture/decisions/0008-directory-entities-and-risk-scale.md) Directory entities, first-class role split, and a canonical Risk Score scale
- [ADR-0010](../architecture/decisions/0010-governance-model-and-relationship-canvas.md) Model governance as one entity/relationship graph, rendered by two views
- [ADR-0011](../architecture/decisions/0011-sod-ruleset-model-and-versioning.md) SoD rules are one boolean expression, versioned once the policy is live
- [ADR-0082](../architecture/decisions/0082-imports-are-one-central-list.md) CSV imports are reviewed on one central list, not per page
- [ADR-0083](../architecture/decisions/0083-features-are-deterministic.md) Product features use deterministic logic, never AI

## Architecture and tooling

- [ADR-0001](../architecture/decisions/0001-record-architecture-decisions.md) Record architecture decisions
- [ADR-0002](../architecture/decisions/0002-monorepo-and-package-boundaries.md) Monorepo with enforced package boundaries
- [ADR-0084](../architecture/decisions/0084-docs-site-line-art-direction.md) The docs site has its own look: line art, centred column, ⌘K search
- [ADR-0003](../architecture/decisions/0003-single-source-token-pipeline.md) Single-source design-token pipeline (light first, dark derived)
- [ADR-0004](../architecture/decisions/0004-design-system-app-and-token-approach.md) Design System as a standalone app; tokens-as-code (no pipeline yet)
- [ADR-0006](../architecture/decisions/0006-registries-runtime-and-data-layer.md) Registries are the runtime source of truth; data via a seed/service layer
- [ADR-0007](../architecture/decisions/0007-automation-canvas-approach.md) Build the Automation builder canvas as a custom, zero-dependency renderer
- [ADR-0058](../architecture/decisions/0058-check-layout-gate-with-baseline.md) `check:layout` is a gate, with a baseline that can only shrink
- `npm run verify` = typecheck + contrast, type, icons and layout gates. `npm run check:copy` checks casing and locale.
- Never run `npm run build` while the dev server is up: it overwrites `.next` and fakes a regression.
