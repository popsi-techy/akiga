---
"@akiga/design-system-app": minor
---

Each external identity type owns one onboarding form with versions, laid out like a workflow's page: the active version on top, drawn in full, and the others in an accordion below. Version 1 is the System form, from a prebuilt one, and cannot be changed or deleted; every edit is saved as a new version. One drawer adds and edits a type (basic details, access length, external onboarding); adding an external type then leads to choosing what its form starts from, which opens in the builder. The separate External Onboarding Forms setting is removed.

The Identity Types list has External and Internal tabs, each with its own columns and add button (ADR-0092). Identity classification on a connected application now offers every identity type from System Settings instead of a fixed list of four.

MultiSelect takes `placeholder`, grey like Select's, for a form field with nothing chosen yet. `emptyLabel` stays for filters, where nothing chosen means "All".

CatalogCard's `secondaryAction` takes `iconOnly`: an icon beside the corner arrow, for a preview on a card that opens on click.

Email template versions read System or Custom, under Type, instead of Global or Custom under Scope. Workflow template cards read System too.

FlowCanvas exports `CanvasExpandButton`, its Expand button, so other canvas previews expand the same way.

Identity types are Draft, Active or Inactive. A new external type open for onboarding is a Draft with a setup checklist (with onboarding off it is Active at once and needs no form): the form it starts from is a Draft too, and activating it activates the type too, after a confirmation that names both (ADR-0094). Leaving the form builder with something not kept asks to save, discard or keep editing.

CatalogCard: `media` is optional, so the title can lead with the corner actions on its line, and `tags` puts pills at the foot of the card.
