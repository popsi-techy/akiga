---
"@akiga/design-system-app": patch
---

Execution history is now a table with a search box and a status filter above it, and a row (or its View Details action) opens the full run — outcome, timing, execution path, access provisioned and run details — in a right-side drawer, replacing the two-pane rail-and-detail layout.

For a workflow the columns are Target Identity (avatar, name, email), Workflow Type (Joiner / Mover / Leaver), Trigger Source, Status (Completed / In Progress / Failed / Partial Failure, with an inline Retry on failed runs), Triggered At and Actions. Approval-policy history keeps its run-led columns.

The drawer splits into two tabs — Details and Execution path. Details is organised into titled sections — Status details (current status, with a failed run's Retry highlighted in the section header), Basic details, and Access provisioned — each a plain outlined container. Execution path is drawn on the shared TimelineRail — the same tone-tinted nodes, dashed connector and per-step cards the SoD review and request-governance timelines use.
