# Personas

The seven people the product is for. **Every line here is an assumption until customer interviews confirm it.** Start
each feature by naming one of them and the question they have.

"Knows" means how much identity governance they know. Routes are real pages in the app. The product has three views
(Admin, Reviewer, End User), so several personas share one.

| Persona | Their question | View | Knows | Visits |
|---|---|---|---|---|
| [IAM Administrator](#iam-administrator) | Is everything connected and correct, and what failed? | Admin | Expert | Daily, for hours |
| [Governance Policy Admin](#governance-policy-admin) | Who will this rule affect? | Admin | Expert | Weekly, more during changes |
| [CISO or Risk Owner](#ciso-or-risk-owner) | Where are we exposed, and is it getting better? | Admin | Good | Weekly or monthly, minutes |
| [Auditor or Compliance Officer](#auditor-or-compliance-officer) | Can you prove it? | Admin, read-only | Good on controls | In bursts, at audit time |
| [Manager or Reviewer](#manager-or-reviewer) | Is it safe to say yes? | Reviewer | Little | A few times a month |
| [Application or Entitlement Owner](#application-or-entitlement-owner) | Who has this, and why? | Reviewer | Some | Monthly, and when asked |
| [Employee](#employee) | How do I get what I need, and when? | End User | None | A few times a year |

One person is often two of these.

## IAM Administrator

**A normal day.** Opens the dashboard, then the failures: a sync that stopped, tasks that did not go through, accounts that
match nobody. Fixes those between messages from people asking for access. In the afternoon connects the next application,
gets halfway, waits two days for its owner to send a credential, and comes back to it.

**Goals**
- Every application connected, and its accounts linked to the right people.
- Joiners ready on day one; leavers out on their last day.
- Fewer manual tasks each month.

**Frustrations**
- "Something went wrong" with no record, reason or next step.
- Setup that forces an order, or loses work when they leave.
- Old applications where a CSV file is all there is.

**Design for them.** Let them set things up in any order and save a draft. Show exactly which record failed, why, and a
retry. Give them exact words, dense tables, filters and bulk actions.

**Screens:** `/iga/dashboard`, `/iga/directory/applications`, `/iga/directory/app-accounts?tab=orphans`,
`/iga/provisioning-tasks`, `/iga/out-of-band-changes`, `/iga/imports`, `/iga/automation/workflows`, `/iga/configurations`

**What a mistake costs.** The most of anyone. One wrong rule or import can remove access for hundreds of people, or leave a
former employee with it. Show the count and the names before it runs.

## Governance Policy Admin

Writes the rules: who approves, what may not be held together, what people get automatically.

- **Goals:** Rules that match how the company really works, with few exceptions, and a record of every change.
- **Frustrations:** Turning on a rule and finding out later whom it hit. Rules that overlap, with no way to see which wins.
- **Design for them:** Show who and how many a rule affects **before** it is turned on. Choosing is not activating: keep a
  draft until they say so. Show versions, who changed what, and the rule in a plain sentence beside the builder.
- **Screens:** `/iga/sod-policies`, `/iga/automation/approval-policies`, `/iga/birthright`,
  `/iga/provisioning-policies`, `/iga/role-mining`, `/iga/certifications`
- **A mistake costs:** Work blocked for a whole department, or so many false violations that everyone ignores the real ones.

## CISO or Risk Owner

Answers to the board and the regulator for gaps, but does not fix them personally.

- **Goals:** See the worst problems first, know who is handling each, and show progress.
- **Frustrations:** Totals with no meaning, scores nobody can explain, and reports that take the team a week.
- **Design for them:** Worst first, with a name beside every problem. One click from a number to the people behind it.
  Explain every score. No setup screens.
- **Screens:** `/iga/dashboard`, `/iga/identities`, `/iga/sod-policy-violations`, `/iga/reports`, and the Risk Analysis tab
  of a user identity
- **A mistake costs:** A risk missed because it was below the fold, or accepted for good without anyone noticing.

They share the administrator's dashboard today. They have no view of their own.

## Auditor or Compliance Officer

Proves that controls worked over a period. May come from outside the company.

- **Goals:** Pick a sample, see who did what and when, and take the evidence away.
- **Frustrations:** Screenshots pasted in documents, dates without a year or time zone, and a missing reason on a decision.
- **Design for them:** Full dates, the person and the reason on every decision, and the scope and period on every report.
  Everything downloads. An empty result says what was checked. Nothing they see can be changed.
- **Screens:** `/iga/reports`, `/iga/reports/compliance/sama-csf`, `/iga/reports/compliance/iso-27001`, `/iga/audit`,
  `/iga/certifications`, `/iga/sod-policies`
- **A mistake costs:** An audit finding, repeated work, or evidence rejected because it could have been edited.

A read-only version of these pages is not built yet. Design for it anyway.

## Manager or Reviewer

**A normal day.** Runs a team: a ward, a sales region, a group of engineers. Access is not their job. An email says a
request is waiting; they open it between two meetings, on a laptop, with four minutes. Twice a year a review arrives with
everything each person on the team can reach. They start it the day before it is due.

**Goals**
- Decide correctly without becoming an expert.
- Finish in one sitting, and not hear about it again.
- Not be the person who approved the wrong thing.

**Frustrations**
- Names that mean nothing, such as `FIN_AP_02_RW`.
- Leaving the page to find out who the person is or what the access does.
- Two hundred rows that all look the same, so they approve everything.

**Design for them.** Put the decision and what it needs in one place: who, what the access does in plain words, how risky,
since when, last used, whether peers have it, any SoD violation. Say what happens after Reject. Offer bulk decisions, but
keep risky access out of the easy pile. Save progress.

**Screens:** `/iga/reviewer/dashboard`, `/iga/reviewer/review-requests`, `/iga/reviewer/access-certification`,
`/iga/reviewer/sod-resolution-v3`, `/iga/reviewer/sponsored-users`, `/iga/reviewer/work-items`

**What a mistake costs.** Approve too much, and someone keeps access they should not have, with this manager's name on it.
Reject the wrong thing, and a person cannot work tomorrow.

## Application or Entitlement Owner

Answers for who has access to one thing: a payroll system, a patient record system, one powerful entitlement. Often a
business person, not an engineer. A role owner is the same persona, for a role.

- **Goals:** One view of who holds it, how they got it and whether they still use it.
- **Frustrations:** Being asked to approve with no idea who already has it. Changes made in the application by someone else.
- **Design for them:** One list of holders with how each got access and when they last signed in.
- **Screens:** `/iga/reviewer/access-certification`, `/iga/reviewer/review-requests`, `/iga/reviewer/work-items`. The pages
  of what they own (`/iga/directory/applications`, `/iga/directory/entitlements`) are in the Admin view only
- **A mistake costs:** The wrong people in a sensitive system, found by an auditor and not by them.

## Employee

**A normal day.** Does their own job: teaches, sells, nurses, writes code. They come here only because something said
"access denied", or a colleague said "request it there". They do not know the name of what they need. They want to finish
in two minutes, and then they wonder whether anything is happening.

**Goals**
- Find the right access without knowing its technical name.
- Know who has to approve it and roughly how long it takes.
- Keep access they still need when it is about to end.

**Frustrations**
- Words like entitlement, provisioning and SoD.
- Asking for the wrong thing and finding out three days later.
- Silence after submitting.

**Design for them.** Few steps, plain words, search that forgives. Say what each choice gives them. Show status as what is happening and who has it now. When a request is
rejected, show the reason and what to do next. Offer Extend before access ends.

**Screens:** `/iga/enduser/dashboard`, `/iga/enduser/access-requests`, `/iga/enduser/access-requests/new`,
`/iga/enduser/my-assets/applications`, `/iga/enduser/external-onboarding`

**What a mistake costs.** To them, a few days without working. To the company, someone holding far more than they need.
