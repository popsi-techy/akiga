# Request Governance Approval Flow Canvas: Dev Handoff

- **Font:** DM Sans
- **Units:** px. Type is written as size / line-height / weight.
- **Scope:** the approval timeline on the request detail page (`/iga/request-governance/[id]`), under the item header band. Covers the canvas, timeline nodes, step cards, the folded earlier levels, the live level card and the approver cards. The item rail is in `request-governance-item-rail-handoff.md`.
- **Source:**
  - Canvas: `apps/design-system/src/components/product/request-governance/flow/ApprovalFlowCanvas.tsx`
  - Approver card: `apps/design-system/src/components/product/request-governance/flow/ApproverCard.tsx`
  - State words and colours: `apps/design-system/src/components/product/request-governance/flow/flowVocabulary.tsx`
  - Node: DS `TimelineItem` (`apps/design-system/src/design-system/components/Timeline/TimelineItem.tsx`)
- **Supersedes:** "Approval timeline (canvas)" in `request-governance-handoff.md`.

## Canvas

| Part | Spec |
|---|---|
| Ground | bg `#F9FAFB`. White cards on a grey ground read as a diagram, not a list. |
| Padding | 24 32 |
| Scroll | Scrolls on its own, vertically. Minimum width 420; narrower than that, the board scrolls sideways instead of squeezing the cards. |
| List | Ordered list (`<ol>`), one item per step, no gap between items (each card carries 16 below) |

## Timeline Row

| Part | Spec |
|---|---|
| Row | Two columns: node column 36 wide, then the card. Gap 14. |
| Card slot | Fills the rest (673 at this width), padding-bottom 16 |
| Connector | 1 wide, dashed: 6 on, 2 off, `#E1E4E8`. Centred on the node column. Runs from the node's bottom to the row's bottom, then from the next row's top to its node. The first row has no line above, the last none below. |

## Timeline Node

| Part | Spec |
|---|---|
| Shape | 36 × 36 circle, border 1, icon 18 centred |
| Halo | Ring 4 in the canvas colour `#F9FAFB`, so the dashed line stops short of the node without a measured gap |

| Tone | Background | Border | Icon | Used for |
|---|---|---|---|---|
| Info | `#F5FAFE` | `#90CAF9` | `#0D47A1` | Request Submitted, provisioning in progress |
| Neutral | `#FFFFFF` | `#E1E4E8` | `#54637B` | Approval Policy, Notification Sent, Request Canceled, closing note |
| Warning | `#FFFBEC` | `#FFE794` | `#856404` | Level waiting, SLA at risk |
| Success | `#F0FFF4` | `#68D391` | `#00695C` | Level completed, provisioning done |
| Danger | `#FEF5F5` | `#FEB2B2` | `#C53030` | Level rejected, SLA breached, notification failed, provisioning failed |
| Fold (earlier levels) | `#F9FAFB` | 1 dashed `#C4C9D2` | `#54637B`, 16 | Approval Levels 1–n |

### Node Icons (Material, 18)

| Step | Icon |
|---|---|
| Request Submitted | `PostAddOutlined` |
| Approval Policy | `PolicyOutlined` |
| Notification Sent | `MailOutlined` |
| Level waiting / at risk / breached | `HourglassEmptyOutlined` |
| Level completed | `CheckCircleOutlined` |
| Level rejected | `CloseOutlined` |
| Request Canceled | `CancelOutlined` |
| Provisioning | `PlaylistAddCheckOutlined` |
| Closing note | `HourglassEmptyOutlined` |
| Earlier levels fold | Up/down chevrons, 16 |

## Step Card (collapsed)

All steps share one card. The whole header is the toggle button.

