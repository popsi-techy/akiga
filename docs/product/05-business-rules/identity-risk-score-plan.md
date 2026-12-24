# Identity risk score plan

How the risk score works today, how it can grow, and how a machine learning model could join later without
redesigning the screens. Decisions: [PDR-0018](../12-decisions/0018-risk-score-starts-from-the-worst-problem.md).
Evidence: [research](../../research/competitor-identity-risk-scores.md). Written 2026-12-24.

## In short

1. **Today:** clear rules give the score. The most severe problems set where it starts, and everything else adds to it.
2. **Next:** more things to measure, points tested on real data, and settings for customers.
3. **Later:** a model may move the score a little. It never replaces the rules for severe problems.
4. **Always:** the screen shows the score, its level, and what each thing added. That does not change in any phase.

## What never changes

| Promise | Why |
|---|---|
| 0 to 100, with the same four levels | Filters, reports and policies depend on them |
| Every score is a start plus what each thing added, and the lines add up exactly | People trust what they can check |
| A severe problem gives at least High (50) | One serious problem is never averaged away |
| Nothing found means 0. Not measured is shown as not measured | Missing data must not look safe |
| Fixing the cause lowers the score straight away | The score has to reward the right action |
| The score ranks people. Fixed rules decide what must be handled | An open SoD violation needs action at any score |

## How it works today

1. **Start.** 0, 25 for a serious problem, or 50 for a severe one. Each further severe problem starts it 10 higher, up to 70.
2. **Add.** Seven checks give up to 100 points, scaled to fit between the start and 100.

| Person has only | Start | Added | Score |
|---|---|---|---|
| Two overdue reviews and no manager | 0 | 15 | 15 Low |
| One Critical entitlement | 25 | 8 | 33 Medium |
| One Critical SoD violation | 50 | 12 | 62 High |
| Two Critical SoD violations | 60 | 11 | 71 High |
| Three Critical SoD violations | 70 | 9 | 79 Critical |
| One Critical SoD violation, one unused administrator account and 10 Critical entitlements | 60 | 22 | 82 Critical |

## How it grows

### Phase 1: rules (built in the prototype)

Seven checks, worked examples, Reduce Score, and automatic updates.

### Phase 2: test on real data

- Run it on a real customer's data without showing the score.
- Ask a security lead to rank about 20 people by hand and compare the order.
- Aim for about 1 in 10 people or fewer at High or Critical. This target is our judgment.
- Save a score for each person every day, with the rule version that made it. **Start this early:** trends and any later
  model both need the history, and it cannot be created afterwards.

**Move on when** the order matches the security lead's for most people and the points have stopped changing.

### Phase 3: more checks and customer settings

| Category | Add when the data exists |
|---|---|
| Access & Entitlement Posture | Permanent access that should be temporary, controls that reduce a violation |
| Activity & Drift | Emergency access use, removals that keep failing |
| Governance & Review Hygiene | Reviews extended again and again |
| Identity & Lifecycle Context | External people past their end date, missing sponsors, leavers who still have accounts |

- A new check takes its points from the 100, so category limits move. Lifecycle is only 5 today because it has one check.
- Customers can change the points for each check and mark an SoD policy as **Always make the person Critical**. The settings
  page previews who would change level before saving.
- Every change is recorded: who, when, and the old and new values.

### Phase 4: a model beside the rules

- **It needs outcomes to learn from:** access removed in reviews, violations that were confirmed, incidents. Without them a
  model only copies our own rules.
- **Run it silently first.** Compare its order with the rules and with what reviewers decided.
- **Then let it adjust the added part only,** by at most 10 points either way. The start stays with the rules, so a severe
  problem can never score low.
- **It shows as one more line,** such as "Unusual compared with similar people +6", with its reason. No reason, no points.
- **It can be switched off,** and the score falls back to the rules.

**Do not build it if** it does not order people better than the rules on data it has not seen.

## What engineering should build once

Every version, rules or model, returns the same shape. The screens read only this.

| Field | Example |
|---|---|
| Score and level | 75, Critical |
| Start and its reasons | 50, "1 Critical SoD violation" |
| What each check added, with its items | High-Risk Access +10, 7 items |
| Checks that could not be measured | Sign-in activity |
| What lowers it, with the new score | Resolve the Data Handling Policy violation, 45 |
| Version and time | rules-1, Dec 24, 2026 |

The prototype already returns all of these except the checks that could not be measured and the version. The code is
`apps/design-system/src/data/identity-risk.ts`.

## Risks

| Risk | What we do |
|---|---|
| Points are our judgment, tested on sample data only | Phase 2 before customers rely on them |
| Scores jump when the rules change | Save the version, show a note, preview the change first |
| Too many people are High | Fix the rule or the data. Never hide people |
| A model is unfair to a team or a type of worker | Leave personal details out and compare results by group before turning it on |
| Someone treats the score as proof of wrongdoing | The wording says what was found, never what the person did |

## Still to decide

1. Should a disabled person with live accounts always raise an alert? Recommended: yes, as a fixed rule outside the score.
2. Does the score update after each change or on a schedule? Recommended: after each change, with a nightly full run.
3. Should external people use the same score? Recommended: yes, once end dates and sponsors are counted.
