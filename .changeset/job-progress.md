---
"@akiga/design-system": minor
---

New component: `JobProgress`, for a slow job the reader started and can watch, cancel, or
collect the result of.

Sealing a compliance package takes minutes, and it used to start from a confirmation modal
that then had nothing to say while the work ran. `JobProgress` sits in the page instead (the
DetailShell `notice` slot, so it holds on every tab): the job's mark, one progress bar with
its percentage, a time estimate, and Cancel. No steps, because the job reports a percentage,
not stages. When the job ends it becomes the result: a drawn tick and Download on success, a
red bar on failure, neutral when canceled.

First use: the SAMA framework page. Seal Package starts the job directly (the period and
readiness it needs are already in the header), one seal runs at a time, Cancel asks for
confirmation, and Package History gains a Status column (In Progress, Ready, Canceled) with
download only for ready packages. The seal modal is removed.