| Part | Spec |
|---|---|
| Card | bg `#FFFFFF`, border 1 `#E1E4E8`, radius 12, overflow hidden |
| Header button | Padding 14 16, gap 16, items centred. Hover bg `#F9FAFB`. Focus: inset ring 2 `#FFF4EE`. `aria-expanded` set. |
| Eyebrow (levels only) | "Level 3": 12 / 16 / 400, `#54637B`, 2 below |
| Title | 14 / 20 / 600, `#172B4D`, one line with ellipsis |
| Meta line | 6 below the title. 13 / 18 / 400, `#44546F`. Gap 8 across, 4 down (wraps). Names inside it are `#172B4D`. Separator "·" in `#54637B`. |
| Right side | Gap 12: time, then status chip, then chevron |
| Time | Clock icon `ScheduleOutlined` 14 + date, gap 4. 12 / 16 / 400, `#54637B`, tabular numbers, no wrap |
| Chevron | `ExpandMoreOutlined` 20, `#44546F`. Rotates 180° when open (150 ms). |
| Heights | 74 with a meta line, 51 without (title only) |

### Card Edge (emphasis)

| Emphasis | Border colour | When |
|---|---|---|
| None | `#E1E4E8` | Default |
| Live | `#AF6400` | The level waiting for a decision now |
| Selected | `#EB5424` | The level whose details panel is open (wins over Live) |
| Failed | `#DC2F2F` | Notification failed |

### Step Copy

| Step | Title | Meta / right side |
|---|---|---|
| Submission | "Request Submitted" | Meta: "Requested by **Priya Shah** · Requested for **Ananya Patel**". Right: time + "Submitted" chip (info). |
| Policy | "Approval Policy – **Privileged Access Review**" | "Approval Policy" 14 / 400 `#44546F`, the dash `#54637B`, the policy name 14 / 600 `#172B4D`. Right: time + "Applied" chip (success). |
| Notification | "Notification Sent to Approvers" (failed: "Notification Failed for Approvers") | Right: time + "Sent" (success) or "Failed" (danger) |
| Level | Eyebrow "Level n", title = level name | Settled: closed time + state chip. Live: state chip only, plus Notify All. |
| Canceled | "Request Canceled" | Right: time + "Canceled" (neutral) |

## Status Chip (DS `StatusChip`)

| Part | Spec |
|---|---|
| Shape | Height 22, padding 2 8, pill radius, border 1, gap 6 |
| Dot | 6 × 6, in the text colour |
| Text | 12 / 16 / 500 |

| Intent | Background | Border | Text and dot | Words used here |
|---|---|---|---|---|
| Info | `#F5FAFE` | `#90CAF9` | `#0D47A1` | Submitted |
| Success | `#F0FFF4` | `#68D391` | `#00695C` | Applied, Sent, Completed, Approved |
| Warning | `#FFFBEC` | `#FFE794` | `#856404` | Pending, SLA at risk |
| Danger | `#FEF5F5` | `#FEB2B2` | `#C53030` | Rejected, SLA breached, Failed |
| Neutral | `#F8F8FA` | `#C4C9D2` | `#44546F` | Canceled, SLA Expired, No Longer Required |

## Earlier Levels Fold

Shown when more than the current level exists. Settled levels before the current one collapse into this one row.

| Part | Spec |
|---|---|
| Card | bg `#FFFFFF`, border 1 dashed `#C4C9D2`, radius 12, padding 12 16, gap 12, height 64 |
| Title | "Approval Levels 1–2": 14 / 20 / 600, `#172B4D` |
| Summary | "All completed · Sep 11, 2026 – Dec 10, 2026": 12 / 16 / 400, `#44546F`. Shows "1 of 2 completed" when not all settled. One date when both ends fall on the same day. |
| Avatar group | Who decided, once each, in the order they answered, at most 3. Avatars 32 round, bg `#FFF4EE`, letter 16 / 600 `#EB5424`, ring 2 `#FFFFFF` then 1 `#FFF4EE`, overlapping. |
| Decision badge | 13 circle at the avatar's top right (offset −3), ring 2 `#FFFFFF`. Approved: `#00695C` with a white tick. Rejected: `#C53030` with a white cross. |
| Chevron | 20 `#44546F` |
| Open | The fold opens the hidden level cards in place. A "Hide n Levels" text action (link blue `#1565C0`, `ExpandLessOutlined`) sits centred 12 under the last of them. |

## Level Card (open)

The live level opens by default. Its header is 66 high.

