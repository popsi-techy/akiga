# ADR-0088: A drawer or modal title names the job; the subtitle explains it

- **Status:** Accepted
- **Date:** 2026-12-16
- **Extends:** ADR-0023 (professional titles and descriptions)

## Context

The Provisioning Task drawer was titled with the record ("Create Account") and subtitled with
identifiers ("PT-98422 · Manual Change"). The reader learned what the record was, but not what
they were there to do: complete it, resolve it, or only look. Modals already worked the other
way ("Mark as Completed", "Confirm that the change was made by hand in the application").

## Decision

1. A drawer or modal title says **what the user does there**, in Title Case: a verb and the
   object in IGA vocabulary ("Complete Provisioning Task", "Resolve Provisioning Task",
   "Review Provisioning Task"). This is the one exception to ADR-0023's noun-phrase titles.
2. When the job depends on the record's state, the title follows the state.
3. The subtitle is one sentence saying how to do the job or what the user will find, naming
   the place or object ("Make this change by hand in AWS, then mark it as completed or failed.").
4. Identifiers (references, ids) are not the subtitle. They go in the body's details.

## Consequences

- The Provisioning Task drawer follows this; its reference moves to a Reference row in Details.
- Other drawers are brought into line as they are touched.
