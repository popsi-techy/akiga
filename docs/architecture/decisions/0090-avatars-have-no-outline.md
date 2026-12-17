# ADR-0090: Avatars have no outline

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

A person's avatar had a thin ring in the brand tint, 2px off its edge. Beside square avatars, icon tiles and
app logos, none of which have one, it read as a stray halo and added noise to every list of people.

## Decision

1. `Avatar` draws no outline, for a person or a thing, at any size. Round still means a person (ADR-0061).
2. `AvatarGroup` keeps its white gap. That separates overlapping avatars; it is not an outline.
3. Screens do not add a ring of their own. A focus ring on a button that holds an avatar stays.

## Consequences

Nothing paints outside the avatar's box, so a table column no longer needs `wrap` only to avoid clipping it.
