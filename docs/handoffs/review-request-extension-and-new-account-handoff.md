# Design Handoff — Review Request: Extension, New Account and Grant Duration

**Screen:** Reviewer › Review Requests › request detail
**Source:** `apps/design-system/src/app/iga/reviewer/review-requests/[id]/page.tsx`
**Prototype route:** `/iga/reviewer/review-requests/{id}` (Reviewer persona)
**Sample requests:** `ar-021` (extension), `ar-018` (creates a new account)
**Last updated:** 2026-12-21

---

## 1. Purpose

A reviewer deciding on an access request needs two facts that the request alone does not show, plus one control:

| # | Piece | Shows when | What it tells or lets the reviewer do |
|---|---|---|---|
| A | **Already Has This Access** (info box) | The request extends access the person already holds | How long they have had it, when it ends today, and how far the request pushes that out |
| B | **Approving Creates a New Account** (info box) | The person has no account on the application yet | That approving creates an account, and that it comes with the application's Baseline Access too |
| C | **Grant Access For** (dropdown) | Every pending request with an end date that can be shortened | Approve for less time than asked: 30 days, 90 days or a custom date, never longer |

All three use existing Design System components (`InfoBanner`, `PeriodPicker`, `Drawer`, `DataTable`). The only Design System change was adding props to two of them (§8).

---

## 2. Page layout and where each piece sits

```
┌───────────────────────────────────────────────────────────────┬──────────────────────────┐
│ AR-021  [Pending] [Extension]                                 │ RECOMMENDATION           │
│ Requested by … · Submitted … · Due …                          │ …                        │
├───────────────────────────────────────────────────────────────┤                          │
│ Requested For                                                 │ GRANT ACCESS FOR ⓘ       │  ← C
│ …                                                             │ [ As Requested       ▾ ] │
├───────────────────────────────────────────────────────────────┤                          │
│ Entitlement to Extend                                         │ Provide Justification*   │
│ [app] Salesforce                                              │ [                      ] │
│ [🛡] API Enabled                                              │                          │
│ [Entitlement Risk: …]   [Extend To: 🕒 Until Apr 5, 2027]     │                          │
│ ┌ ⓘ Hana Already Has This Access ───────────────────────────┐ │                          │  ← A
│ │ Hana has had API Enabled in Salesforce since Jul 6, 2026, │ │                          │
│ │ about 5 months, and it is set to end on Jan 5, 2027. …    │ │                          │
│ └───────────────────────────────────────────────────────────┘ │                          │
│ Business Justification …                                      │                          │
│ Attachments …                                                 │                          │
│ ┌ ⓘ Approving Creates a New Account ─────────────────────────┐│                          │  ← B (ar-018)
│ │ … [View Baseline Access]                                   ││ [✓ Approve] [✕ Reject]   │  pinned to the foot
│ └────────────────────────────────────────────────────────────┘│                          │
└───────────────────────────────────────────────────────────────┴──────────────────────────┘
```

**Order inside "Requested Entitlement" / "Entitlement to Extend":**
item row → risk and duration chips → **A** → Business Justification → Attachments → **B**.

- **A** sits right under the duration so the reviewer reads "Extend To" and "since / ends on" together.
- **B** sits last because it is about what approving does, which is the last thing read before deciding.
- A and B can both show on one request (an extension never creates an account in practice, but nothing prevents it).

**Right panel (decision aside):** Recommendation → **C** → Provide Justification → Approve / Reject.
The panel scrolls (`ds-scroll overflow-y-auto`). The buttons sit at its foot (`mt-auto`), so the dropdown and justification scroll above them.

---

## 3. A — "Already Has This Access" (extension)

### When it shows
`request.currentAccess` is set: `{ grantedAt, endsAt }`, the access the person holds now.

### Related changes on the same page (extension only)
| Where | Normal request | Extension |
|---|---|---|
| Header chips | Status chip | Status chip + **`Extension`** chip (`StatusChip intent="caution" dot={false}`) |
| Section title | Requested Entitlement / Application / Technical Role | **Entitlement to Extend** (entitlement), **Access to Extend** (others) |
| Duration chip label | `Access Duration:` | **`Extend To:`** |
| Duration chip value | `Permanent` / `Temporary (Until Apr 5, 2027)` | **`Until Apr 5, 2027`** (no "+90 days") |
| Line under the item name | The extension note, if any | Hidden: the info box says it instead |

### Component
`InfoBanner` with `tone="info"` and `layout="stacked"`. It has no action button.

### Copy
**Title:** `{First name} Already Has This Access`

**Description.** Bold parts are the dates and use `<strong className="font-emphasis">`:

> {First} has had {Item}{ in {App}} since **{grantedAt}**, about {held span}, and it is set to end on **{endsAt}**. This request asks to keep it {n} more days, until **{requested end}**.

