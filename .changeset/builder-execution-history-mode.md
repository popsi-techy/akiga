---
"@akiga/design-system-app": minor
---

Workflow builder gains an Execution History mode beside Versions: the header toggle turns the builder to this workflow's runs — a 320px run list on the left (search, status chips, newest selected on open), the selected run on the canvas in the middle (Run Details, Jump To Failure, Refresh), and the selected block's details with Retry on the right. The run canvas, block panel and retry dialog are shared with the Execution History tab's drawer (`WorkflowRunCanvas`, `useRunRetry`).
