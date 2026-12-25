# Decisions

Every design decision (ADR) and product decision (PDR) for this repo, one entry each. Search this file by number or keyword before you change something. It is not meant to be read in full.

- Add an entry only for a choice that had real alternatives. A fix, or work that follows an existing rule, needs none.
- Never change what an old entry meant. Mark it "Replaced by ADR-NNNN" and add a new entry.
- Code paths are inside `apps/design-system/` unless they start with `registries/` or `docs/`.
- Next free numbers: **ADR-0099** and **PDR-0024**.

## Design Decisions

### ADR-0001: Record architecture decisions
**2026-07-19** · Replaced December 2026: rules now live in AGENTS.md, docs/design.md and docs/product.md; decisions here

- Every choice that affects the architecture, sets a convention across the product, adds or removes a dependency, changes the token pipeline, or is expensive to reverse gets a numbered record.
- A record is never rewritten. A change of mind is a new record that replaces the old one.
- Records used to be one file each. They are now entries in this file.

Why: decisions made only in chat are invisible to the next person or AI model and get reversed by accident.
Not chosen: chat and commit messages only; a heavy RFC process. A single running file was also turned down then, and is what we use now.

### ADR-0002: Monorepo with enforced package boundaries
**2026-07-19** · Layout replaced by ADR-0004; the one-way rule stands

- The product uses the design system and never bypasses it. The design system never imports product code.
- The planned layout (`packages/design-system`, `apps/prototype`, pnpm workspaces, Turborepo, ESLint import rules) was not built. There is one app, `apps/design-system`, with the design system in `src/design-system` and the product in `src/app/iga` and `src/components/product`.
- `registries/*.json` lists which components and patterns exist.
- Enforcement today comes from `check:layout` and `check:registry` (ADR-0058, ADR-0098), not ESLint.

Why: a boundary that is only written down wears away under pressure.
Not chosen: two separate apps (duplicated shell and theme); plain folders with no checks.

### ADR-0003: Single-source design tokens, light theme first
**2026-07-19** · Partly replaced by ADR-0004: tokens are TypeScript, not DTCG JSON built with Style Dictionary

- Each token is defined once. CSS variables, Tailwind and the MUI theme are all generated from that source.
- The light theme is written first. A dark theme is derived later by pointing the same semantic tokens at other base values, not by writing a second theme.
- Components and screens use semantic tokens, never base palette values and never typed-in values.

Why: the same value kept in three places drifts.
Not chosen: writing themes in the MUI theme object, or using the Tailwind config as the source (each serves only one consumer); two hand-written themes.

### ADR-0004: Design system as a standalone app, tokens as code
**2026-07-19**

- The design system is a Next.js App Router app at `apps/design-system`, port 3001. The product now lives in the same app.
- Tokens are in `src/design-system/tokens/*.ts`. A small generator writes `--ds-*` CSS variables, which Tailwind and the MUI theme read.
- MUI is extended through the theme. Tailwind runs with preflight off so it does not fight MUI's `CssBaseline`. The font is DM Sans from `@fontsource-variable/dm-sans`.
- Brand mapping: primary is orange `#EB5424`, text is Ink, links and info are Blue, statuses are Green, Yellow and Red, surfaces and borders are Neutral, product navigation is `#1E2C38`. Risk levels reuse status colors (ADR-0008).

Why: a running, on-brand design system sooner, with one source of truth and no extra tooling.
Not chosen: a full monorepo with Style Dictionary now; Storybook only; Tailwind preflight on without the MUI baseline.

### ADR-0005: Contrast is checked by a script
**2026-07-19**

- `npm run check:contrast` (`scripts/check-contrast.ts`) checks every semantic token pairing: text at 4.5:1 or more, graphics and control edges at 3:1 or more. It runs in `prebuild`, so a failure stops the build. Disabled and placeholder text is exempt.
- Every new or changed color token is added to the script with the foreground and background it is meant for.
- White on brand orange `#EB5424` is 3.60:1. The owner keeps it as an explicit `waiver`, printed as `WAIVED` on every run. Other waivers, such as avatar letters (ADR-0061), are recorded the same way.
- New uses of white on `#EB5424` should be large text: 24px or more, or 18.66px bold. Smaller brand-colored text uses `#C9441E` (4.85:1). Weight alone does not fix small text.

Why: "AA is the minimum" as a written rule had already let failing colors ship.
Not chosen: manual review only; a full axe or Storybook pipeline (heavier than needed).

### ADR-0006: Registries are read at runtime; screens get data from services
**2026-07-19**

- The app imports `registries/product/*` through the `@registries/*` alias, with `experimental.externalDir` on. Navigation is built from `navigation.json`, which owns structure, labels, order, grouping and icon names. The app maps icon names to components and adds badge counts.
- Mock data lives in `src/data/`. `seed.ts` is one fixed dataset: no `Date.now()` or `Math.random()` when a module loads.
- Screens call service functions, such as `getDashboardData()`. They never read seed data directly or fetch.

Why: two copies of the same fact drift, and a service layer lets a real API replace the mock data without touching screens.
Not chosen: hand-copied registries; generating code from them at build time.

### ADR-0007: The Automation canvas is custom, with no graph library
**2026-07-19**

- The workflow and approval policy builders use the design system `FlowCanvas`. Layout comes from the sequence and branch data. Nodes cannot be dragged and nobody draws edges.
- `FlowCanvas` measures `data-flow-*` anchors and draws connectors in one SVG layer (`flowEdges.ts`). Builders must not draw connector lines with CSS. Use `FlowStem` or `renderBetweenTiers`.
- Do not add `@xyflow/react` or `dagre`.

Why: in a test of the same tree, the custom route was 4.24 kB against 82.7 kB, with exact token styling and no library defaults to switch off.
Not chosen: React Flow with dagre (built for draggable, hand-connected graphs); connectors made of CSS borders (trunks sit off-center when nesting is uneven).

### ADR-0008: Directory entities, two role kinds, one risk scale
**2026-07-20** · Partly replaced: the separate `--ds-color-risk-*` tokens are gone, and risk now uses the status colors

- The directory entities each have a list and a detail page: User Identity, App Account, Application, Entitlement, Technical Role, Business Role and Governance Group (now called Governance Team). "User" means User Identity. Technical and business roles are separate entities.
- Risk Score is 0 to 100: Critical 75–100, High 50–74, Medium 25–49, Low 0–24. `riskTier(score)` in `src/lib/risk.ts` is the only mapping and `RiskScoreChip` the only score display. Critical is danger (red), High is caution (orange), Medium is warning (yellow), Low is info (blue).
- Directory pages are at `/iga/directory/*`. Assigned owners are User Identities, stored by `(entityType, entityId)` in `src/data/entity-owners.ts`.

Why: features built before the entities were agreed had modeled a person three ways and colored risk inconsistently.
Not chosen: one `role` entity with a type field; flat `/iga/{id}` routes.

### ADR-0009: Card content gutter and InfoRow alignment
**2026-08-03** · Partly replaced: avatar shape by ADR-0061, avatar ring by ADR-0090

- A `Card` body keeps its side gutter even with `padding="none"`: `px-4` when framed, `px-5` when flat. Row dividers then stay clear of the panel edge. Rows inside must not add side padding of their own.
- Label and value rows use `InfoRow` in an `InfoRowGroup`. The label column is as wide as the widest label, and every value starts on the same left edge. Values are not right-aligned.
- The first version gave `Avatar` a `shape` prop and a grey ring. Both are gone: use `kind`.

Why: full-width dividers merged into the panel border.
Not chosen: a separate `ProfileAvatar`; margins set on each row, which are easy to forget.

### ADR-0010: Governance is one entity and relationship graph
**2026-08-09** · Partly out of date: the Governance Model page is no longer in the app; the model and the canvas remain

- Every governable thing is a `GovEntity` (`src/data/governance-types.ts`) with three separate responsibilities: `ownerIds`, `reviewOwnerIds`, `approvalOwnerIds`.
- Relationships use a fixed set of `GovRelationType` values, each with a verb and a definition, written so they flow toward the responsible person.
- Findings (missing owner, broken approval chain, orphaned policy) are worked out in `src/data/governance.ts`, never typed into seed data. Rows marked `GAP:` in `governance-seed.ts` are deliberate.
- `RelationshipCanvas` draws a small graph around one root, about 20 nodes, and shows the rest as a count. It keeps a readable scale instead of shrinking to fit. Focus and risk dim other nodes; they never recolor them. The Entitlement Graph and the non-human identity knowledge graph use it.

Why: questions such as "who governs this application?" need the connections to be data.
Not chosen: a force-directed graph (moves between renders); only a canvas or only tables; stretching `FlowCanvas` to draw networks.

### ADR-0011: An SoD ruleset is one AND/OR expression, versioned once live
**2026-08-16**

- A ruleset is a single expression. Leaves are entitlements and technical roles, nodes are `AND` or `OR` groups, and the builder allows one level of nesting under the root. A person is in violation when the expression is true of the access they hold.
- Business roles cannot be picked, because they hide which permissions conflict.
- A draft's ruleset is edited in place. Once the policy is active, each save makes a new version with a "what changed" note, and the old version is kept.
- Status is `draft`, `active` or `inactive`. Only a missing ruleset blocks activation; a missing owner does not. `sodPolicyNextSteps` in `src/data/sod-policies.ts` feeds both the checklist and the Activate button.

Why: real rules are not always two-sided, and an old violation must still point at the rule that raised it.
Not chosen: two fixed sides, A against B; reusing the attribute condition builder; versioning drafts.

### ADR-0012: Tenant settings page layout
**2026-08-26** · Partly replaced: editable chosen sets by ADR-0021, page title band by ADR-0086