Example (ar-021):
> Hana has had API Enabled in Salesforce since **Jul 6, 2026**, about 5 months, and it is set to end on **Jan 5, 2027**. This request asks to keep it 90 more days, until **Apr 5, 2027**.

| Token | Rule |
|---|---|
| `{First}` | First word of the requested-for name |
| ` in {App}` | Left out when the request has no application (a role) |
| `{held span}` | Days from `grantedAt` to today, in the largest unit only, lower case: "12 days", "5 months", "2 years" |
| `{n} more days` | Days from `endsAt` to the requested end |
| Fallback sentence | If the requested end is missing: "This request asks to keep it longer." |
| Dates | `MMM D, YYYY` (`formatRequestDate`) |

### Design decisions
- **Info tone, not caution.** An extension is routine, not a risk. The caution color is used only on the small header chip, so it can be scanned for in the list.
- **One sentence, not a fact grid.** Earlier versions (a fact grid, then a blue timeline box) read as too heavy. The sentence carries the three dates that matter, in bold.
- **Removed on purpose:** Last Used, Granted Through, Times Extended. They were noise for this decision.

---

## 4. B — "Approving Creates a New Account"

### When it shows
`request.createsAccount === true`: the person has no account on the request's application.

### Component
`InfoBanner` with `tone="info"` and `layout="stacked"`. It has an action link when the application has extra Baseline Access.

### Copy
**Title:** `Approving Creates a New Account`

**Description:** one of two versions.

| Case | Copy |
|---|---|
| The application's default Baseline gives more than the requested item | `{Name} has no {App} account yet. The new account also gets {App}'s Baseline Access, {n} entitlements in all, on top of {Item}.` |
| No extra Baseline (or no Baseline) | `{Name} has no {App} account yet. Approving creates one with only {Item}.` |

Example (ar-018; the count comes from Jira's default Baseline):
> Jessica Liu has no Jira account yet. The new account also gets Jira's Baseline Access, {n} entitlements in all, on top of Site Admin.

- `{n}` counts only the extra entitlements. If the requested entitlement is also in the Baseline, it is left out of the count.
- **Action:** `View Baseline Access` (InfoBanner `actionLabel`), shown only in the first case.

### Baseline Access drawer (opens from the action)
| Part | Value |
|---|---|
| Component | `Drawer`, width **560px** |
| Icon | `ShieldOutlined` |
| Title | `Baseline Access` |
| Subtitle | `What every new {App} account gets, on top of {Item}.` |
| Search | `Input size="sm"`, placeholder `Search entitlements e.g. Contributor` |
| Table | `DataTable`, one sortable column **Entitlement**, rendered with `EntitlementNameWithInfo` (name, with description and risk score on hover) |
| Empty: search | `No Matching Entitlements` / `Try a different name.` |
| Empty: none | `No Baseline Access` / `{App} gives new accounts nothing beyond what is requested.` |
| Footer | None (read-only) |

### Design decisions
- **The reviewer approves everything that comes with it.** A new account brings the Baseline with it, so the box makes that visible instead of letting a single-entitlement request quietly grant more.
- **Listed in a drawer, not inline.** It keeps the detail page short. The count in the sentence is enough to decide whether to open it.

---

## 5. C — "Grant Access For" dropdown

### When it shows
Every pending request, **unless** nothing shorter fits, meaning the requested end is on or before the earliest allowed day. Then the control is hidden.

### Component
The Design System `PeriodPicker`, the same dropdown as a report's scope (SAMA compliance report), in single-day mode:

```tsx
<PeriodPicker
  variant="dropdown"
  pick="day"
  scopeLabel=""
  label="Grant Access For"
  fullWidth
  presets={[{ value: 'requested', label: 'As Requested', from: '', to: '' }, ...presets]}
  value={value}
  onChange={onChange}
  min={earliest}
  max={requestedUntil}
