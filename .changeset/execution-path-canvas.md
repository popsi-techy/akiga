---
"@akiga/design-system-app": patch
---

The Execution path tab now renders the workflow as a flow canvas with the run overlaid — the same read-only canvas and simulation overlay the builder's Test run uses — instead of a vertical step timeline. Each node takes the run's outcome (passed / failed / skipped / waiting) and the trace threads Start → visited nodes → End. The run drawer is widened to fit the graph. WorkflowFlowPreview gains an optional `simulation` pass-through; approval-policy runs (no workflow) keep the step timeline.