- A settings page that is one tenant configuration uses `SettingsPage` (900px column), `SettingsSection` (heading, optional Reset, extra-small Save), `SettingsRow` and `SettingsInfoBanner`. The breadcrumb names the page; do not repeat a title.
- Neighboring grey wells go in `SettingsStack`: 4px apart, rounded only on the outer corners.
- A field that depends on a setting goes in `SettingsNested` with `SettingsNestedRow`, a white panel inside the well. Never a second well, and never a `Card` around a well.
- `surface="plain"` is for divided rows already inside a `Card`. `OverflowChips tone="onSubtle"` is for a read-only set on a grey well.
- A page that lists records (Custom Attributes, Entitlement Types, Identity Correlation) uses the directory list with a create and edit drawer instead.

Why: the second settings page would have copied the classes and drifted.
Not chosen: one `SettingsScreen` driven by a config array; `Card` around the wells.

### ADR-0013: Long drawer forms are grouped with FormSection
**2026-08-27** · Narrowed by ADR-0093

- A drawer or modal form with two or more jobs uses one `FormSection` per job: an outlined 18px icon and a `text-h5` heading over the fields. Field hints carry the explanation.
- Sections are separated by a hairline (`divided`) or by space alone (`spaced`), passed on every section after the first.
- Never wrap a `FormSection` in a `Card` or a grey well. `SettingsSection` is for System Settings pages only, because it has its own Save.

Why: ten fields in one column read as a list, and grey wells or nested cards add boxes inside a drawer.
Not chosen: `SettingsSection` without its Save; grey wells; a card per group.

### ADR-0014: A switch that changes the whole drawer form is pinned under the header
**2026-08-27** · Partly out of date: Add Authorization now shows plain `Radio`s in the subheader, not `ModeBar`

- When a choice replaces the drawer body (Basic or OAuth), it goes in `Drawer.subheader`, which stays in place while the body scrolls.
- `ModeBar` is the design system control for this: equal icon and label tiles, brand outline on the chosen one, unavailable options kept in the row, disabled, with a tooltip. Four short names in one row of radios are also fine there.
- `Tabs` are for parts of one form (Request and Response). Above a long form they go in `Drawer.toolbar`.
- Do not put the choice in a `FormSection` in the body, and do not make a group sticky.

Why: once the reader scrolled, they could no longer see or change which form they were in.
Not chosen: a sticky section; `SegmentedControl` or `Tabs` for choosing the form.

### ADR-0015: Object-setup parts belong to the design system
**2026-08-28**

- New record lists use `DirectoryListPage`. Look-and-remove rows use `RowActions` with `PeekPanel`. Picking from a catalog uses `TableSelectDrawer`. A draft object that is set up on its own page uses `SetupChecklistDock`.
- `TableSelectDrawer` does not draw risk itself. Pass `renderRisk`; the product wrapper adds `RiskScoreChip`.
- `SetupChecklistDock` holds no product facts. Steps that only need to exist pass `seedDone`, and factory defaults pass `doneLabel`.
- `SetupBar` is parked, with no product use. Do not use it for setup.
- `EntityCatalogDrawer` and `DetailShell` stay in product code.

Why: other modules were already copying these parts, and nobody could find them in the registry.
Not chosen: leaving them in product code; deleting `SetupBar`.

### ADR-0016: SelectionDock for bulk actions
**2026-08-31** · Replaced by ADR-0075 for tables; kept only for selection outside a table

- `SelectionDock` is a floating bar with the selected count, select all, text-button actions and clear. `placement` is `bottom` (default) or `header`.
- Its parent must be `relative`, so it does not cover the sidebar.
- Never use it together with `selectionToolbar`. No product screen uses it today.

Why: the old table strip took a data row and disappeared on paging. That was later fixed in `DataTable` itself.
Not chosen: a full-width bottom bar (reads as a second footer); `SetupBar` (a different job).

### ADR-0017: Selected rows use orange 50
**2026-09-01**

- `surface.selected` is `orange[50]` `#FFF4EE`, and `surface.selectedHover` is `orange[100]` `#FFE5D8`. In Tailwind: `bg-surface-selected` and `bg-surface-selected-hover`.
- The MUI theme applies them at full opacity to table rows, list items and menu items.
- `DataTable highlightSelectedRows={false}` turns the tint off when something else already marks the selection.
- `brand.subtle` is the same color.

Why: MUI's default mix turned the row beige and ignored the token.
Not chosen: `orange[100]` for the resting state (too loud); a fixed hex in `DataTable`.

### ADR-0018: FileAttachmentField for evidence files
**2026-09-03** · Partly replaced by ADR-0020 (Word previews) and ADR-0045 (a reason with files)

- `FileAttachmentField` takes PDF, Word and images, up to 10 MB each. `maxFiles` is optional. Empty is one dashed "Add files" row; filled is a list of files.
- Each file shows its own state (uploading, success or failed) with the reason on the file.
- The same field with `readOnly` is what reviewers and requesters see after submit. Attachments are optional unless a policy says otherwise.
- Product code never builds its own file list or `<input type="file">`.

Why: the first one-off upload control would have been copied by the next screen.
Not chosen: a tall drop area (too loud for a supporting field); accepting any file type.

### ADR-0019: BlockEditor is built on Tiptap (MIT)
**2026-09-07**

- `BlockEditor` is for document-like content such as email bodies: headings, lists, to-dos, quotes, a slash menu. `RichTextEditor` is for a short run of formatted text in a form, and is the default choice.
- It uses only the free Tiptap v2 packages. No Tiptap Pro extension (drag handles, comments, AI) without a new decision here.
- It is uncontrolled: `value` sets the content once, and `onChange` sends HTML only when the content really changed.
- Type styles inside it come from the named type classes, scoped to `.ds-editor-content` in `globals.css`.

Why: a block editor needs a document model, and writing one means rebuilding ProseMirror.
Not chosen: extending `RichTextEditor`; paid extensions in a component every team may reuse.

### ADR-0020: Word files are previewed in the browser with mammoth
**2026-09-07**

- `docxToHtml` loads `mammoth` (BSD-2-Clause) only when needed and turns a .docx into plain HTML, styled by `.ds-docx-preview` in `globals.css`. Import it as `'mammoth'`, not `mammoth/mammoth.browser`.
- The file never leaves the browser. Page breaks, headers, footers and exact layout are lost.
- A file it cannot read shows a message and the Download button, never an empty preview.
- If files ever come from outside the tenant, clean the HTML inside `docxToHtml`.

Why: a reviewer who has to download a file to read it approves without reading.
Not chosen: Office Online or Google viewer (sends private evidence to a third party); server conversion to PDF (needs a server); `docx-preview` (larger and more fragile).

### ADR-0021: ChipPicker for a chosen set you can edit
**2026-09-24**

- On a settings row, a set the admin picks (approval policy, MFA methods, identity types) uses `ChipPicker`. Empty is a secondary Add button that names what will be added. Filled is one capsule: first name, `+n`, pencil. The whole capsule is the button.
- It is `w-48`, the same as the `Select` beside it, or `w-40` with `compact`. `onClick` opens a drawer.
- Never put `OverflowChips` beside a bare pencil on a settings row. `OverflowChips` is display only. `PickerSlot` is the full-width row for a wizard step.

Why: two controls for one job, and the same job looked different on two tabs.
Not chosen: adding `onEdit` to `OverflowChips`; using `PickerSlot` on a settings row.

### ADR-0022: A StatusChip dot only on lifecycle statuses
**2026-10-06**

- The dot means "this is the state it is in now, and it can change": Active, Inactive, Draft, Published, Pending, In Progress, Approved, Rejected, Failed, Overdue, Expired, Ready.
- Every other chip passes `dot={false}`: types, categories, classifications, risk, severity, priority, methods, sources, tags, and words such as Default or Required. A chip that names a kind may use `icon`.
- The `dot` default stays `true`. Wrappers such as `RiskScoreChip` and `SeverityChip` turn it off themselves.

Why: a dot on "Internal" made a fixed label look like a live state.
Not chosen: turning the default off (statuses are most uses); a required `kind` prop; a separate `TagChip`.

### ADR-0023: Titles use standard governance terms
**2026-10-06** · Partly replaced: casing by ADR-0028, drawer and modal titles by ADR-0088

- Page, section, card, tab and chart titles are noun phrases in standard IGA terms, never questions or casual sentences such as "How People Got Their Access".
- Use the established term: provisioning, birthright, entitlement, certification, orphan account, separation of duties, decommissioning.
- A description is one third-person sentence that says what the block holds and why it matters. Descriptions next to each other are about the same length.

Why: buyers and auditors read these screens as evidence, and search by these terms.
Not chosen: casual plain-English names; fixing only the report module.

### ADR-0024: One pattern for placeholders
**2026-10-06**

- Text inputs, text areas and search fields read `<Verb> <what to enter> e.g. <realistic example>`: "Enter a unique name e.g. Quarterly Finance Report".
- Start with a verb (Enter, Describe, Search, Add, Paste). No comma before "e.g.", no period at the end, one line, an example from identity governance.
- A select reads "Select <noun>" with no example.
- A placeholder never replaces the label or the helper text.

Why: a bare example does not say what to do, and a bare instruction does not show what a good value looks like.
Not chosen: example only; instruction only.

### ADR-0025: One radio drawing, a ring and a dot
**2026-10-06**

- `Radio` draws MUI's ring and dot at 20px: brand color when chosen, `border.control` when not.
- `RadioCardGroup` renders `<Radio presentational />` and draws nothing itself. Any change to the look happens in `Radio.tsx`.
- `Checkbox` stays filled, because a tick needs a filled box to read.

Why: a chosen radio looked different depending on the component, and one version's unselected ring was 1.66:1.
Not chosen: a filled disc everywhere (heavier in long lists); keeping both.

### ADR-0026: Every modal header ends with a line
**2026-10-16**

- `Modal` always draws a 1px line under its header, with 16px above and below the title block, whatever its height.
- `divided` on `Modal` is deprecated and does nothing. Remove it when you touch a call site.
- `closePlacement="floating"` has no header band, so it has no line.

Why: a scrolling body slid up into the title with no edge, and drawers already had the line.

