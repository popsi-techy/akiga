# Out-of-Band Detection: Dev Handoff

> Research and competitor comparison: [docs/research/out-of-band-detection.md](docs/research/out-of-band-detection.md).

> Read from the component source on 2026-12-07; not yet measured from the running page. Build
> with the token, not the hex: the hex is what each token resolves to today.

- **Routes:**
  - Settings: `/iga/directory/applications/[id]?tab=provisioning&section=outOfBand`
    (Configure › Out-of-Band Detection)
  - Changes: `/iga/directory/applications/[id]?tab=reconciliation&section=outOfBand`
    (Reconciliation › Out-of-Band Changes)
  - Example application: `app-salesforce`. Authoritative source (empty state): `app-active-directory`.
- **Source:** `components/product/directory/OutOfBandSettings.tsx`, `OutOfBandChanges.tsx`,
  `OutOfBandResolveDrawer.tsx`; wired in `ProvisioningSetupTab.tsx`, `ReconciliationTab.tsx`,
  `ApplicationOverviewTab.tsx`, `NotificationsPanel.tsx`. Data `data/out-of-band.ts`; revert tasks
  surface in `data/provisioning-tasks.ts` (origin "Out-of-Band Revert").
- **DS:** new `ValueChange` and `TextArea` `maxLength` (ADR-0044); Settings primitives (ADR-0012),
  `ChipPicker` (ADR-0021), `TableSelectDrawer`, `DataTable`, `SegmentedControl variant="view"`,
  `FilterButton` / `FilterDrawer`, `Drawer`, `Card`, `InfoRow`, `InfoBanner`, `Radio`, `Checkbox`,
  `Switch`, `StatusChip`, `EmptyState`.
- **Font:** DM Sans. Type is size / line-height / weight. **Units:** px.

## 1. Tokens

| Token | Hex | Used for |
|---|---|---|
| `brand.primary` | `#EB5424` | Primary buttons, switches on, checked radio and checkbox |
| `text.primary` | `#172B4D` | Titles, account names, new value in a `ValueChange` |
| `text.secondary` | `#44546F` | Descriptions, Detected At, Details, old value in a `ValueChange` |
| `text.tertiary` | `#54637B` | "Empty" / "Did not exist", "No user identity", "Not Linked" |
| `text.link` | — | Provisioning task link in a resolved change |
| `icon.subtle` | `#808B9E` | The `ValueChange` arrow |
| `background.subtle` | `#F9FAFB` | Settings wells, the decision panel in the drawer |
| `surface.default` | `#FFFFFF` | Nested settings panel, cards, drawer |
| `border.subtle` | `#E6E8EC` | Dividers in What Changed and Selected Changes |
| `status.warning` | fg `#856404` / subtle `#FFFBEC` / border `#FFE794` / dot `#FACC15` | "Open" |
| `status.success` | fg `#00695C` / subtle `#F0FFF4` / border `#68D391` | "Accepted", "Reverted" |
| `status.info` | fg `#0D47A1` / subtle `#F5FAFE` / border `#90CAF9` | "Reverting", info banners |
| `status.danger` | fg `#C53030` | "Revert Failed", validation messages |

| Type style | Spec | Example |
|---|---|---|
| `h5` | 16 / 20 / 600 | Section titles "Detection", "Notifications" |
| `body-medium` | 14 / 20 / 500 | Well titles "Detect Out-of-Band Changes", "Accounts" |
| `body-sm-strong` | 13 / 18 / 600 | Switch row titles, account name, "Decision", "Justification" |
| `body-sm` | 13 / 18 / 400 | Table cells, `ValueChange` |
| `caption` | 12 / 16 / 400 | Row descriptions, identity under the account, counter "0 / 1,000" |

## 2. Configure › Out-of-Band Detection

A third item in the 240px Configure rail ("Out-of-Band Detection", `DifferenceOutlined` 18). The
content scrolls inside the right column and is capped at 1040 wide.

### Detection (SettingsSection, own Save and Reset)

