# Effective Access in access reviews — developer handoff

> **Superseded in part by [PDR-0010](../product/12-decisions/0010-user-access-review.md).** The reviewer drawer is now a page per user identity (`UserAccessReview.tsx`, one table since [PDR-0015](../product/12-decisions/0015-user-access-review-table.md)), and access only roles grant has no decision form instead of disabled options. The Effective Access card, the Reject notice, the Valid Until picker and Campaign Outcome still apply.

What a reviewer sees when one entitlement reaches an account more than one way: the **Effective Access** card, the **info cards** that explain what Reject can and cannot do, the **Valid Until** picker for Conditional Approve, and, after the campaign, the **Access Retained** chip, note and drawer on Campaign Outcome.

The end-user side of tenure (Extend Access / Resubmit Request) has its own spec: [extend-access-drawer.md](../product/07-experience/extend-access-drawer.md). It shares the tenure language used here (Permanent, a date and time, 11:59 PM by default) but not the components.

| | |
|---|---|
| Reviewer screen | `/iga/reviewer/access-certification/cert-um-q2` → Review Access (Liam Turner) → Review Entitlements (AWS `lturner`) |
| Campaign Outcome | A completed campaign → Outcome tab (`cert-um-nov` pins the demo cases) |
| Review parts | `apps/design-system/src/components/product/certifications/ReviewParts.tsx` |
| Reviewer drawer | `apps/design-system/src/components/product/certifications/UserManagerReview.tsx` (`EntitlementPane`, about line 717) |
| Outcome | `apps/design-system/src/components/product/certifications/CampaignOutcome.tsx` |
| Data | `apps/design-system/src/data/access-grants.ts` (`grantPathsOf`) |
| Date and time picker | `apps/design-system/src/design-system/components/DatePicker/DatePicker.tsx` (`time`, `allowPermanent`, `label`) |
| Tokens | `apps/design-system/src/design-system/tokens/tokens.ts` and `palette.ts` (light) |

---

## 1. The model

An entitlement can reach an account three ways. Each way is an **assignment method** (a `GrantPath`):

| Kind | `kind` | Label | Name shown |
|---|---|---|---|
| Assigned to the account | `direct` | Direct | **Direct Assignment** |
| Through a technical role the user identity holds | `technical-role` | Technical Role | The role's name |
| Through a business role (directly, or through one of its technical roles) | `business-role` | Business Role | The role's name |

```ts
interface GrantPath {
  kind: 'direct' | 'technical-role' | 'business-role';
  sourceId: string;      // role id; '' for direct
  sourceName: string;    // role name, or the account name for direct
  validUntil?: string;   // ISO; absent = no end date
  ended: boolean;        // validUntil is in the past
}
grantPathsOf(identityId, accountId, entitlementId, now?) => GrantPath[]
```

### Rules every surface follows

1. **Effective access lasts as long as its longest live method.** Any live method with no end date makes it **Permanent**. Otherwise it is the latest `validUntil` among live methods. No live method means **Ended**.
2. **A reviewer can only remove the direct assignment.** Rejecting removes access only when no other live method still grants it.
3. **Access with no direct assignment cannot be rejected or conditionally approved here.** Only a role grants it, so both decisions are shown disabled, with a reason.
4. **The reviewed method** is the direct assignment when there is one, else the first live role (`reviewedPath`).
5. **Method order everywhere** (`sortPaths`): Permanent first, then live methods by end date, latest first, then ended methods. The method keeping the access longest leads.

### Demo cases (Liam Turner, AWS `lturner`)

| Entitlement | Methods | Shows |
|---|---|---|
| PowerUserAccess | Direct until Dec 31, 2026 · DevOps Access (Technical Role) until Jun 30, 2027 · Cloud Engineer (Business Role) until Mar 31, 2027 | Effective Access: Until Jun 30, 2027. Reject → **Access Will Continue Through DevOps Access** |
| AdministratorAccess | Direct, no end date · DevOps Access and Cloud Engineer, both ended Nov 27 | Effective Access: Permanent. Reject → **The other assignment methods have ended, so rejecting removes this access.** |
| ReadOnlyAccess | Cloud Engineer only (no direct) | Reject and Conditional Approve disabled + **Reject and Conditional Approve Are Unavailable** |

Seeded in `VALIDITY` and `ROLE_ONLY` in `access-grants.ts`.

---

## 2. Reviewer drawer — where things sit

Right pane of the entitlement review, top to bottom:

