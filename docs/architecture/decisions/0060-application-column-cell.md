# ADR-0060: A secondary Application column is always ApplicationCell

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Tables that name the application a row belongs to (accounts, entitlements, request items) drew that
column four ways: a letter tile, an outlined logo, plain text and brand-coloured text.

## Decision

- A secondary "Application" column renders `ApplicationCell` (`components/product/directory/appResources.tsx`):
  the bare vendor logo (`AppIcon variant="plain"`, 18px, no tile, outline or background; an unknown
  app shows the neutral Widgets glyph), then the name in secondary text.
- When the row IS the application (primary column), the leading mark is the logo tile
  (`ApplicationAvatar` / `EntityAvatar kind="application"`), never a letter avatar. A
  TableSelectDrawer of applications passes `renderAvatar` with `ApplicationAvatar`.

## Consequences

- One look for the column across the product; custom app instances resolve their type's logo
  when `id` is passed.

## Alternatives Considered

- *Plain text*: loses the fastest way to recognise an app.
- *AppBadge letter tiles*: read as a second avatar column.
