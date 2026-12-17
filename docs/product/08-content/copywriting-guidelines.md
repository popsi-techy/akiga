# Copywriting Guidelines

How the product speaks. Concise, so it can be applied while generating any screen.

## Voice & tone
- **Clear, calm, professional.** Enterprise software for people doing serious work. No hype, no
  jokes, no exclamation marks.
- **Direct and active.** "Approve this request", not "This request can be approved by you."
- **Respect the user's time.** Lead with the point. Cut filler ("please note that", "in order
  to").
- **Reassuring under risk.** Governance involves consequential actions; copy should make the
  stakes and the outcome obvious without alarming.

## Titles, headings & descriptions
Every name on screen — page, section, card, form section, tab, chart — uses the professional
governance vocabulary, never conversational phrasing. (ADR-0023)

- **Titles are noun phrases in standard IGA terms**, not questions or casual sentences:
  **Application Ownership**, not "Who Looks After Each App"; **Access Provisioning Methods**, not
  "How People Got Their Access"; **Empty Roles**, not "Roles With No Members"; **Basic details**,
  not "What this report is".
- **Prefer the established term** over a plain-English paraphrase: provisioning, birthright,
  entitlement, certification, orphan account, separation of duties, decommissioning, assignment.
  Use the glossary (`04-domain/`) when unsure.
- **"Manually", never "by hand"**: the product term for work a connector does not do.
- **Patterns that read well:** *X Inventory* (the full list), *X Ownership*, *X Membership*,
  *X by Y* for a breakdown chart (**Access by Provisioning Method**, **Pending Items by Reviewer**).
- **Case:** form-section and card headings are sentence case (**Basic details**, **Scope and
  timeline**); report and document section titles and chart titles are Title Case.
- **Descriptions / subtitles** state what the block contains and why it matters, in one sentence
  using the same terms as the title. Third person, no "you", no casual verbs ("got", "looks after",
  "worth a look"). Keep sibling descriptions the same length (report sections: about 14 words).

## Input placeholders
Every text input, textarea and search field follows one pattern (ADR-0024):

**`<Verb> <what to enter> e.g. <a realistic example>`**

- *Enter a unique name e.g. Quarterly Finance Report*
- *Describe its purpose and audience e.g. Quarterly access review for the Finance leadership team*
- *Search by name or email e.g. priya.sharma@acme.com*

Rules:
- **Start with a plain instruction verb**: Enter, Describe, Search, Add, Paste, Select.
- **Then a real example from the IGA domain**, introduced by `e.g.` with no comma before it. Use
  names, apps, roles and departments a customer would actually have, never "foo", "test" or
  "Lorem ipsum".
- **No trailing full stop**, and keep it to one line; the field's width is the limit.
- A placeholder is a hint, not a label. The field still has a visible label, and anything
  required or validated goes in helper text, because the placeholder disappears once someone types.
- Selects use `Select <noun>` (*Select department*) with no example, since the options are the
  examples.

## Buttons & actions
- Verb-first, Title Case, ≤ 3 words: **Approve**, **Submit Request**, **Add to Cart**,
  **Certify Access**.
- The primary button states the specific action, never "OK" or "Submit" alone when a better verb
  exists.
- Destructive actions name the object: **Revoke Access**, **Delete Policy** (not just "Delete").

## Dialogs (confirmations)
- Title = the question or action: *"Revoke 3 entitlements?"*
- Body = the consequence, specific and honest: *"These users will lose access immediately. This
  is logged and cannot be undone from here."*
- Buttons = the verb, not "Yes/No": **[ Revoke Access ]  [ Cancel ]**.

## Empty states
- Say what belongs here + the one action to fill it.
- *"No pending approvals. New requests assigned to you will appear here."*
- Offer the primary action when the user can act: *"Create your first policy"*.

## Loading
- Prefer skeletons over spinners for content areas. If text is needed, keep it plain: "Loading
  requests…". Never "Please wait".

## Notifications / toasts
- State the result, past tense, specific: *"Request submitted"*, *"3 items certified"*,
  *"Approval failed — reviewer unavailable"*.
- Success = brief. Error = what happened + what to do next.

## Errors (inline & system)
- **What happened, why, and the fix** — in that order, in plain language.
- A field's error line leads with a filled error icon. The DS fields draw it from their `error` prop;
  never add one by hand.
- Field errors are specific: *"Justification is required (min 10 characters)"*, not "Invalid
  input".
- Never blame the user; never expose stack traces or codes as the primary message.

## Numbers, dates, status
- Dates: relative for recency ("2 hours ago"), absolute for records ("Jul 19, 2026"; with a time,
  "Jul 19, 2026 · 10:15 AM"). Always format through `lib/datetime`, never a hand-typed date.
- Always show counts on bulk actions: "Approve (3)".
- **A heading states its count in brackets, in the same text:** "API calls (1)", "Sync history (14)",
  "Owners (3)". Do not put a separate number, pill or badge beside a heading or flush right in its
  header row — one reading, one place, the same everywhere (tabs already do this).
- Status uses the canonical lifecycle labels (see `04-domain/lifecycle-state-machines.md`), never
  ad-hoc words.

> These rules are product-level. The Design System implements the components; the copy patterns
> here define what goes *in* them.