| # | Block | Component | When |
|---|---|---|---|
| 1 | Entitlement header (name, risk chip, status) | existing | Always |
| 2 | **Effective Access card** | `GrantNotice` | Whenever the entitlement has at least one method |
| 3 | Decision panel (grey, `framed`) | `DecisionForm` | Always |
| 3a | Decision radios: Approve · Conditional Approve · Reject · Reassign | `Radio` | Always |
| 3b | **Notice slot** (the `notice` prop) | `RoleOnlyNotice` or `RejectEffect` | See §4 |
| 3c | **Valid Until** + its warning | `DatePicker` with `time` | Conditional Approve chosen |
| 3d | Justification (required, 5000 max) | `TextArea` | Always |

```tsx
<GrantNotice paths={activePaths} />
<DecisionForm
  disabledOptions={roleOnly ? ROLE_ONLY_DISABLED : undefined}   // ['reject', 'conditional']
  notice={roleOnly ? <RoleOnlyNotice paths={activePaths} />
        : draft.decision === 'reject' ? <RejectEffect paths={activePaths} /> : null}
  ...
/>
```

---

## 3. Effective Access card (`GrantNotice`)

States the access as it is. What a decision would change is said under the decision (§4), never here.

### Anatomy

```
┌───────────────────────────────────────────────────────────────────────────┐
│ [icon tile]  Effective Access: Until Jun 30, 2027   Assignment Methods (3) ⌄│
│              Based on DevOps Access (Technical Role), the last method to end│
├───────────────────────────────────────────────────────────────────────────┤  ← only when expanded
│  grey well: method rows (max 2) … then "Assignment Methods (3)" CardLink   │
└───────────────────────────────────────────────────────────────────────────┘
```

| Part | Spec |
|---|---|
| Container | `<aside role="note" aria-label="Effective Access">`, `rounded-lg` (8px), 1px `border.default`, `surface` background. Not a Card: no header bar, no shadow |
| Row | `flex items-start gap-3 p-3` (12px) |
| Icon tile | 36×36, `rounded-md`. Live: `status.success.subtle` fill, `status.success.fg` ink, `CalendarMonthOutlined` 20px. Ended: `status.warning.subtle` / `status.warning.fg`, `EventBusyOutlined` |
| Title | `text-body-sm-strong`, `text.primary` |
| Detail | `text-caption`, `text.secondary`, 2px above |
| Toggle | DS `TextAction`, link blue, chevron at the end (`ExpandMore`, rotates 180° open). `aria-expanded`, `aria-controls` → body |
| Body | `border-t`, `bg-subtle`, `p-3`, `rounded-b-lg`. `AssignmentMethodList` of the first **2** methods |
| Show all | When there are more than 2: centered DS `CardLink` "Assignment Methods (n)" → Modal |
| Modal | `Modal` width 560, icon `CalendarMonthOutlined`, title `Assignment Methods (n)`, subtitle = the card title, footer **Close** (secondary). Body = full sorted list |

### Copy

| Case | Title | Detail |
|---|---|---|
| One live method with an end date | Effective Access: Until {date} | Based on {method} |
| Several, longest has an end date | Effective Access: Until {date} | Based on {method} ({Kind}), the last method to end |
| Several, one has no end date | Effective Access: Permanent | Based on {method} ({Kind}), which has no end date |
| Direct is the longest | (as above) | Based on Direct Assignment, *no kind in brackets* |
| All ended | Effective Access: Ended | Every assignment method for this access has ended. |

Dates use `formatDate` (for example "Jun 30, 2027").

### Method row (`AssignmentMethodList`)

Shared by the card, its modal, and the Campaign Outcome drawer.

| Part | Spec |
|---|---|
| Row | `rounded-md`, 1px `border.subtle`, `surface`, `px-3 py-2.5`, 8px between rows |
| Left | Kind icon (`infoIcon.account` / `technicalRole` / `businessRole`, `text-icon`) · name `text-body-sm` (`text.secondary` when ended) · for roles a neutral `StatusChip` without dot: **Technical Role** / **Business Role** |
| Right | `text-caption`, `text.secondary`: **Access Until {date}** · **Permanent Access** · **Ended {date}** |

---

## 4. Info cards in the decision panel

All three are DS `InfoBanner`, `layout="stacked"`, placed in `DecisionForm`'s `notice` slot (between the radios and Valid Until). Only one shows at a time.

### 4a. Role-only access — `RoleOnlyNotice`

When: no direct method and at least one live role (`grantedOnlyByRole`). Reject and Conditional Approve render **disabled** (still visible, so the reviewer sees the option exists).

