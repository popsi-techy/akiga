# ADR-0040: In a table, a type is its own column

- Status: Accepted.
- Date: 2026-12-01

## Context

Tables showed a row's type three ways: a neutral chip beside the name (Request Governance's
"RG-2405 Technical Role", the Role Owner wizard's roles), a chip stacked under the name (the
end user's My Requests), and a Type column (Access Certification, Peer Analysis, Campaign
Analysis, reports). The same fact moved around from table to table.

## Decision

1. In a table, a type (resource type, review type, request type, account type, role kind) is a
   **Type column** of neutral chips (`StatusChip intent="neutral" dot={false}`), sortable, after
   the first column. The first column carries the name (or ID) alone.
2. Outside tables — cards, run logs, review-item lists, pickers — a type stays a neutral chip
   beside the name, never a line under it.

## Consequences

- Request Governance, the end user's My Requests and the Role Owner wizard's roles table get a
  Type column; their first columns lose the chip.
- A column can be sorted and filtered on; a chip beside a name can do neither, and it made name
  columns uneven in width.

## Alternatives considered

- **Chip beside the name everywhere.** Rejected: in a table it cannot be sorted, it competes
  with the link that the first column is (ADR-0037), and long names push it out of view.