| Part | Spec |
|---|---|
| Notify All | Outside the toggle button, padding-right 8. DS `Button` secondary xs: height 32, padding 3 16, radius 8, bg `#FFFFFF`, border 1 `#E1E4E8`, text 13 / 20 / 500 `#172B4D`, icon `NotificationsOutlined` 16 (renders 18). Only while approvers still owe an answer. |
| Body | Top rule 1 `#E6E8EC`, padding 16, gap 16 |

### Facts Box

| Part | Spec |
|---|---|
| Box | bg `#FFFFFF`, border 1 `#E1E4E8`, radius 12, padding 0 16 |
| Columns | Two, gap 32. Rows split evenly; the left column takes the extra when odd. One fact = one column. |
| Row | Label left, value right (DS `InfoRow`, no icons). Height 42, padding 12 0, rule 1 `#E1E4E8` under each row except the last. Label-to-value gap 16. |
| Label | 13 / 18 / 400, `#44546F`, no wrap |
| Value | 13 / 18 / 500, `#172B4D`, one line with ellipsis |
| SLA value | 12 / 16 / 400, tabular. `#44546F` normally, `#856404` at risk, `#C53030` breached. |

| Fact | Shown when |
|---|---|
| Approval Rule | Always ("Single approver", "All approvers", …) |
| Path | The level is on the SLA Breached path |
| After SLA Expiry | Live ("Auto Reject", "Auto Approve", …) |
| Override | An administrator overrode the level |
| Opened | Always when known |
| Closed, Took | Settled |
| Waiting For, SLA | Live |

### SLA Expiry Callout

When the SLA rule decided the level, a DS `InfoBanner` (stacked) sits above the facts box: success for auto approve, danger for auto reject, warning for the breached path. Title "SLA Expired · Auto Approved" (or "· Auto Rejected", "· Routed to SLA Breached Path"). The description names the time, who did not respond and what the rule did.

### Approvers Section

| Part | Spec |
|---|---|
| Section label | "Approvers (1)": 12 / 16 / 600, `#44546F`, 8 below |
| View Details | Right of the label. DS `TextAction`: `InfoOutlined` 16 + text, 13 / 18 / 500, `#1565C0`, underline on hover, padding 1 6, radius 6. Opens the level details panel. |
| Card list | Column, gap 8 |

### Approver Card

| Part | Spec |
|---|---|
| Card | bg `#FFFFFF`, border 1 `#E1E4E8`, radius 12, padding 12 |
| Row | Gap 12, items centred |
| Avatar | 32 round, bg `#FFF4EE`, letter 16 / 600 `#EB5424`, ring 2 `#FFFFFF` + 1 `#FFF4EE` |
| Name | 13 / 18 / 600, `#172B4D`, ellipsis, then ⓘ 14 `#808B9E` (hover shows the identity card), gap 4 |
| Title | 12 / 16 / 400, `#44546F`, ellipsis. Falls back to the level name. |
| Right side | Gap 8: Notify (if they still owe an answer), decision time (if answered), state chip |
| Notify | Same button as Notify All, label "Notify" |
| Decision time | `ScheduleOutlined` 14 + date, 12 / 16 / 400 `#54637B`, tabular |
| Justification | Under the text column (inset 44). bg `#F9FAFB`, radius 8, padding 8 12. Label "Justification" 12 / 16 `#54637B`, text 13 / 18 `#172B4D`, 2 between. |
| Attachments | Inset 44, 12 under the justification. Caption "1 file attached to this decision" 12 / 16 `#54637B`, then the read-only outlined file list. |

| Approver state | Chip |
|---|---|
| Waiting | Pending (warning) |
| Approved | Approved (success) |
| Rejected | Rejected (danger) |
| Skipped | No Longer Required (neutral) |

## Other Content Inside Cards

