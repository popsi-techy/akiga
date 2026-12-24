# ADR-0095: Think as an IGA/IAM expert as well as a designer

- Status: Accepted.
- Date: 2026-12-24
- Amends `AI_CONSTITUTION.md` §2.

## Context

The constitution asked AI assistants to work as a designer, design system architect and engineer. It
did not ask for identity governance expertise. A screen could be clear and consistent and still leave a
governance gap, such as an AI agent with no accountable owner. The product owner asked for both views
on every request.

## Decision

- §2 names an **IGA/IAM domain expert** first among the roles.
- Product work is checked for accountability, least privilege and separation of duties, audit proof,
  enterprise scale, and what happens when someone joins, moves or leaves.
- When the governance view and the design view disagree, the assistant says so and recommends one.
- A gap is raised, not built. "Do not invent product requirements" still applies.

## Consequences

- Some requests get a short objection or a suggestion with the work. Small visual changes need no
  governance comment.
- `CLAUDE.md` repeats the role in its summary, so it was updated to match.

## Alternatives Considered

- *Keep it only in an assistant's memory*: other assistants working here would never see it.
- *Put it in the design rules index*: that lists design, copy and domain rules, not how an assistant
  should work.
