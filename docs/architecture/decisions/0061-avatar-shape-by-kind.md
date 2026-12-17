# ADR-0061: Avatar shape says what the subject is: a person is round, an entity is square

- Status: Accepted. Its ring is superseded by [ADR-0090](0090-avatars-have-no-outline.md).
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Lists mix people with things (applications, policies, roles), and both render as one letter on the
same brand tint. The shape is the only signal of which is which before the name is read. Leaving the
shape to each caller had produced an audit log with a round actor and an owners table of square people.

## Decision

- `<Avatar kind="person">` is round; `kind="entity"` (default) is a rounded square. There is no
  `shape` prop.
- Owner, actor, requester, manager and account holder are `person`. Application, policy, workflow,
  role, governance team, emergency-access profile and certification are `entity`.
- An app account of type User or Privileged is `person`; a Service account is `entity`. Use
  `accountAvatarKind(row)`.
- A person avatar carries a ring in its own brand tint (`ring-brand-subtle`), never grey: a grey halo
  reads as inactive.
- Every avatar is one letter, `#EB5424` on `#FFF4EE`. This pairing (3.33:1) is a knowing waiver of
  ADR-0005 for decorative initials; do not "fix" it.

## Consequences

- The ring paints outside the box, so table cells holding avatars need `wrap` or room (ADR-0056).

## Alternatives Considered

- *A `shape` prop*: asks what it should look like instead of what it is; callers got it wrong.