/>
```

### Heading
`GRANT ACCESS FOR` (caption-strong, uppercase, `text-text-secondary`), with an `InfoTip`:
> Shorten the access when the full duration is not needed. It can end sooner than requested, never later.

There is no helper text under the control. The explanation lives only in the InfoTip.

### Options
```
┌─────────────────────────────────────────┐
│ ● As Requested                          │   default; no date shown
│ ○ 30 Days                (Jan 20, 2027) │   only if it ends before the requested end
│ ○ 90 Days                (Mar 21, 2027) │   only if it ends before the requested end
│   Custom Date                         › │   opens a calendar in the same dropdown
└─────────────────────────────────────────┘
```

| Option | Rule |
|---|---|
| **As Requested** | Always first and the default. Shows no date and no "+n days". |
| **30 Days / 90 Days** | From today. Shown only when the day is on or after `earliest` and before the requested end (any day for a permanent request). |
| **Custom Date** | Opens a single-day calendar inside the dropdown, with a back arrow to the presets. There are no From / To boxes. The footer shows the picked date or "Pick a day". |

### Date bounds
| Bound | New access | Extension |
|---|---|---|
| `min` (earliest) | Tomorrow | The day after the current access ends (or tomorrow, if that is later) |
| `max` | The requested end date | The requested end date |
| Permanent request | No `max`: any future day can be picked | — |

In the calendar, days outside the bounds are disabled, the previous-month arrow is blocked at `min`, and the calendar opens on `min` when nothing is picked.

### Closed button label
| Value | Button shows |
|---|---|
| As Requested | `As Requested` |
| Preset | `30 Days (Jan 20, 2027)` |
| Custom | `Custom Date (Jan 20, 2027)` |

### Outcome
| Action | Result |
|---|---|
| Approve, As Requested | Access ends as requested. Toast: `Request approved` |
| Approve, shortened | Access becomes temporary, ending that day at 23:59:59. Toast: `Request approved until Jan 20, 2027` |
| Reject | The selection is ignored. Toast: `Request rejected` |

Justification is still required (at least 10 characters) for both actions.

### Design decisions
- **The reviewer can only shorten access.** Granting more than was asked belongs to a new request, so `max` is the requested end.
- **Above the justification.** The reviewer picks how long, then explains why, then decides.
- **Reuses the report scope dropdown** rather than adding a new control. The dropdown gained a single-day mode for this (§8).

---

## 6. States summary

| Request | A | B | C |
|---|---|---|---|
| New access, has an account, temporary | — | — | Shown, `max` = requested end |
| New access, has an account, permanent | — | — | Shown, no `max` |
| New access, **no account** | — | **Shown** | Shown |
| **Extension** | **Shown** | — | Shown, `min` = day after the current end |
| Requested end ≤ earliest allowed day | (as above) | (as above) | **Hidden** |
| Already decided (not pending) | Still shown | Still shown | Hidden with the decision panel |

---

## 7. Components and tokens

| Need | Design System piece |
|---|---|
| Info boxes A and B | `InfoBanner` — `tone="info"`, `layout="stacked"`, `actionLabel` / `onAction` (B only) |
| Bold dates in A | `<strong className="font-emphasis">` inside the `description` |
| Extension header chip | `StatusChip intent="caution" dot={false} label="Extension"` |
| Duration chip | Page `MetaInset`: `bg-subtle`, `border-border-faint`, `rounded-md`, `px-2.5 py-2` |
| Baseline drawer | `Drawer` (560), `Input`, `DataTable`, `EntitlementNameWithInfo` |
| Grant duration | `PeriodPicker` (`variant="dropdown"`, `pick="day"`) + `InfoTip` |
| Spacing | 16px rhythm between blocks in the section (`gap-4`); 16px in the aside (`gap-4`) |

No hardcoded colors. All tones come from the `InfoBanner` and `StatusChip` intents.

---

## 8. Design System changes this needed

Recorded in `.changeset/period-picker-day.md` (minor).

| Component | Change |
|---|---|
| `PeriodPicker` | `pick?: 'range' \| 'day'`: single-day pick, with Custom Date as a one-day calendar in the same dropdown |
| | `min?`: earliest day; earlier days are disabled, and the calendar opens on it |
| | `fullWidth?`: stretches the button to its container (default min width is 340px) |
| | An empty `scopeLabel` drops the "Scope:" prefix |
| | A preset with empty `from` / `to` shows no dates (used by "As Requested") |
| `InfoBanner` | `description` accepts a `ReactNode`, so key values can be bold. `aria-label` uses it only when it is a string. |

---

## 9. Accessibility

- Both info boxes are plain text with a visible title. Bold dates are `<strong>`, so screen readers can stress them.
- **View Baseline Access** is a real button that opens a labelled dialog (`Drawer` with a title).
- The `PeriodPicker` button's accessible name reads the whole value, e.g. "30 Days, Jan 20, 2027. Change". The menu is a `radiogroup` named "Grant Access For Presets", and calendar days outside the bounds are disabled, not hidden.
- The `InfoTip` next to the heading has the label "About Grant Access For" and opens on focus as well as hover.

---

## 10. Data

| Field | On | Purpose |
|---|---|---|
| `currentAccess?: { grantedAt: string; endsAt: string }` | `AccessRequest` | Drives A and the extension variants |
| `createsAccount?: boolean` | `AccessRequest` | Drives B |
| Default Baseline (`listBaselines(appId).find(b => b.isDefault)`) | Application | B's count and drawer |
| `decideReviewRequest(id, action, justification, decidedBy?, grantedUntil?)` | Data layer | C: `grantedUntil` sets the access to temporary, ending that day |

---

## 11. Open items

1. **Extension in the Review Requests list.** The list has no Extension marker yet; the owner declined this for now.
2. **Shortening an extension below its current end.** It is blocked by `min` today. Confirm that reviewers should never be able to end access sooner than it already ends; doing that is a revoke, not a review decision.
3. **New account without a Baseline.** The box still shows, to say an account is being created. Confirm that this is wanted for applications where account creation is not something reviewers need to see.