### ADR-0027: American English, no contractions, full-sentence toasts
**2026-10-19** · Casing rule replaced by ADR-0028

- American spelling: color, gray, catalog, license, organization, center, canceled, behavior.
- No contractions in product copy: "does not exist", "they will appear here".
- A toast is a full sentence with a period, or "…" while work is running, and names the thing acted on: "Marcus Lee added as an owner.", not "1 owner added".
- `npm run check:copy` checks product UI and the `label` and `title` fields in `src/data`. Record data that only looks like UI text is allow-listed in the script.

Why: mixed spelling and tone read as unfinished.

### ADR-0028: Title Case for names, sentence case for sentences
**2026-10-19**

- Title Case: navigation, tabs, page, drawer, card and section titles, buttons, menu items, column headers, field labels, chips, empty-state titles. Short joining words stay lowercase in the middle: a, an, the, and, but, or, for, of, to, in, on, at, by, as, up, via, per, with, from, into, vs. Capitalize both parts of a hyphenated word ("Tenant-Level"). Acronyms and product names keep their own casing.
- Sentence case: descriptions, help text, tooltips, placeholders, toasts, empty-state messages, inline statements.
- `npm run check:copy` checks both.

Why: the owner wants the names of things to read as names.
Not chosen: sentence case everywhere (ADR-0027, tried first).

### ADR-0029: InfoRow icons for long lists, not narrow panels
**2026-10-21**

- Icons on: detail pages, overview cards, modals and wide drawers, where the reader scans down a long group. Icons come from the shared `infoIcon` set.
- Icons off: side rails and peek panels about 400px wide or less, with a few rows read in order. Pass `InfoRowGroup icons={false}`.
- The whole group has icons or none does. Never mix them row by row.

Why: in a narrow panel the icon column cost about 28px per row and helped nobody find anything.

### ADR-0030: SegmentedControl is picked by job
**2026-10-22** · `compact` changed by ADR-0041

- Product code passes only `variant`. `view` switches what the list or table below shows (`lg`, spans the row, segments at label width from the left). `compact` is a small switch in a narrow panel. `inline` sits among buttons in a header or toolbar (`md`, sized to its labels).
- Never set `size`, `fullWidth` or `segments` in product code. `npm run check:segmented` fails on it, and on a missing `variant`.

Why: three props that had to match were set by hand and kept going wrong.

### ADR-0031: "Show All (n)" on list cards, an arrow on chart cards
**2026-10-23**

- A card that lists records uses `CardLink` with `count`, a blue "Show All (n)". `n` is the size of the full list, and the link opens that list.
- A chart or summary card uses `CardLink` without `count`: an arrow with the destination as its tooltip.
- Both sit on the right of the card header (`action`), never as a link under the last row. `label` always names the destination.
- A "Show all" that opens rows in place is a different control and is not covered.

Why: an arrow hides how many more records there are.

### ADR-0032: Names in card lists use medium weight
**2026-10-26**

- A row's name in a card list uses `text-body-medium` (14px) or `text-body-sm-medium` (13px). The row sits 4px in from the card's lines (`px-1`).
- Emphasis inside a table cell stays `text-body-sm-strong`. Card titles and headings do not change.
- Never set weight with a `font-*` class. `check:type` enforces this.

Why: several bold names under a bold card title read as a wall of headings.

### ADR-0033: Actions on a value show on hover (CellActions)
**2026-10-30** · Point on people amended by ADR-0036

- When a table column holds a value you can change in place, use `CellActions`: the value, then one or two icon buttons with tooltips. They show while the row is hovered or focused, and always on touch screens. They keep their space while hidden, so the value never shifts.
- `tone: 'danger'` is neutral at rest and red on hover. It still asks for confirmation.
- An empty value shows a `TextAction` (Assign Manager, Link), always visible.
- Actions on the whole row stay in the Actions column.

Why: a pencil on every row turned the column into a list of icons.

### ADR-0034: A text-only action has an icon and link blue (TextAction)
**2026-10-30**

- An action drawn as text, such as the fix for an empty value, is `TextAction`: a 16px outlined icon and a verb, both `text.link` blue, never brand orange.
- The icon says what kind of change it is: `AddOutlined` to add or assign, `LinkOutlined` to link an account to a user identity.
- No typed "+" in the label.
- `href` makes it a link, otherwise a button. The click never opens the row. Use `ariaLabel` when the text does not name the row.

Why: a typed plus sign reads as punctuation and says nothing about linking.

### ADR-0035: Service availability: what is down, then what works
**2026-11-03**

- `Availability` is one callout in one tone: a mark, a headline, then two short lists, **Does not work** first and **Works** second. The lists are not colored against each other.
- A platform notice that names services uses it. A notice with no services keeps the short tinted line.
- It is in the design system. No product screen uses it today.

Why: with two or three services down, one paragraph became a hunt.
Not chosen: two columns side by side; a table of labels and comma-separated names.

### ADR-0036: An assigned person can be changed or unlinked
**2026-11-24** · Amends ADR-0033

- A person assigned in a value cell (Manager, Sponsor, Reviewer, or the user identity linked to an account) has two `CellActions` in this order: **Change** (pencil, neutral, opens the same picker as the empty state) and **Unlink** (link-off icon, `tone: 'danger'`).
- Unlink asks first with a danger `Dialog` titled "Unlink <Role>?", which says what stops working while the value is empty. After it, the cell shows its empty-state `TextAction`.
- Detail pages use the same two actions.
- Not done yet: the External Identities Sponsor cell and the SoD Reviewer cell still offer Change only.

Why: with only Change, clearing a wrong manager meant recording another wrong one.

### ADR-0037: A table row opens from its first column
**2026-11-24**

- The first data column is the link. Its content is a focusable `role="link"` that opens with Enter. The rest of the row does nothing and shows no pointer cursor.
- Hovering anywhere on the row underlines the main text of the first column. A second line, such as an email, stays plain. A control inside the first cell keeps its own click.
- `DataTable` does this for any table that passes `onRowClick`. ADR-0056 marks that prop deprecated.

Why: one large click target competed with every control in the row, and nothing showed that the row opened.

### ADR-0038: ViewDetailsButton, ChecklistMenu, menu item descriptions
**2026-12-01**

- `ViewDetailsButton` is the ⓘ that opens a row's details. It has a tooltip and an `aria-label` that names the row, and its click never reaches the row. `RowActions` uses it too.
- `ChecklistGroups` is the grouped checkbox list. `ChecklistMenu` shows it under a button and applies each tick at once. `TableColumnsMenu` uses the same list but waits for Apply.
- `Menu` items take an optional `description`, a quieter second line.

Why: the ⓘ existed in seven copies with three looks, and the dashboard had built its own checklist and menu.
Not chosen: making Remove optional in `RowActions`; reusing the columns menu for the dashboard.

### ADR-0039: Page content stops at 1600px, centered
**2026-12-01**

- `AppFrame` sets `--ds-page-gutter`: 32px, or more on a wide screen so that content stays 1600px wide and centered. Pages set no maximum width of their own, except a narrower form column such as `SettingsPage` (900px).
- `ds-bleed-x` reaches the edge of the frame. Canvases, builders and side-panel workspaces use it alone. Header strips add `ds-gutter-x` so their content lines up with the page. Workspaces with tighter insets use `ds-gutter-x-tight` (20px) or `ds-gutter-x-snug` (24px).
- Never use `-mx-8` to reach the edge.

Why: on a 2K or 4K monitor, table rows became too long to scan.
Not chosen: left-aligned content (one large empty band on the right); a wrapper inside `<main>` (cuts full-width lines short).

### ADR-0040: In a table, type is its own column
**2026-12-01**

- A record's type (resource, review, request, account, role kind) is a sortable **Type** column of `StatusChip intent="neutral" dot={false}`, after the first column. The first column holds the name or ID alone.
- Outside tables (cards, run logs, pickers), type is a neutral chip beside the name, never a line under it.
- If a column can never apply to one of the kinds, split the table into tabs instead (ADR-0092).

Why: a chip beside a name cannot be sorted, and it competes with the link.
Not chosen: a chip beside the name everywhere.

### ADR-0041: The compact segmented control packs to the left
**2026-12-02** · Amends ADR-0030

- `variant="compact"` is size `sm`. Its outlined track spans the panel, and the segments sit at label width from the left. `view` and `inline` do not change.
- `check:segmented` still fails when product code sets the size props by hand.

Why: two short words stretched across a 560px drawer read as a page-wide band.

### ADR-0042: NoticeList, a note that lists what it is about
**2026-12-02** · The review screen it was built for no longer uses it

- `NoticeList` is a note with a title, a short list of items as white rows (icon, label, type chip, one fact on the right) and a footer that says what follows. `muted` greys a row that no longer applies. It sits beside the choice it informs.
- `neutral` is for context. `info` and `warning` are for notes that must be read. `collapsible` closes it to one line with a `summary`. `lead` stays visible above the title.
- Long lists go in a `DataTable`, and one sentence in an `InfoBanner`.
- `GrantNotice` in the access review now has its own markup, and no product screen uses `NoticeList`.

Why: a reviewer needs to see what else grants the same access before rejecting it.
Not chosen: a `Card` above the decision.

### ADR-0043: Accordion, and the workflow page leads with its Active version
**2026-12-07**

- `Accordion` is one bordered section, closed by default, for content that belongs on the page but not in the first view. Its whole header opens it and says what is inside: optional icon, title with count, one line of description, a summary on the right, a chevron. `padding="none"` lets a table or list run to the edges.
- The workflow page shows the Active version first. All other versions sit below in one `Accordion` ("Other Versions (n)") with View, Activate, Edit in Builder (drafts only) and Delete (never the Active version). Activate and Delete ask first.
- Versions are read and changed through `src/data/workflow-versions.ts`.

Why: as equal cards in a grid, the version that runs today was one tile among five.