| Field | Value |
|---|---|
| Tone | `info` |
| Title | Reject and Conditional Approve Are Unavailable |
| Description | This access comes from a role or another assignment, not a direct one, so it cannot be removed from this review. To remove it, change what grants it or ask your administrator. |

Generic on purpose: the same text for one role or several, of any kind.

### 4b. Reject, another method keeps the access — `RejectEffect`

When: Reject is chosen, there is a live direct method, and at least one other method is live.

| Field | Value |
|---|---|
| Tone | `warning` |
| Title | Access Will Continue Through {longest other method} |
| Description | {method} ({Kind}) still grants this entitlement, so rejecting removes only the direct assignment and nothing is deprovisioned. |
| Details line | **Effective Access:** Until {date} — or — **Effective Access:** Permanent |

"Longest" = the live non-direct method with no end date, else the latest `validUntil`.

### 4c. Reject, every other method has ended — `RejectEffect`

When: Reject is chosen, there is a live direct method, and every other method has ended.

| Field | Value |
|---|---|
| Tone | `warning` |
| Title | none |
| Description | The other assignment method has ended, so rejecting removes this access. *(plural: "The other assignment methods have ended, …")* |

No other methods at all → nothing shows (plain Reject).

---

## 5. Conditional Approve — Valid Until

One field that opens a dropdown. Not separate date and time fields in the form.

### Field

`DatePicker` with `label="Valid Until"`, `required`, `time`, `allowPermanent`, `timeNote`, `marker` (campaign end), `min` = tomorrow.

| State | Field text |
|---|---|
| Empty | Select Date and Time (placeholder, `text.disabled`) |
| Date set | Dec 24, 2026, 11:59 PM |
| Permanent | Permanent |

### Dropdown (300px wide popover)

| # | Part | Spec |
|---|---|---|
| 1 | Permanent row | `bg-subtle`, `rounded-md`, `px-3 py-2.5`. "Permanent" (`body-sm-strong`) + DS `InfoTip` ("Access has no expiry date") + `Switch` on the right. On hides 2–4 |
| 2 | Set Date | DS `DatePicker` with `label`. Its calendar marks the campaign end with a dot and the footer "Campaign ends {date}"; earlier days are muted but selectable |
| 3 | Set Time | DS `TimePicker` with `label`, minute step 1, default **11:59 PM** |
| 4 | Timezone note | `text-caption`, `text.secondary`: globe icon (`PublicOutlined`, 14px, `icon.subtle`) + **{long zone name} (UTC±h)**, e.g. "India Standard Time (UTC+5:30)". When the device zone differs, a second line: "{date, time} on your device (UTC±h)" |
| 5 | Footer | `border-t`, `p-3`, right-aligned: **Cancel** (secondary, sm) · **Save** (primary, sm). Save disabled until a date is picked or Permanent is on |

The pick is a draft until Save. `onChange(day, time, permanent)` fires once on Save. Cancel leaves the field unchanged.

### Warning under the field

`InfoBanner` `warning`, stacked, only with a date (not with Permanent).

| Subject | Title | Description |
|---|---|---|
| Access | This Access Will Be Removed on the Selected Date | The account keeps this access until {date, time (UTC±h)}. After that, the access is removed from the account. |
| Account | This Account Will Be Removed on the Selected Date | The account keeps its access until {…}. After that, all access assigned to the account is removed and the account is deprovisioned from the application. |
| + before campaign end | details line | **This is before the campaign ends on {date}.** Decisions take effect only once you lock the certification, so lock it by {date} for this date to apply. |

> **Not wired yet:** only the date (`validUntil`, `YYYY-MM-DD`) reaches `onDecide`. `validUntilTime` and `validUntilPermanent` live on the draft only.

---

## 6. Campaign Outcome — Access Retained

A rejected entitlement that another method still granted when the outcome ran: only the direct assignment was removed, the access stayed.

### 6a. Decision chip + ⓘ

| Part | Spec |
|---|---|
| Chip | `StatusChip`, `warning`, no dot: **Rejected · Access Retained**. Not "Partially Rejected" — the decision was a full rejection; only its effect was partial |
| Effect column | Direct assignment removed |
| ⓘ | 4px after the chip. `InfoOutlined` 14px, **link blue** (`text.link`), round hover wash, focus ring. It opens something, so it is a control, not the grey hover `InfoTip` (ADR-0048). `aria-label="View why {access} is retained"` |

### 6b. Note above the table

`InfoBanner` `warning`, shown when at least one row is retained.