1. Well **Detect Out-of-Band Changes**: master `Switch`. Off hides the two wells below but keeps
   their choices.
2. Well **Accounts** with a nested white panel holding three switch rows: Account attribute changes,
   Accounts created, Accounts disabled. Each has a one-line description.
   - With **Account attribute changes** on, an **Attributes to Watch** block follows it: two radios,
     "All mapped attributes" (default) and "Only selected attributes". With "Only selected", a
     `ChipPicker` (192 wide, up to two names then +n) opens the attribute drawer.
3. Well **Entitlements**: Entitlements granted, Entitlements revoked, Entitlements created.
4. Under the stack, an info banner: where detected changes wait, or, when off, that nothing is held.

Save is disabled while nothing changed, while detection is on with every change type off, or
while "Only selected" has no attributes. The last two each show a `caption` danger line.

### Attributes to Watch drawer (`TableSelectDrawer`)

Search, two views (Standard: the user-profile attributes; Custom: custom-user and tenant custom
attributes), select all per view through the header checkbox, the running selection with its
count, Save. Clearing every attribute is allowed (footer reads "Clear Attributes").

### Notifications (SettingsSection, divided, own Save and Reset)

A `DataTable` (not paginated), one row per **enabled** change type.

| Column | Width | Cell |
|---|---|---|
| Change | flexible | Change type label, `body-sm-strong` |
| Application Owner / Entitlement Owner / User Manager | 112 each, centred | `Checkbox` |
| Governance Teams | 176 | `ChipPicker compact`, opens Notify Governance Teams |
| Individual Users | 176 | `ChipPicker compact`, opens Notify Individual Users |

Unavailable checkbox cells are disabled with a tooltip:

- Entitlement Owner on account changes: "Account changes have no entitlement owner".
- Entitlement Owner on Entitlements created: "A new entitlement has no owner yet".
- User Manager on Accounts created: "An unknown account has no user, so no manager".
- User Manager on Entitlements created: "A new entitlement belongs to no user".

With detection off or no type on, the section shows a small `EmptyState` "Nothing to Notify About".

### Authoritative identity source

The whole section is a centred `EmptyState` "Not Watched for Out-of-Band Changes" with a secondary
"Open Basic Details" button, which opens the Basic Details drawer.

## 3. Reconciliation › Out-of-Band Changes

A `SegmentedControl variant="view"` above the content: **Sync History** | **Out-of-Band Changes (n)**,
n being the open count. Shown only on applications that support detection.

- **Toolbar:** search (max 384, "Search by account, user or attribute e.g. Department"), Filter
  (Change, Status), "Detection Settings" secondary on the right (goes to Configure).
- **Detection off:** an info banner "Detection Is Off" above the toolbar; the history stays.

| Column | Width | Cell |
|---|---|---|
| ☐ | — | Selection |
| Detected At | 180 | Date and time, `text.secondary` |
| Account | flexible | Account name over the user identity (or "No user identity"); "—" for a new entitlement |
| Change | 170 | Attribute Changed, Account Created, Account Disabled, Entitlement Granted, Entitlement Revoked, Entitlement Created |
| Details | 200 | "2 attributes" / the attribute name / the entitlement name |
| Status | 130 | Open, Accepted, Reverting, Reverted, Revert Failed |
| Actions | 110 | Resolve (Open), Retry (Revert Failed), View (others): link text, `body-sm-strong` in `text.link`, underline on hover |

The whole row opens the drawer. While rows are selected the table's selection strip carries
**Resolve (n)**, counting open rows only. It is disabled with a tooltip when none of the selection
is open, or when the open ones share no decision.

**Empty:** `EmptyState` "No Out-of-Band Changes" (or "Out-of-Band Detection Is Off") with a button to
the settings. **No match:** "No Matching Changes".

## 4. Resolve drawer (640 wide)