### ADR-0044: ValueChange, and a character count on TextArea
**2026-12-07**

- `ValueChange` shows a before and an after: old value in secondary text, an arrow, new value in primary text. A missing side reads "Empty". `inline` by default, `stacked` for long values. No red or green, because the reviewer decides whether the change is fine.
- `TextArea maxLength` stops typing and pasting at the limit and shows "n / max" on the helper line. `Input` has `helperEnd` for text at the right of that line.
- No product screen uses `ValueChange` today. Several justification fields still cut text at `JUSTIFICATION_MAX` by hand; use `maxLength` when you touch them.

Why: long pasted text was cut short without a word.

### ADR-0045: AttachmentTextArea, a reason and its files in one field
**2026-12-08**

- `AttachmentTextArea` is one outlined field: a text box of fixed height (`rows`, default 4) with the attached files as a row of cards under it that scrolls sideways. A paperclip opens the file picker, and files can be dropped on the field.
- It shares its file cards, preview and checks with `FileAttachmentField`: `kinds`, `maxBytes` (10 MB), `maxFiles`, `onReject`.
- Use `FileAttachmentField` when files are the point, such as an import. Never use both for the same files.
- The access request justification uses it.

Why: people had to leave the sentence to attach the file it mentions, and the files showed somewhere else.
Not chosen: a paperclip on `TextArea` feeding a separate file list below it.

### ADR-0046: EntityTitle for headings that name records
**2026-12-09** · Drawer and modal titles also follow ADR-0088

- A modal, drawer or page heading that names a record uses `EntityTitle`, written as a phrase: "Entitlement Graph of **System Administrator** in **Salesforce**".
- In `parts`, a string is joining text (regular weight, secondary color) and `{ name }` is a record (heading weight, primary color). No slashes, dots or colons.
- It takes its size from the heading around it. A heading that names no record stays plain.

Why: at one weight, the reader had to read the whole line to find the part that changes.
Not chosen: a middot and a slash between the parts (reads as a file path).

### ADR-0047: A panel's description says what it is for, never its data
**2026-12-09** · Extends ADR-0023

- The line under a drawer, modal, tab or page title is one short sentence on what the surface is for. It never holds counts, statuses, dates or risk totals.
- Do: "Entitlements that holders of Super Admin inherit through its links." Do not: "3 inherited · 1 High".
- Data goes in the content. A count goes in the title's brackets (ADR-0069).

Why: data under a title reads as a second heading and leaves the purpose unsaid.

### ADR-0048: A grey ⓘ explains on hover, a blue ⓘ opens on click
**2026-12-10**

- Grey (`icon.subtle`): hover only, shows a tooltip, `help` cursor, does nothing on click.
- Blue (`text.link`): click to open a drawer, modal or panel, `pointer` cursor, hover wash. A tooltip may name what it opens.
- An ⓘ with text beside it that opens something is a `TextAction`.
- `ViewDetailsButton` in an Actions column stays grey like its neighbors.

Why: one look did two jobs, so nobody could tell whether clicking would do anything.

### ADR-0049: NoteCell, a written note inside a table row
**2026-12-10**

- `NoteCell` is one line in a cell. Empty shows a blue "Add <Label>" (red when a required note is missing). Filled shows the note on up to two lines, with a pencil on hover.
- Clicking opens a small panel with a text area, Save and Cancel. Ctrl or ⌘ with Enter saves. The table never changes height.
- To write one note for many rows, tick the rows and use an action in the selection strip.

Why: a text field on every row turns the table into a form.

### ADR-0050: Spacing depends on how closely things belong together
**2026-12-14**

- A gap inside a group is always smaller than the gap around it.
- Label to control 6px (`mb-1.5`). Control to helper or error text 4px (`mt-1`). Items in a list or chips 8px (`gap-2`). Fields in a form 16px (`gap-4`). Sections in a drawer or modal 16px (`gap-4`). Blocks on a page 24px (`gap-6`). Page header to content 20px (`mb-5`). Heading to its content: ADR-0053.
- Controls are 36px high (`controlHeight.sm`).
- `FormSection` and `SettingsSection` still use wider gaps of their own between sections (24 to 40px).

Why: with no rule for which step goes where, drawers used six different section gaps.
Not chosen: 20px between sections (airier than wanted); 12px between fields (too tight with error text).

### ADR-0051: Corner radius by size, and nested corners share a center
**2026-12-14**

- Radius by size: chips and count pills `pill`; small tags 6px (`sm`); 32 to 40px controls and menu rows 8px (`md`); cards and bordered panels 12px (`lg`); framed containers and modals 16px (`xl`).
- Nested shapes: inner radius = outer radius − padding (and − border width, if the outer shape has a border). If padding is larger than the outer radius, use radius by size. A result under 4px becomes 4px. Shapes that touch the edge copy the outer corner there.
- Allowed sets (outer / padding / inner): 16/8/8, 16/4/12, 12/6/6, 12/4/8, 8/4/4, 8/2/6.
- A framed `Card` is 16px outside, 8px padding, 8px inside.

Why: corners that do not match pinch or bulge.
Not chosen: one radius everywhere; choosing by eye.

### ADR-0052: Drawer and modal bodies space their own sections
**2026-12-14**

- The body of a `Drawer` or `Modal` lays out its direct children in a column with a 16px gap. Pass the sections as children and add no gap of your own. `disablePadding` bodies stay unstyled.
- `Section` is the one section part: heading, optional `action` on the right, optional one-line `description`, content. `level="panel"` (default) is for drawers, modals and cards. `level="page"` is for pages. No border unless `boxed`, which is for rows or tables.
- Do not write a local `Section`, `SectionHeading` or `GroupLabel` helper. `check:layout` fails on new ones.

Why: seven files had each built "heading plus content", and no two matched.
Not chosen: a `DrawerBody` wrapper (one more thing to remember); margins on `Section`.

### ADR-0053: Four heading roles
**2026-12-14** · Component titles, below, are outside the four roles

- Page title (`h1`): `text-h2`, 24/32. Page section (`h2`): `text-h5`, 16/24, 12px below. Panel section (`h3`): `text-body-sm-strong`, 13/18, 8px below. Small label over a group: `text-overline`, 12/16, 8px below. A detail page's title is `text-h3`, 20/28.
- The gap below a heading is half its line height, rounded to the 4px grid.
- Do not use `text-h4`, `text-h6`, `text-body-strong` or `caption-strong` for a section heading.
- Drawer, modal, `Card` and `FormSection` titles keep the component's own style. `SettingsSection` still has 16px under its heading, not 12px.

Why: 170 section headings used nine styles.
Not chosen: 8px under every heading; 14px panel headings (a fifth size for no real difference).

### ADR-0054: Group with space; use a border only around rows
**2026-12-14** · Exception added 2026-12-21

- A section gets no border just for being a section. Borders are for things that hold rows: a list, a table, a group of selectable tiles. Use `Section boxed`, `Card`, or the component's own frame.
- Compact row: `px-3 py-2.5`, 40px high. Standard row: `px-4 py-3`, 44px high. Side padding is never smaller than top and bottom padding.
- No box inside a box. Exception (owner): in the request's SoD violations drawer, each violated rule keeps its own white `Card` inside the policy's `Accordion`. It stays white, because the access chips inside are grey.

Why: about 250 hand-built bordered panels made the product feel busy.
Not chosen: only standardizing the padding; no borders at all (rows lose their edges).

### ADR-0055: A label beside a control is always a SettingsRow
**2026-12-14**

- Any row with a label and a Switch, Select, Button or ChipPicker is a design system `SettingsRow`. Dependent options use `SettingsNested`, `SettingsNestedRow` or `SettingsSubOption`.
- Label on the left, control on the right. The control moves below only when the label would get less than 200px (ADR-0076).
- A group of rows is titled with `SettingsSection` on a page and `Section` in a drawer.
- No hand-built `flex justify-between` rows for a label and a switch. `check:layout` fails on them.

Why: seven files had their own copy, all different.
Not chosen: a separate lightweight toggle row.

### ADR-0056: DataTable defaults
**2026-12-14**

- `stickyFirstColumn` is `false` by default. Turn it on only for wide data tables where scrolling sideways is normal, such as reports, matrices, or more than about 8 columns. The Actions column stays pinned on the right.
- `layout` is `"fixed"` by default. Give every column a width except the one that flexes. Do not pass `layout="auto"`: it overflows and cannot shorten text.
- `onRowClick` is deprecated, because the first column is the link (ADR-0037). About 35 tables still pass it, which `check:layout` keeps from growing.

Why: 94 of 100 tables froze their first column without anyone choosing it.
Not chosen: leaving it on by default (nobody opted out); removing pinning.

### ADR-0057: Color carries meaning only
**2026-12-14**

- Orange: the primary action and selection. Blue (`text.link`): text-only controls.
- Status colors appear in three places only: a `StatusChip` for a status, a validation or error message, and a `NoticeList` or `InfoBanner` that asks for action. An icon tile may take a status tone when the row is about that state (ADR-0070).
- Everything else is neutral: types, classifications, counts, metadata. Risk levels keep their own chip colors (ADR-0008).
- No colored text as a status label, and no hex colors outside the token files and the Branding preview.

Why: each extra color competes with the one thing that needs attention.
Not chosen: a color limit per screen (hard to check).

### ADR-0058: check:layout is a gate, and its baseline only shrinks
**2026-12-14** · Rules added by ADR-0098

- `npm run check:layout` (`scripts/check-layout.ts`) scans `src/components/product` and `src/app/iga` for layout and hand-built patterns. Each failure names the decision behind it.
- Old hits are counted per rule and file in `scripts/layout-baseline.json`. More than the baseline fails. Fewer passes, and you lock it in with `--update`, which refuses while anything is above the baseline.
- Fix a false match by tightening the rule in the script, never by raising the baseline by hand.
- Nested corners (ADR-0051) and spacing inside components are not checked. Review covers those.

