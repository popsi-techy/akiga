# Which Component to Use

Look here before building anything. Import from `@ds/components`. For options and states, read the component's entry in
`registries/components.json` and its page in the running app under `/components`. `npm run check:docs` fails if a
component is missing from this list.

## Actions

| Component | Use it for |
|---|---|
| `Button` | A labelled action. One `primary` per screen; the rest `secondary` or `ghost` |
| `SplitButton` | One usual action, with a few alternatives of the same kind behind the arrow |
| `IconButton` | A bare icon action. It needs a `label` |
| `Pressable` | A row, card or tile that is one button as a whole |
| `DecisionButton` | The approve or reject square in a review row |
| `TextAction` | A blue text action with an icon, such as Assign Manager on an empty value |
| `Menu` | The ⋮ actions of a row or card, or a button that opens choices |
| `RowActions`, `ViewDetailsButton` | View details and remove, at the end of a table row |
| `CellActions` | Actions on a value inside a cell, shown on hover |
| `CopyButton` | Copying a value |
| `DismissButton` | The ✕ that removes an item or clears a value. Not for closing a drawer |
| `CardLink` | A card's way to the full page |

## Typing and Choosing

| Component | Use it for |
|---|---|
| `Input`, `TextArea` | One line, several lines. `Input` also shows a value to copy |
| `AttachmentTextArea` | A reason with files as proof |
| `FileAttachmentField` | Files only |
| `RichTextEditor` | A short formatted text in a form |
| `BlockEditor` | A whole document |
| `ClickToEditText` | Renaming in place |
| `Select` | One choice from a list. `searchable` when it is long |
| `MultiSelect` | Several choices from a short list |
| `Combobox` | Free text with suggestions |
| `RadioCardGroup` | One choice where each option needs explaining |
| `Radio`, `Checkbox`, `Switch` | One of a few, any of a few, on or off now |
| `SegmentedControl` | Two to four views of the same content, one always on |
| `ModeBar` | Tiles that change the whole form below them |
| `DatePicker`, `TimePicker`, `PeriodPicker` | A date, a time, the period a page covers |
| `TableSelectDrawer` | Picking records from a long list, with what is chosen beside it |
| `SelectableList`, `SelectionPanel` | The two halves of that, inside your own layout |
| `ChipPicker`, `PickerSlot` | A settings row, or a form row, that shows what was chosen elsewhere |

## Tables and Lists

| Component | Use it for |
|---|---|
| `DataTable` | Every table |
| `DirectoryListPage` | A whole list page: title, search, filter, table. Shows loading, failed and no matches itself |
| `FilterButton`, `FilterDrawer` | Filtering a page's table |
| `FilterPopover` | Filtering inside a drawer or card |
| `FacetFilterBar` | Two to five filters shown in a row |
| `QuickFilter` | Chips for common filters, one at a time |
| `TableColumnsDrawer`, `ChecklistMenu` | Choosing columns, or cards to show |
| `SelectionDock` | A floating bar for bulk work on a list that is not a DataTable |
| `IdentityCell` | A person or account: avatar, name, email |
| `NoteCell` | A short written note in a cell |
| `OverflowChips` | A few names and "+n" in one line |
| `PathName` | A long path that must be shortened sensibly |
| `PeekPanel` | Details beside a table that stays usable |

## Layout

| Component | Use it for |
|---|---|
| `Card` | One self-contained subject |
| `Section` | A titled group in a page, drawer or modal |
| `FormSection` | A titled group of fields in a drawer or modal |
| `Settings` | Settings pages and every label-and-control row |
| `Tabs` | Sections of a page |
| `NavList` | A vertical list of sections inside a panel |
| `DisclosureHeader` | The header that opens a section, in a list that draws its own frame |
| `Accordion` | Secondary content that opens in place |
| `Drawer` | Looking at or editing one thing without leaving the page |
| `Modal` | A short form or a rich decision |
| `Dialog` | A question and its consequence, nothing more |
| `Popover` | A small panel under the control that opened it |
| `NavCard`, `DestinationList` | A page that leads to other pages |
| `CatalogCard` | One item to pick in a gallery of templates or applications |
| `ScrollbarOverlay` | Already on every page. Give a scroll area the class `ds-scroll` |
| `MenuGroupHeading` | Already inside Select and Menu |

## Showing Information

| Component | Use it for |
|---|---|
| `Avatar` | A named person (round) or record (square) |
| `AppIcon` | An application's logo |
| `IconTile` | The icon that starts a list row |
| `InfoRow` | Label and value pairs |
| `EntityTitle` | A heading made of record names |
| `StatusChip` | Every status, and every type or category without the dot |
| `StatusSummary` | Where a record stands, first in its drawer |
| `ValueChange` | Before and after |
| `PathTrail` | How one thing leads to another: "via Finance › Approver" |
| `InfoTip`, `HoverCard` | A grey info icon, and the details it can show |
| `Tooltip` | A few words on hover |
| `JsonView` | Raw data |
| `TimelineItem` | One event in a history |

## Numbers and Charts

| Component | Use it for |
|---|---|
| `StatTile` | One key number that opens a list |
| `StatList` | Many key figures in a report |
| `DonutChart` | How a whole splits |
| `StackedBar` | The same, when there is no room for a donut |
| `BarChart` | Which named thing is biggest |
| `ColumnChart` | One measure over time |
| `RadarChart` | The shape of one thing against others |
| `Meter`, `ProgressRing` | A share of a total; a small count of what is done |
| `Legend` | What the marks in a chart mean |

## Messages and States

| Component | Use it for |
|---|---|
| `EmptyState` | Any empty page, tab or card |
| `Skeleton` | Loading, in the shape of what is coming |
| `Spinner` | Loading with no known shape |
| `JobProgress` | A slow job the person started |
| `LastRunBar` | When something last ran, and how it went |
| `InfoBanner` | A note that stays on the page |
| `NoticeList` | A warning about a short list of items |
| `Availability` | What is down, and what still works |
| `Toast` | The result of an action |

## Flows and Canvases

| Component | Use it for |
|---|---|
| `Stepper` | Up to four steps in a strip |
| `StepTracker` | Steps beside a form, each with a sentence |
| `SetupChecklistDock`, `SetupProgress` | What is left before a draft can be activated |
| `FlowCanvas` | A sequence: workflows, approvals |
| `RelationshipCanvas` | How records connect |
| `CountToggle` | Showing or hiding branches on a canvas |
| `SetupBar` | Parked. Do not use |