| Part | Spec |
|---|---|
| Quote (a person's words, e.g. cancel reason) | bg `#F9FAFB`, radius 8, padding 10 12. Label 12 / 16 `#54637B`, text 13 / 18 `#172B4D`. |
| Closing note (why the ladder stops) | Border 1 dashed `#E1E4E8`, radius 12, padding 12 16, 13 / 18 `#44546F` |
| Open-in-new link icons | `OpenInNewOutlined` 16 `#44546F`, padding 6, radius 8. Hover bg `#F9FAFB`, icon `#C9441E`. |

## Colors

| Hex | Name | Used for |
|---|---|---|
| `#F9FAFB` | Subtle | Canvas ground, node halo, card hover, fold node, quote boxes |
| `#FFFFFF` | Surface | Cards, neutral node, facts box, approver cards |
| `#E1E4E8` | Border | Card edges, connector, row rules, neutral node |
| `#E6E8EC` | Border Subtle | Rule above an open card's body |
| `#C4C9D2` | Border Strong | Fold card and node dashed edge, neutral chip border |
| `#172B4D` | Text Primary | Titles, values, names |
| `#44546F` | Text Secondary / Icon | Meta line, labels, chevrons, section label |
| `#54637B` | Text Tertiary | Eyebrow, times, separators, neutral node icon |
| `#808B9E` | Icon Subtle | ⓘ beside names |
| `#1565C0` | Link | View Details, Hide n Levels |
| `#EB5424` | Brand Primary | Selected card edge, avatar letters |
| `#FFF4EE` | Brand Tint | Avatars, focus ring |
| `#AF6400` | Warning Fill | Live card edge |
| `#DC2F2F` | Danger Fill | Failed card edge |
| `#F5FAFE` / `#90CAF9` / `#0D47A1` | Info subtle / border / fg | Submitted node and chip |
| `#F0FFF4` / `#68D391` / `#00695C` | Success subtle / border / fg | Completed nodes and chips, approved badge |
| `#FFFBEC` / `#FFE794` / `#856404` | Warning subtle / border / fg | Pending nodes and chips, at-risk SLA |
| `#FEF5F5` / `#FEB2B2` / `#C53030` | Danger subtle / border / fg | Rejected and breached nodes and chips, rejected badge |
| `#F8F8FA` / `#C4C9D2` / `#44546F` | Neutral subtle / border / fg | Neutral chips |

## Type

| Style | Spec | Example |
|---|---|---|
| body-strong | 14 / 20 / 600 | Card titles, policy name |
| body | 14 / 20 / 400 | "Approval Policy" prefix |
| body-sm | 13 / 18 / 400 | Meta line, fact labels |
| body-sm-medium | 13 / 18 / 500 | Fact values, View Details |
| body-sm-strong | 13 / 18 / 600 | Approver name |
| button-xs | 13 / 20 / 500 | Notify, Notify All |
| caption | 12 / 16 / 400 | Eyebrow, times, fold summary, approver title, SLA clock |
| caption-strong | 12 / 16 / 600 | "Approvers (1)" |
| chip | 12 / 16 / 500 | Status chips |

## Behavior

- The live level opens on arrival. Every other card starts collapsed. Each card opens and closes on its own.
- A notification card sits just before each level: the email that asked that level.
- Undecided future levels are never drawn. The canvas ends at the current level, and a closing note says why it stops.
- Settled levels before the current one fold into "Approval Levels 1–n". Opening the fold shows them in place.
- "View Details" opens the level details panel (380 wide) docked to the right of the canvas, and gives the card the brand edge. Clicking it again closes the panel.
- "Notify" reminds one approver; "Notify All" reminds every approver the level still waits on. Both open a dialog to pick the channel first. On confirm, the toast reads "Notification sent to Amelia Ford." or "Notifications sent to 3 approvers."
- On a canceled request, an undecided level shows "Canceled" (neutral) instead of its state chip, and a "Request Canceled" step is added with the reason.

## Accessibility

- Each card header is a native `<button>` with `aria-expanded`.
- Nodes, the connector and the clock icons are decorative and hidden from screen readers. The step's state is always in words on a chip, never by colour alone.
- Notify buttons have full labels: "Notify Amelia Ford", "Notify all pending approvers on Security Escalation".
- View Details has the label "View details for level 3, Security Escalation".

## Known Inconsistency

- The level state chip says "SLA at risk" / "SLA breached" (sentence case), while the item outcome and rail tooltip say "SLA at Risk" / "SLA Breached". Title Case is the product rule for chip labels.