Why: rules with no check had drifted in about 470 places.
Not chosen: failing on every old hit (blocks all work); warnings only; an ESLint plugin.

### ADR-0059: Every rule lives in the repo
**2026-12-14** · Replaced December 2026: rules now live in AGENTS.md, docs/design.md and docs/product.md; decisions here

- The repo is the only home for design, copy and product rules. An AI assistant's private memory holds working preferences and pointers, never the text of a rule.
- A rule given in conversation is written into the repo in the same piece of work.
- When a script can check a rule, add a `check:*` script.
- ADR-0060 to ADR-0083 wrote down rules that had existed only in one assistant's memory. Code comments that cite ADR-0059 point to this principle.

Why: 44 rules sat on one machine, where no teammate or other model could see them.
Not chosen: copying memory into the repo now and then; putting everything in one governing document.

### ADR-0060: An Application column uses ApplicationCell
**2026-12-14**

- A column that names the application a row belongs to renders `ApplicationCell` (`src/components/product/directory/appResources.tsx`): the plain 18px logo, no tile or outline, then the name in secondary text. An unknown app shows the neutral Widgets icon. Pass `id` so a custom app gets its type's logo.
- When the row is the application, it leads with the logo tile (`ApplicationAvatar`, or `EntityAvatar kind="application"`), never a letter. A `TableSelectDrawer` of applications passes `renderAvatar` with `ApplicationAvatar`.

Why: the same column was drawn four ways.
Not chosen: plain text (slower to recognize); letter tiles (look like a second avatar column).

### ADR-0061: A person's avatar is round, anything else is square
**2026-12-14** · Ring replaced by ADR-0090

- `<Avatar kind="person">` is round. `kind="entity"` (default) is a rounded square. There is no `shape` prop.
- Person: owner, actor, requester, manager, account holder. Entity: application, policy, workflow, role, governance team, emergency-access profile, certification.
- An app account of type User or Privileged is a person, and a Service account is an entity. Use `accountAvatarKind(row)`.
- An avatar is one letter, `#EB5424` on `#FFF4EE`. At 3.33:1 this is a deliberate contrast exception. Do not fix it.

Why: shape is the only sign of person or thing before the name is read.
Not chosen: a `shape` prop, which callers got wrong.

### ADR-0062: Split detail columns stay balanced
**2026-12-14**

- When a detail list is split into two columns, both hold the same number of rows. With an odd count, the left column takes the extra row.
- Rebalance after every change, and keep pairs such as who and when together.

Why: five rows beside three looks unfinished.
Not chosen: filling the left column first.

### ADR-0063: Card header icons are filled
**2026-12-14**

- `<Card icon={…}>` takes a filled MUI icon (`Person`, `CheckCircle`, `History`), never an `Outlined` one. `npm run check:icons` fails on it and names the replacement.
- Everywhere else, outlined icons are the default.

Why: at 15px an outlined icon looks like a smudge beside the title.
Not chosen: a larger icon (breaks its alignment with the title).

### ADR-0064: A setup row shows its state through its button
**2026-12-14**

- The button reads "Configure" while nothing is set up and "Edit" after. No state chip beside it.
- When what is set up has names (API calls, identity types, a correlation rule), use `ChipPicker` instead (ADR-0021).
- A blocked action is disabled, with the reason in a tooltip.
- Subtitles on canvas blocks, such as "Not Configured", are not covered.

Why: a chip repeated what the button already said, in a louder color.
Not chosen: a pencil icon on an Edit button (hides what is configured).

### ADR-0065: One way to copy
**2026-12-14**

- Every copy control is `CopyButton`, `CopyValue`, `useCopyToClipboard`, or an `Input` with `withCopy` or `copyable`. Product code never calls `navigator.clipboard`.
- A click turns the icon into a green check and the tooltip says "Copied" for 1.5 seconds. A blocked clipboard says "Could not copy — copy it manually". No toast.
- The icon is 16px in buttons and fields and 15px beside text. In fields and rows it shows on hover and keyboard focus.
- Editable field: `Input withCopy`. Read-only value from IGA: `Input copyable`. An ID in a header or row: `CopyValue`.

Why: four hand-built copy controls behaved differently.
Not chosen: a toast on copy (noisy for a small, frequent action).

### ADR-0066: One date and time format
**2026-12-14**

- `Mar 4, 2026 · 10:15 AM`: month first, 12-hour clock, a middot between date and time.
- Always `formatDate` or `formatDateTime` from `@/lib/datetime`, which use UTC on purpose. Never write another formatter.
- Times inside a governance report show the tenant's time zone (`Oct 5, 2026 · 2:30 PM IST`) through `formatDateTimeInZone`. Read the zone after mount.
- In a line of labeled facts, separate the facts with an en dash: `Started Aug 26, 2026 · 8:05 AM – Finished Aug 27, 2026 · 9:10 AM`.

Why: six formatters gave five formats, and local time made server and client output differ.
Not chosen: a 24-hour clock (tried in reports).

### ADR-0067: Empty cards and panels use EmptyState
**2026-12-14**

- A card or panel with nothing to show renders `<EmptyState icon={…} title="…" />` with an outlined icon and a sentence written for that case. `description` and `action` are optional.
- The icon names what is missing: people, shield, history.
- Never draw an empty chart or an empty table.

Why: empty cards were each styled differently.
Not chosen: a general "No data", which says nothing about why or what to do.

### ADR-0068: FilterButton opens filters, and some lists have no search
**2026-12-14**

- A `FilterDrawer` opens from `<FilterButton count={n} />`, which shows the active count as an orange pill. Never build a "Filter (n)" button by hand.
- When the filter already covers everything a search would find, leave the search box out: `FilterButton`, then `QuickFilter` chips, on the left. The SoD Policy Violation list does this (`SodViolationsList searchable={false}`).

Why: a search box that repeats the filter is a second way to do one job.
Not chosen: always showing search.

### ADR-0069: A heading's count goes in brackets
**2026-12-14**

- A heading or tab that states how many items it holds writes the count in the same text: "API Calls (1)".
- No separate number, pill or badge, and no number pushed to the right.

Why: counts were drawn several ways and competed with the heading.
Not chosen: a count badge.

### ADR-0070: A row that starts with an icon uses IconTile
**2026-12-14**

- `<IconTile icon={…Outlined} tone=… />`: 36px (`md`, the default), 6px corners. `brand` tint for ordinary rows, and a status tone only when the row is about that state. Pass `label` when the icon carries meaning.
- Row layout: tile, title (`text-body-sm-strong`) over a secondary caption, then a chip or a blue link at the end. ADR-0032 says medium weight for the same title inside a card list; the two were never reconciled.
- People and entities use `Avatar`, not `IconTile`.

Why: the square around a row's icon was drawn in several ways.
Not chosen: a bare icon (the row loses its anchor).

### ADR-0071: Text-only controls are link blue
**2026-12-14** · Breadcrumb exception added 2026-12-17

- A control with no button shape uses `text-text-link` (`#1565C0`) with an underline on hover, never `text-brand`. The component is `TextAction` (ADR-0034).
- A value is not a control. Do not color or underline what the reader came to read. Put the action beside it. The first column of a table is the one place a name is the link (ADR-0037).
- If you want brand color, use a real `Button`, and only one per screen.
- Breadcrumbs: parent pages are `text-text-secondary`, and the current page is `text-text-primary`.

Why: orange belongs to the one action to take next, and some orange text failed contrast.
Not chosen: orange links.

### ADR-0072: A status is always a StatusChip
**2026-12-14**

- Any status, state or outcome word shown in color is a `StatusChip`. Never an icon with colored text, and never a hand-made pill. The dot follows ADR-0022.
- Before writing new visual markup, look in `src/design-system/components`. A new look is added there first.
- `check:layout` flags colored status text (rule `status-text`).

Why: one-off status styling is how the product drifts.
Not chosen: inline styling for one case.

### ADR-0073: A person shown with an email is an IdentityCell
**2026-12-14**

- `IdentityCell` shows a round avatar, the name, and the email on the line below. Use it in table cells, `InfoRow` values (with `valueWrap`), drawers, hover cards and summaries.
- When only the name is needed, show only the name.
- Never write "Name · email" on one line.

Why: two facts on one line are hard to scan, and the part that identifies the person gets cut off.
Not chosen: "Name · email".

### ADR-0074: The name of a new or edited record is required
**2026-12-14**

- The name field of a policy, workflow, application, role, entitlement, report, rule, template, schedule or type is `required`. Create, Save or Next stays disabled while it is blank, and the submit handler also returns early, because Enter can reach it.
- Exception: fields whose placeholder is the name used when left empty, such as canvas block titles or "Group 1".

Why: some create drawers saved records with no name.
Not chosen: checking only on submit.

### ADR-0075: Bulk selection uses the DataTable strip
**2026-12-14** · Replaces ADR-0016 for tables

- A table with selection passes `selectable`, `selectedIds`, `onSelectionChange` and `selectionToolbar={…}`. `DataTable` draws the strip above the table: count, "Select all N" or "Clear all" across pages, clear, and the actions.
- Never build a bar around a `DataTable`, and never use `SelectionDock` for table selection.
- `selectionStrip={false}` is allowed only beside a `SelectionPanel` (ADR-0089).

Why: two ways to select drift apart.
Not chosen: a floating bar, away from the rows it acts on.

### ADR-0076: A settings row wraps when its label would be under 200px
**2026-12-14**

- Label and control sit side by side while the label gets at least 200px. Below that, the control moves underneath. A field then fills the row; a switch or button keeps its size.
- `SettingsRow` and `SettingsNestedRow` do this themselves. Do not set a fixed label width to defeat it.

Why: in a narrow column the description was squeezed to one word per line.
Not chosen: a fixed label width.

### ADR-0077: A table's name column starts with a letter avatar
**2026-12-14**

- When every row is the same kind, the first column starts with `<Avatar name size="s" kind=…>`. ADR-0061 decides the shape.
- Tables that mix kinds (applications, roles and entitlements together, or audit events) may use an icon per type. Real application logos are fine.