| Field | Value |
|---|---|
| Title | Access Retained ({n}) |
| Description | One rejected entitlement is still held: the rejection removed only the direct assignment, and other assignment methods still grant the access. To remove it, take action on those methods. *(n > 1: "{n} rejected entitlements are still held: …")* |
| Action | **View** (secondary, sm). Sets the Decision filter to *Rejected · Access Retained*. Disabled while that filter is already the only one applied |

### 6c. Access Retained drawer (`RetainedDrawer`)

| Part | Spec |
|---|---|
| Drawer | width **640**, icon `InfoOutlined`, title **Access Retained** |
| Subtitle | {Person} keeps {access} in {application}: the rejection removed only the direct assignment, and other methods still grant it. |
| Section 1 | **Assignment Removed** (`body-sm-strong`, 8px below) → one `AssignmentMethodList` row: Direct Assignment, *Ended {resolved date}* |
| Section 2 | **Still Granting Access ({n})** → the live role methods, sorted as in §1 |
| Footer | **Close** (secondary) |
| Read-only | No actions in the drawer |

Sections are direct children of the Drawer body (the drawer owns the 16px gap).

### When a row is retained (`retainedBy`)

All must hold, evaluated at the campaign's due date: access type is Entitlement · the campaign's rejection outcome is **remove** · there was a live direct method · at least one non-direct method was live.

---

## 7. Tokens this feature uses

| Use | Token |
|---|---|
| Card and row surface | `surface` (`bg-surface`) |
| Expanded well, Permanent row | `subtle` (`bg-subtle`) |
| Card border | `border.default` |
| Method row border, dropdown dividers | `border.subtle` |
| Live icon tile | `status.success.subtle` / `status.success.fg` |
| Ended icon tile | `status.warning.subtle` / `status.warning.fg` |
| Toggle, ⓘ control | `text.link` |
| Titles | `text-body-sm-strong` / `text.primary` |
| Secondary lines, right-hand dates | `text-caption` / `text.secondary` |
| Radii | card `rounded-lg` (8px) · rows, tiles, Permanent row `rounded-md` |
| Padding | card `p-3` · rows `px-3 py-2.5` · dropdown body `p-3`, 12px between blocks |

No hex values; no new tokens.

---

## 8. Components

| Thing | Where | DS or product |
|---|---|---|
| `InfoBanner`, `TextAction`, `CardLink`, `Modal`, `Drawer`, `StatusChip`, `InfoTip`, `Switch`, `Button` | `@ds/components` | DS |
| `DatePicker` (`time`, `allowPermanent`, `permanent`, `timeNote`, `label`, `required`), `TimePicker` (`label`) | `@ds/components` | DS (changeset `date-picker-time.md`) |
| `GrantNotice`, `AssignmentMethodList`, `sortPaths`, `reviewedPath` | `ReviewParts.tsx` | Product |
| `RoleOnlyNotice`, `RejectEffect`, `grantedOnlyByRole`, `ROLE_ONLY_DISABLED` | `ReviewParts.tsx` | Product |
| `DecisionForm` (`notice`, `disabledOptions`, `campaignEnd`, `subject`) | `ReviewParts.tsx` | Product |
| `RetainedDrawer`, `retainedBy` | `CampaignOutcome.tsx` | Product |
| `grantPathsOf`, `GrantPath` | `data/access-grants.ts` | Data |

---

## 9. Implementation rules

**Do**

- Compute effective access only from live methods, with the rules in §1. Use `sortPaths` wherever methods are listed.
- Keep the card factual ("as it is") and put consequences in the decision notices.
- Show disabled decisions rather than hiding them, with `RoleOnlyNotice` as the reason.
- Keep copy generic about method count and kind where the spec says so (§4a, §6c).
- Use the link-blue ⓘ only for something that opens; a hover-only explanation is the grey `InfoTip`.
- Title Case for titles, labels and buttons; no contractions (`check:copy`).

**Do not**

- Put Reject or Conditional Approve consequences in the Effective Access card.
- Call the outcome "Partially Rejected".
- Split Valid Until into separate date and time fields in the form.
- Show the organization and device times in the form; they live in the dropdown note.
- Hand-roll banners, links or panels (`check:layout`).

---

## 10. Open items

| Item | State |
|---|---|
| Valid Until time and Permanent are not sent with the decision | Draft only; `onDecide` gets the date |
| Real grant data | Seeded for one user identity; replace `VALIDITY`/`ROLE_ONLY` with the API |
| Campaign Outcome remediation | Derived for the prototype (about 1 in 10 fails); pinned failures in `FAILS` |