Title "Resolve {Change}" (read-only: "{Change}"; bulk: "Resolve n Out-of-Band Changes"). The
subtitle is the account (or entitlement) and the application. Body, 20 apart. Each section is a
`body-sm-strong` heading (8 below it) over a white panel with a `border.default` 1 border and radius 8,
the layout of the report detail drawers:

1. **Summary** (`InfoRow`s): Change, Account (+ email), User Identity, Entitlement (+ description),
   Detected At, Found By (sync event and time). Bulk: **Selected Changes (n)**, a list capped at 256
   high that scrolls.
2. **What Changed**: a grid of 136 label | `ValueChange` | decision.
   - **Attribute changes:** one row per attribute, each with an Accept and a Revert radio. With two or
     more, "Accept All" and "Revert All" sit beside the heading.
   - **Other types:** one row.
     - Account created: Account, Did not exist → name.
     - Account disabled: Account Status, Active → Disabled.
     - Granted: entitlement, Not Assigned → Assigned.
     - Revoked: Assigned → Not Assigned.
     - Created: Entitlement, Did not exist → name.
3. **Decision panel** (`background.subtle`, radius 16, padding 16):
   - **Decision** radios, with the chosen option's one-line description under them.
   - **Account created, Accept:** a "Link to User Identity" `ChipPicker`, which opens a single-select
     people drawer. It is optional; without it the account is kept as an orphan account.
   - **A reverting decision:** an info banner naming the provisioning task it creates.
   - **Justification** `TextArea`, 3 rows, required, capped at 1000 characters, no helper line.
4. **Footer:** Cancel, then **Submit Decision** (bulk: "Resolve n Changes"). Submitting with something
   missing shows the errors.

| Change | Decisions |
|---|---|
| Attribute changed | Accept / Revert, per attribute |
| Account created | Accept / Disable / Delete |
| Account disabled | Accept / Re-enable |
| Entitlement granted | Keep / Revoke |
| Entitlement revoked | Accept Removal / Re-grant |
| Entitlement created | Add to Catalog / Delete |

Bulk offers only the decisions every selected type shares. A mix of types gets Accept and Revert,
or Accept alone when Account created or Entitlement created is in it.

**Read-only (resolved):**

- The **Decision** section has the status chip beside its heading.
- It shows a danger banner with the reason on Revert Failed, and a spinning "The connector is undoing
  the change" line on Reverting.
- Its rows are Decision, Linked To, Decided By (noting a bulk decision), Decided At, Justification,
  and Provisioning Task (a link to `/iga/provisioning-tasks?task=…`).
- Attribute rows show an Accepted or Reverted chip instead of radios.
- The footer has Close, plus **Retry Revert** on Revert Failed.

## 5. Behavior

- Accept: the change becomes Accepted.
- Any other decision creates a provisioning task, and the change shows as Reverting.
- An attribute change with any attribute reverted counts as a revert. It becomes Reverting, then
  Reverted, and each attribute keeps its own decision.
- Reverting settles to Reverted after the connector call. The prototype waits about 6 seconds, and
  the list looks again on its own.
- Retry, from the row, the drawer or Provisioning Tasks, sets the change back to Reverting.
- Mark as Completed in Provisioning Tasks makes it Reverted.
- Settings save per section. Toasts: "Out-of-band detection saved.", "Notification settings saved.",
  "Decision saved. …", "n changes resolved; m being reverted."
- **Overview:** Needs Attention shows "n changes were made outside IGA" (warning) with Review, which
  opens Out-of-Band Changes.
- **Notifications:** one alert, "Out-of-Band Changes Detected", gives the total and the application
  with the most changes, and links to its Out-of-Band Changes.
- `?section=outOfBand` opens the section on either tab.

## 6. Accessibility

- Every switch, checkbox and radio has an accessible name. Each group of radios is a `radiogroup`
  named for what it decides.
- Disabled notification cells keep a focusable wrapper, so the tooltip that explains why is reachable
  by keyboard.
- `ValueChange` reads "From … to …"; its arrow is hidden from screen readers.
- The justification counter is on the helper line, which is announced with the field.
- Status uses the chip's text and dot, never colour alone.