Why: the same icon on every row says nothing.
Not chosen: a type icon on every row.

### ADR-0078: Every table shows its footer
**2026-12-14**

- Every `DataTable` keeps its footer, with rows per page and the "1–2 of 2" range, however few rows it has. Do not pass `paginated={false}`.
- The only exception is `ReportPreviewDrawer`, which shows part of a larger result.

Why: short tables ended differently and never said how many rows they had.
Not chosen: hiding the footer on short tables.

### ADR-0079: Every table column has a header
**2026-12-14**

- No blank headers. A column of menus, buttons or icon actions is headed "Actions", aligned right with its controls, and at least 88px wide.
- A second column like it is named for what it does ("Connection"), not "Actions" again.

Why: a blank header looks like a mistake and gives screen readers nothing.
Not chosen: a blank header.

### ADR-0080: "View Details" uses ⓘ, and the eye is for reveal and preview
**2026-12-14**

- Any control that opens a record's details uses `InfoOutlined` and the label "View Details", not "Open".
- `VisibilityOutlined` is for showing or hiding a secret, and for previewing a file or template.
- See ADR-0038 for the button and ADR-0048 for its color.

Why: an eye for details looks the same as a show-password toggle.
Not chosen: the eye for details.

### ADR-0081: Removed items are muted, never struck through
**2026-12-14**

- Show a removed or inactive item in muted text with a `StatusChip` that names the state. Never use `line-through`.

Why: a line through a name makes it hard to read and still does not say what happened.
Not chosen: strike-through.

### ADR-0082: All CSV imports are on one page
**2026-12-14**

- `/iga/imports` lists every import, whichever page started it. It has no sidebar entry and is not in System Settings.
- A page that imports uses `useImportEntry(source)`: its import types in the menu, then "View Imports", which opens `?from=<source>` already filtered, plus a banner for open imports. Imports waiting for review also send a notification.
- A new importing page adds its source to `IMPORT_SOURCES` in `src/data/import-jobs.ts`.

Why: a history on each page would scatter the reviewer's work.
Not chosen: a sidebar item (nobody browses to it).

### ADR-0083: Product features never use AI
**2026-12-14**

- Every feature is plain code: rules, templates, counts from data and fixed lists. No AI model, natural-language parsing, "smart" generation or model ranking in the product.
- Role mining (PDR-0013) and the risk score (PDR-0018) follow fixed rules for this reason.

Why: ruled out by the product owner.
Not chosen: suggestions ranked by a model.

### ADR-0084: The docs site has its own look
**2026-12-14**

- The design system docs (`app/(docs)`) do not use the product shell. They have a quiet top bar with ⌘K or Ctrl K search, a borderless side index on inner pages, and one centered 760px column. Files: `src/components/docs/`.
- Line drawings are thin isometric strokes in `currentColor`, no fills, one orange accent each (`line-art.tsx`).
- A link on the home index opens a large dialog with the list on the left and the page on the right. `?doc=` in the address makes it shareable.
- Titles use `text-display`, details use a mono font, and thin lines replace boxed cards. A component's rules are listed with `Rules`, one line each with the decision number. Status color appears only in `DoDont`.
- The product shell and components are not affected.

Why: the docs looked like one more admin screen, and finding a component meant scrolling 100 items.

### ADR-0085: Every modal header starts with a mark
**2026-12-15**

- `Modal` requires `icon` (a glyph in the brand-tint tile) or `leading` (a logo or avatar, when the modal is about one object). Without one, it does not compile. Only `closePlacement="floating"` goes without.
- Pick the glyph for what the modal does, not for the page it is on.
- A header that depends on data gives its fallback a mark too.

Why: 14 of 41 modals opened with a bare title while drawers always had a mark.

### ADR-0086: Summary cards replace the page title
**2026-12-15**

- A page that opens with `StatTile` cards hides its title band with `hideTitle` on `DirectoryListPage` or `DetailShell`. The title stays as a hidden `h1` for screen readers, and the breadcrumb names the page.
- The description is hidden too, so card labels must be clear on their own.
- A page that opens with something else, such as tabs or an import banner, keeps its title.
- Lists inside System Settings also use `hideTitle`.

Why: the breadcrumb, the title and the cards said the same thing three times.

### ADR-0087: StatusSummary shows where a record stands
**2026-12-16**

- `StatusSummary` comes first in a record's drawer, once per surface: a "Status" heading with the last-changed time, then one grey row with "Current Status" on the left and a `StatusChip` on the right.
- `note` adds one supporting fact ("3 attempts"). A failure reason or completion note goes in `children`, under the row.
- A status that is one field among many stays an `InfoRow` with a `StatusChip`.

Why: the status was lost in a corner or among seven rows.

### ADR-0088: A drawer or modal title names the job
**2026-12-16** · Exception to ADR-0023

- The title is a verb and an object in Title Case: "Complete Provisioning Task". When the job depends on the record's state, so does the title ("Resolve…", "Review…").
- The subtitle is one sentence on how to do it or what the reader will find: "Make this change by hand in AWS, then mark it as completed or failed."
- IDs and references go in the body, not the subtitle.
- Not settled: ADR-0046 uses a noun phrase for a view-only modal ("Entitlement Graph of…"). Neither decision mentions the other.

Why: a title such as "Create Account" named the record but not what the reader was there to do.

### ADR-0089: SelectionPanel can group what was picked
**2026-12-16**

- `SelectionPanel groups`: each group shows its mark, name and count, can be closed, and is removed whole with `onRemoveGroup`. Lines separate the count row, the groups and the picks. Without `groups` the panel is unchanged.
- An item can hold one `control` under its label, for a setting that belongs to that pick.
- `DataTable selectionStrip={false}` is allowed only when a `SelectionPanel` sits beside the table.
- `DataTable rowSelectDisabledReason` keeps a row that cannot be picked in the list, with the reason on its checkbox.

Why: names such as "Admin" repeat across applications, and a flat list hid which was which.
Not chosen: a second "what you picked" component.

### ADR-0090: Avatars have no outline
**2026-12-17** · Replaces the ring in ADR-0009 and ADR-0061

- `Avatar` never draws a ring, at any size, for a person or a thing. Screens do not add one.
- `AvatarGroup` keeps the white gap between overlapping avatars. A focus ring on a button that holds an avatar also stays.
- Nothing paints outside the avatar's box now, so a table column no longer needs `wrap` for it.

Why: beside square avatars, tiles and logos, the ring looked like a stray halo.

### ADR-0091: Scrollbars show on hover and float over the content
**2026-12-23** · Replaces the earlier rule that a scrollbar is never shown

- `ScrollbarOverlay`, mounted once in the root layout, draws the scrollbar for every region with `.ds-scroll`. A region that scrolls needs only that class.
- Nothing shows at rest. A 3px bar shows while the pointer is in the region. At the edge it grows to a 6px handle in a 10px track with arrows. It never moves content.
- Handles are neutral. A dark surface sets `data-scrollbar="inverse"`.
- A region that cannot carry the class is added in two places: the hidden-bar list in `globals.css`, and `REGIONS` in `ScrollbarOverlay.tsx`.
- Touch devices keep their own scrolling, and `TextArea` keeps its thin bar.

Why: people without a mouse wheel had nothing to drag, and nobody could see that a region held more.
Not chosen: the browser's own scrollbar (always visible and takes width).

### ADR-0092: Records that need different columns get their own tabs
**2026-12-23**

- When a column can never apply to one kind of record, give each kind its own tab with its own columns, and drop the column that named the kind.
- The create button names the open tab's kind ("Add Internal Identity Type"), and its form does not ask again. The tab is in the address, so Back returns to it.
- A column that is only empty for now ("No Requesters") is not a reason to split.
- If people need to compare or search both kinds together, keep one table and leave the column out.

Why: internal identity types read "Not Applicable" twice on every row.
Not chosen: one table with a filter (the empty columns stay until someone filters).

### ADR-0093: One group of fields needs no heading
**2026-12-23** · Narrows ADR-0013

- `FormSection` is for two or more groups. A drawer or modal with one group puts its fields straight in the body. When a second group is added, both get a heading.

Why: "Basic Details" over two fields only repeated the drawer's title.
Not chosen: always a heading, for consistency.

### ADR-0094: Choosing a starting point does not activate it
**2026-12-23**

- What an admin picks to start from opens as a **Draft**. It becomes Active only through a button that says so: Activate, Save & activate, or Use This. Until something is active, Save works even with no change made.
- Leaving a builder with unsaved work asks Save, Discard or Keep Editing. Right after choosing a starting point, Back asks only Select Another Form or Keep Editing.
- An object that needs setup is Draft, Active or Inactive, with the setup checklist while it is a Draft. A part it cannot work without blocks its Activate. Before that part is chosen, its tab is an empty state with the button that chooses it.
- Activating the form of a Draft identity type also activates the type, and the confirmation names both. After that the two are separate.

Why: picking a ready-made onboarding form made it Active while the admin was still editing.
Not chosen: activating the form and the type in two steps (the second click added nothing).

### ADR-0095: Think as an identity governance expert as well as a designer
**2026-12-24** · Replaced December 2026: the working rules now live in AGENTS.md

- Product work is checked for accountability, least privilege, separation of duties, audit proof, enterprise scale, and what happens when someone joins, moves or leaves.
- When the governance view and the design view disagree, say so and recommend one.
- Raise a gap; do not build it without being asked. Small visual changes need no governance comment.

Why: a clear screen can still leave a gap, such as an AI agent with no accountable owner.
Not chosen: keeping this only in one assistant's memory.

### ADR-0096: Shadows come from the scale
**2026-12-24**

- `shadow-scroll` (`elevation.scroll`) sits under a pinned header, only while content is scrolled beneath it. The top bar and the Settings window use it.
- Every other shadow is `xs` to `xl`. The sidebar's collapse button is `md`. A dragged column is `lg`, like other things that follow the pointer.
- A ring drawn with `box-shadow` is an outline and may be written in place with color tokens.
- Exception: the sample window on the Branding page, which is an illustration.

