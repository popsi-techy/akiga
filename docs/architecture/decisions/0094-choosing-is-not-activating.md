# ADR-0094: Choosing a starting point is not activating it

- Status: Accepted.
- Date: 2026-12-23
- Builds on ADR-0015.

## Context

Picking a prebuilt onboarding form for a new identity type made it Active at once. The admin was
still in the builder, the status chip already said Active, and Save was disabled because nothing had
changed.

## Decision

- What an admin picks to start from opens as a **Draft**. It becomes Active only through a button that
  says so: Activate, Save & activate, or Use This.
- Until something is active, Save and Save & activate work without a change. Keeping the starting
  point as it is counts as a choice.
- Leaving a builder with something not kept asks: Save, Discard or Keep Editing. Right after
  the choice, Back returns to choosing, so it asks only that: Select Another Form or Keep Editing.
- An object that needs setup is Draft, Active or Inactive, with the setup checklist while it is a
  Draft. A part it cannot work without, such as the form, gates its Activate.
- Before a part is chosen, its tab is an empty state with the button that chooses it.

## Consequences

- Activating the form of a Draft identity type activates the type too, wherever it is done: the form is
  the one part it cannot work without. The confirmation names both.
- After that the two are separate. An Inactive type stays Inactive when a new version is activated.

## Alternatives Considered

- *Activate the form and the type separately*: tried first. The second click added nothing, since only
  an optional step was left between them, and a type with an active form still said Draft.
