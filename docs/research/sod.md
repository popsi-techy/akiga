# SoD: Brief

Approved Dec 25, 2026. The full research, with competitors and pictures, is the SoD tab of the
[AK IGA doc](https://docs.google.com/document/d/1YaOZ2_w2j1KRx67ynDN_9FZKab5YuWtZa1hBqdr7F78/edit). Rules are in
[product.md](../product.md).

**Problem.** A reviewer gets a list of people who hold two kinds of access that should not be held together. For each one
they decide which access goes, which stays, and what happens to the risk that is left. *Confirmed: asked for by the team
in July 2026.*

**Persona.** The reviewer: "Is it safe to let this person keep both? If not, which one goes?" They do this rarely, between
other work.

## Requirements

| | Requirement | Prototype |
|---|---|---|
| Must | See what is removed and what is kept before confirming | Done |
| Must | Remove one access and clear every combination it is part of | Done |
| Must | See when a removal fails, and retry it | Done |
| Must | Accept a risk with a reason and an end date | Done, but the reason is filled in for them |
| Must | Know what someone could do with the combination | Missing |
| Must | See when and why the access was given, and when it was last used | Missing |
| Must | The violation comes back when the accepted risk ends | Missing |
| Must | Nobody resolves their own violation | Missing |
| Should | See how many people a rule catches before turning it on | Missing |
| Should | Choose whether a policy warns or blocks a request | Missing. Requests only warn |
| Should | Worst first in the list, with the due date | Missing |

**Not doing.** Accepting many people's risks in one click. Business roles inside a rule. Showing a risk approver's name.

## Decisions

| Because | The design does |
|---|---|
| The reviewer handles this rarely | Three steps: revoke, accept what remains, check and submit |
| One access can break several rules | Lists each access once, with how many combinations it clears |
| The effect must be known before confirming | Shows an impact panel beside every step |
| An auditor asks what the rule said that day | Keeps every version of a live policy (ADR-0011) |

**Proposed, not approved. Ask the owner before building:** leave the reason empty with a hint; start every combination
undecided; add one line on what could go wrong; show given on, given by and last used.

## Flow and States

List of violations, one person's violations, revoke, accept, preview and submit. Screens: `/iga/reviewer/sod-resolution-v3`,
`/iga/sod-policies`, `/iga/sod-policy-violations`.

| Case | What should happen |
|---|---|
| No violations | Says so, and when the last check ran |
| The reviewer is the person in violation | Goes to someone else |
| The person leaves, or the access is removed in the application | Closes by itself, with the reason |
| A removal fails | Shows the reason and a retry |
| The accepted risk ends | Returns to Active, with the old decision visible |

**Riskiest assumption.** That the reviewer knows which access the person really needs. Test it with three managers.