Why: two headers did the same job with different hand-set shadows.
Not chosen: `md` with opacity on each header.

### ADR-0097: Developer handoffs live in one folder
**2026-12-25**

- Every handoff is in `docs/handoffs/`, named `<screen>-handoff.md`.
- A screen has one current handoff. When a new one replaces it, delete the old file; git keeps it.
- A handoff describes one screen. Rules do not go in it.

Why: handoffs sat in four places, with old ones beside current ones.

### ADR-0098: Product code builds no parts by hand
**2026-12-25**

- Product code imports no MUI component. Icons are the exception. Use the design system parts, including `IconButton`, `Pressable`, `DisclosureHeader`, `DecisionButton`, `Spinner` and `Popover`. `Menu` has `detailed` rows, `href` items and `align="start"`. A missing part is added to the design system first.
- `check:layout` fails on an MUI import, a raw button, field, table or dialog, and a raw color, and names the component to use. Five raw buttons (the sidebar and the login page) and six raw fields are on the baseline, which can only shrink. MUI imports, raw tables and raw dialogs are at zero.
- `check:registry` fails when a design system folder is not in `registries/components.json`, when an entry has no source file or no docs page that names it, or when a docs page is not in the navigation.
- `npm run check` runs every check. `verify` and `prebuild` both use it.
- A check cannot tell whether the right component was chosen. Review does that.

Why: "reuse the design system" was only written down. 13 files used MUI directly, and 92 files held 203 hand-written buttons.

## Product Decisions

### PDR-0001: The Directory and its core entities
**2026-07-20** · Partly out of date: tab lists changed (application tabs: PDR-0003), and Governance Group is now called Governance Team

- Seven entities are the base for every feature, each with a list and a detail page: **User Identity** (a person, and what "user" means), **App Account** (that person's account in one application), **Application**, **Entitlement** (a unit of access inside an application), **Technical Role** (a bundle of entitlements), **Business Role** (technical roles for a job, plus entitlements if needed), and **Governance Team** (reviewers and owners).
- Owners are always User Identities.
- Risk Score is 0 to 100: Critical 75–100 red, High 50–74 orange, Medium 25–49 yellow, Low 0–24 blue.
- Wherever they appear, applications show their description, entitlements and roles show description and risk score, and accounts and people show email.

Why: features built one at a time had three versions of a user and different risk displays.
Not chosen: one role entity with a type; documenting the entities without building screens.

### PDR-0002: Accounts and entitlements inside Reconciliation
**2026-09-10** · Replaced by PDR-0003

- An application's accounts, entitlements, syncs and sync history were all shown on its Reconciliation tab, with no tabs of their own.

Why: the lists are what a sync brings in, so they were treated as one story.
Not chosen: three separate tabs; one long scrolling page.

### PDR-0003: An application's contents have their own place after Reconciliation
**2026-09-10** · Replaces PDR-0002. Partly out of date: App Accounts and Entitlements are now lists inside one **Application Resources** tab

- Reconciliation shows what the connector did: last sync and history. What the application holds is shown separately, right after it.
- The application tabs today are Overview, Configure, Policies, Reconciliation, Application Resources, Owners and Baseline Access. Application Resources has a side list of Accounts, Entitlements, Resources and Licenses (when it has any).
- Counts on Overview and in the Applications list link to the matching list.

Why: "what did the sync do?" and "what does this application hold?" are different questions.
Not chosen: keeping the lists inside Reconciliation; placing them before it.

### PDR-0004: A policy decides who does manual provisioning work
**2026-12-16** · Merged into the Provisioning Policy by PDR-0017

- For each manual operation, a policy names who does the work: Application Owner, User Manager, Entitlement Owner (when the task has one) or governance teams. A pending manual task shows those people.
- An application follows one policy. The Default Policy covers every other application, is always active and complete, and lists the applications it covers, read-only. An operation with nobody named falls back to the Default Policy, and the screen says who that is.
- Several operations can be selected and assigned at once.
- To confirm with the product team: everyone assigned gets the task and the first to finish closes it; adding an application that already follows a policy moves it.

Why: in the real product, an empty row used the default without saying who that is.
Not chosen: a grid of checkboxes (hides the fallback); choosing people on each application.

### PDR-0005: Out-of-band review rules can be shared by a policy
**2026-12-16** · Merged into the Provisioning Policy by PDR-0017

- An application follows at most one policy for changes made outside IGA.
- A policy never accepts changes that are already pending.
- **One set of reviewers covers every kind of change** (owner, 2026-12-17). A role that cannot review a change, such as the manager of a brand-new account, leaves it to the other reviewers and administrators. PDR-0017 changed this to reviewers per kind; the Provisioning Policy screen today is back to one set.
- No longer true: "there is no default policy", and an application keeping settings of its own instead of a policy.

Why: an administrator with many applications repeated the same choices on each.
Not chosen: letting an application override part of a policy (nobody could tell which rule applies).

### PDR-0006: An application's policies are on one tab
**2026-12-16** · Partly out of date: the Policy or Custom choice is gone, and an application only follows policies

- The **Policies** tab comes after Configure. It has a card for the approval policy, one for who reviews out-of-band changes, and one for who completes fulfillment tasks. `?tab=approval` still opens it.
- The last two cards each choose a Provisioning Policy (PDR-0023). With no policy chosen, the Default Policy applies.
- The out-of-band card shows only for connected applications.
- The setup checklist lists **Policies** after Configure.

Why: the three were in three different places, and fulfillment could be set only from the policy's side.
Not chosen: a segmented switch (showed Policy as chosen before one was picked); an Attach Policy button with the way back in a menu (hid the other choice).

### PDR-0007: Out-of-band changes have one page for all applications
**2026-12-16** · For a few days a tab of Provisioning Tasks (PDR-0017); its own page again since 2026-12-21

- **Administration > Out-of-Band Changes** (`/iga/out-of-band-changes`) lists every connected application's changes. It sits just above Provisioning Tasks. An application's Overview says how many are pending and opens this page filtered to it. Reviewers see theirs on the same screen (`OobChangesQueue`).
- The name is always "Out-of-Band Changes", never "Inbound" alone, which also describes a normal sync. The card in Manage Connections says "Inbound (Out-of-Band)", because it sits under Inbound (owner, 2026-12-25).
- **Every change found has a provisioning task** with the origin Out-of-Band Change (owner, 2026-12-17). Its status is **Provisioned**, because the change has already happened. A chip says whether its review is done: **In Review** or **Reviewed**. A revert is a second change, so it gets a second task.

Why: an administrator could not see everything pending.
Not chosen: a separate tab for these tasks; a status such as Awaiting Confirmation; reviewing from the Applications list.

### PDR-0008: Entitlement V2 request demo
**2026-12-16** · Replaced by PDR-0016; the demo is removed

- A demo of step 2 of an entitlement request, with the list on the left and the selection on the right, and tabs for new access and for extending access.
- What was kept: extending access, showing SoD conflicts before submitting, and picks that stay when a search or filter hides their rows.

Why: step 2 opened empty and showed picks one application at a time.

### PDR-0009: License governance finds unused licenses by policy
**2026-12-17**

- **Administration > License Governance** lists applications with licenses. Each opens three tabs: Licenses, Reclaim Candidates, Policies.
- An inactivity policy belongs to one application and sets the days without a sign-in. It covers all licenses or chosen ones, and the form says how many match before saving. An administrator starts detection; matches become reclaim candidates.
- **Reclaim** removes the license and shows in Provisioning Tasks. **Dismiss** leaves it for a set time or with no end date. Both need a justification and work in bulk.
- Each row gives a reason (days without a sign-in, inactive user, orphan account), not a risk level.
- The application's own page lists its licenses to read only, and links here when any wait for a decision.
- To confirm: when several policies match, the one with the fewest days is shown; a reclaim succeeds at once in the prototype.

Why: the real product's policy holds only a number of days, so a second policy on the same application adds nothing.

### PDR-0010: A manager reviews all of a person's access, each grant once
**2026-12-17** · The screen is replaced by PDR-0015; the rules below stand

- **Access is decided where it is granted.** A role, an account, a directly assigned entitlement and a license each get one decision. An entitlement that only a role grants gets none; it names its roles.
- **Rejecting an account takes everything assigned to it**, with no further decision. **An account stays while a role still needs it.**
- Reject says first what is removed, what stays, and what keeps it.
- To add an access type, add it to `REVIEW_TYPES` and `accessOf` in `src/data/user-access-items.ts`, and give it an icon in `accessReviewParts.tsx`.
- To confirm: a campaign includes every access type; a completed campaign keeps the scope it ran with; an inherited technical role is decided through its business role unless it is also assigned directly.

Why: access overlaps, so a decision on one grant could have no effect and nobody would know.

### PDR-0011: Reviewer and end-user dashboards lead with what needs action
**2026-12-17**

- **Reviewer:** one tile and one card per queue: requests, certifications, work items, SoD violations, sponsored users. Earliest due first; violations by risk. A tile says how many are overdue.
- **End user:** tiles count the access held. Cards show access ending within 30 days with Extend, requests, decisions, request status, profile, and a way to start a request.
- A row opens its item. Work items have no page of their own, so those open the list. A count comes from the list it opens (`src/data/reviewer-queue.ts`).
- The dashboards share `CustomizableDashboard`, and each saves its own layout. The Identities page does not use it (PDR-0020).
- Left out: owned assets and provisioning tasks for the reviewer, and Emergency Access for the end user.

Why: both dashboards were placeholders.

### PDR-0012: A risk score for internal user identities
**2026-12-17** · The calculation (point 1) and layout are replaced by PDR-0018; the rules below stand

- Every point has a reason the reader can open.
- An accepted risk counts half until it ends, then in full. A violation resolved by revoking access counts nothing, unless the application refused the revocation.
- An outlier must be unusual in every peer group of the person and carry at least Medium risk. Groups with fewer than five members are left out.
- The same item can count in more than one factor.
- A disabled user identity has no score.
- The score also shows beside the status on the identity, and as a column and filter on Internal Identities.

Why: a person had no score, only charts and tables that never answered "how risky is this person, and why?".

### PDR-0013: Role mining
**2026-12-17**

- Mining looks at user identities, not accounts, and uses fixed rules. People are grouped by the access they share. An entitlement joins the role when the minimum coverage of the group has it. A person stays with at least half of the role.
- Access that 80% of people have is set aside as Common Access, with a link to birthright policies. Anyone who fits no role is an outlier, shown with the closest role.
- A suggestion says which direct assignments it replaces and who would gain access. Administrators can leave out entitlements and people first.
- SoD conflicts and similar roles are shown before creating. They warn and do not block.
- Creating makes a **technical** role with an owner. Assigning it is optional. Rejecting needs a reason, can be undone, and removes nobody's access.
- To confirm: should creating need approval, should replaced direct assignments be removed, should a rejected role stay away in later runs?

Why: the real product suggests "Role 0" without saying why, or what accepting it changes.

### PDR-0014: The top bar names the console and switches it
**2026-12-17**

- The console's name and icon sit in the top bar, between notifications and the account, and are also the switcher (`ConsoleSwitcher`).
- The menu gives each console one line on what it is for. The current one is the shaded row, with no check mark. Prototype tools (Email Templates, UX Research, Design System) sit under a line.
- A reviewer or end-user page always shows its own console, however it was reached. Leaving it returns to the console the user chose.
- Console icons are grey. The name tells them apart, not a color.

Why: users could not tell which dashboard they were on.
Not chosen: tabs in the top bar (crowded beyond three or four); a second dark strip; a color per console (looked like a stray outline); placing it before the breadcrumb; counts of waiting work in the menu.

### PDR-0015: A manager reviews a person's access in one drawer
**2026-12-18** · Changed 2026-12-21 (owner): the per-person page and its table are removed

- **Review** on the manager's list opens the review drawer straight away, on the person's riskiest open item. The drawer lists access by role, then by application account with what sits on it.
- An open SoD violation is marked in the drawer's subtitle. **Bulk Action** lets the manager check items and make one decision for all of them.
- **Only a rejection needs a reason.** Access that only a role grants has nothing to decide.
- Before reviewing, the manager answers one question: "Do these user identities report to you?", Yes or No.
- Gone with the page: one table with a row per decision, one-click approve on the row, Approve Low Risk, and the per-person Outcome tab.
- To confirm: approvals without a reason. The other review types still ask for one.

Why: eight decisions had taken seven tabs, a nested list and a form. The later table repeated the drawer's own list.
Not chosen: an accordion per application (unusable at 40); a list of applications beside a table; one item per screen.

### PDR-0016: Extending access, and SoD violations, in a request
**2026-12-18** · Replaces PDR-0008

- The picker drawer in step 2 has three tabs: **Apps**, **Entitlements**, and one for extending access the person already holds (now labeled "Extend Current Entitlements"). One selection holds new access and extensions.
- Access already held is left out of Apps and Entitlements. Permanent access is listed but cannot be selected. Access that has ended is requested as new.
- The end date is set in step 2, not in the drawer. An extension must end after the access it extends.
- Saving checks active SoD policies against what the person holds plus what is requested. The screen names the policy and both sides of the conflict. It **warns and does not block**, and the approver sees it too. Only violations this request takes part in are shown. A technical role is checked by what it grants.
- Open: the business rules say a preventive policy blocks the request, but SoD policies have no preventive or detective setting yet. Application requests are not checked.

Why: a request could cause a violation that nobody saw until later.

### PDR-0017: One Provisioning Policy covers manual tasks and out-of-band review
**2026-12-18** · Changed 2026-12-21 (page), and partly out of date (see the last point)

- One policy at `/iga/provisioning-policies` decides both who completes manual work and who reviews changes made outside IGA. The old Fulfillment and Out-of-Band policy routes redirect to it.
- The Default Policy covers every application without an active policy of its own. It cannot be deleted or deactivated. Anything another policy leaves empty falls back to it, and the row says who.
- Every application is governed, so "no policy" never means "accept everything".
- A change already pending stays pending when a policy changes. Only changes found later follow the new policy.
- Changed 2026-12-21 (owner): Out-of-Band Changes is its own page, not a tab of Provisioning Tasks (PDR-0007).
- Different in the app today: the policy has one **Configure** tab instead of Task Assignment and Out-of-Band Review; one set of reviewers covers every kind of change, not reviewers per kind; and applications have no custom policy settings. Whether changes are detected at all is still set on the application, in Configure.

Why: two policies for the two directions of a change grouped applications differently and were hard to follow.

### PDR-0018: The identity risk score starts from the worst problem
**2026-12-24** · Replaces the calculation in PDR-0012

- **Score = start + (100 − start) × points ÷ 100**, in `src/data/identity-risk.ts`. The worst problem sets the start: 50, 25 or 0.
- A severe problem starts the score at 50: an open Critical SoD violation, an unused account with Critical access, or Critical access granted outside the platform. Each further one adds 10, up to 70.
- Points, 100 in all: SoD 30, high-risk access 25, peer outliers 10, unused accounts 10, out-of-band access 10, overdue reviews 10, no active manager 5. High-risk access and peer outliers add points in steps. An unused account counts by its most powerful access.
- Someone who leads others and reports to nobody is not missing a manager. One Critical SoD violation makes a person High, not Critical; the violation still shows as Critical.
- The score ranks; it does not enforce. **Reduce Score** previews what each action would bring and leaves out actions that change nothing. **How It Is Calculated** explains with examples, never a formula.
- Not built: a rule for a disabled person with active accounts, score history, admin settings for the points, external identities, sign-in signals. Check the points on real data before customers rely on them.

Why: adding up capped factors made one Critical SoD violation read as Medium, and 6 and 27 risky items score the same.

### PDR-0019: A sidebar group opens its own page
**2026-12-24**

- The name opens a page, and the arrow opens the list. The dropdown can be removed later without moving any page.
- **Identities** opens the identities overview (`/iga/identities`). `/iga/directory/all-identities` still opens it, and All Identities is no longer in the list.
- **Policies** and **Roles** open a page of cards, one per page in the group, with what it is for and how many records it holds. The cards come from `navigation.json`, so page and sidebar always match (`NavGroupPage`).
- The breadcrumb links to the group's page when it has one. A group without a `route`, such as My Assets, only opens its list.

Why: these names looked like places but were not, and the aim is a sidebar without dropdowns.

### PDR-0020: The Identities page shows identity types, then risks
**2026-12-24**

- A card for each identity type comes first: Internal, External, and Non-Human once it is switched on (`NHI_ENABLED` in `src/data/non-human-identities.ts`). It shows how many there are and who they are, and opens the list.
- Only identities. App Accounts, IAM Groups and Orphan Accounts are not here.
- Risks come below, one card each. Risk level is a donut, because it splits everyone. The others list up to four people. A risk with nobody in it stays and says so.
- A count opens exactly the rows it counted. The list reads its filter from the address (`?status=inactive&accounts=has`), so it shows as on and can be cleared.
- No Customize on this page. Its order is the point.

Why: a page of charts did not show which identity types exist or where to go next.

### PDR-0021: The maximum length of external access counts from the first day
**2026-12-25**

- An identity type's maximum runs from the person's start date, however often their access is extended. The onboarding form, the sponsor's approval and Extend all follow it.
- At the maximum, Extend says so. An administrator can raise the maximum on the identity type.
- For several people at once, the shortest limit applies, and people at their maximum are left out by name.

Why: if the count restarted with each extension, a 180-day contractor could stay forever without anyone deciding it.

### PDR-0022: An application chooses which out-of-band changes are detected
**2026-12-25** · **Not confirmed**: waiting for the owner's manager. To remove it, set `OOB_DETECTION_ENABLED` to false in `src/data/out-of-band.ts`

- Configure > Manage Connections has a blue card, **Detect Inbound (Out-of-Band) Changes**, at the top of Inbound. Its white sub card, **Changes to Detect**, has one field that reads **All Changes** (default) or names the kinds chosen. Its pencil opens a drawer with a switch per kind of change and, for account attributes, which ones. This changes PDR-0017, where an application had no settings of its own.
- What is left out is accepted at the next sync with nobody verifying it. The drawer says so, and at least one kind must stay on there.
- A switch on the card turns detection off, on by default. Turning it off asks first, because every new change is then accepted with nobody verifying it. The choice of changes is kept, and the Policies tab says detection is off.
- Changes already waiting stay.

Why: some applications change attributes such as a phone number all day, and verifying each one hides the changes that matter.
Not chosen: setting it on the Provisioning Policy (applications sharing reviewers map different attributes); Sync All and Custom radios (owner: a radio that opens a drawer feels wrong); the Policies tab, where it first was (policies say who does the work; the inbound fetches find the changes).

### PDR-0023: An application can follow a different policy for each job
**2026-12-25** · Changes PDR-0017, where one policy covered both

- On an application's Policies tab, Out-of-Band Change Verification and Fulfillment sit together under **Provisioning Tasks**, and each chooses a Provisioning Policy. Changing one never changes the other.
- A policy's Applications tab has **Applies To** again, naming what each application follows it for. **Edit Usage** changes it, for one application or several. Adding applications asks the same question, with both on. Each job is a card with a switch that names the policy it stays on, moves from or goes back to.
- A job taken off a policy goes to the Default Policy. Identity sources and applications that are not connected have no out-of-band changes, so they show only Fulfillment.

Why: the tab showed two fields, but changing one quietly changed the other. Security can verify changes while IT does the manual work.
Not chosen: one policy for both, without the column (owner's choice on 2026-12-21, reversed).
