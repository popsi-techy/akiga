# Plan: Simpler Repo, Stronger Research

Temporary file. Delete it when the plan is done.

**Goal:** better designs. Every feature starts from a persona and evidence, uses the design system, and comes out
much the same whichever AI model builds it.

## 1. How the Two Places Work Together

| | AK IGA Google Doc | Repo |
|---|---|---|
| Holds | The full research: screenshots, competitors, personas, flows, decisions | A one-page brief per feature, plus the rules and decisions |
| Read by | You, your team, developers | Any AI model, before it builds |
| Official for | Research | Rules, decisions, and what is built |

An AI model cannot reliably open the Google Doc, so it needs the brief in the repo.

Two places can drift apart, so each fact has one official home:

| Fact | Official home | Elsewhere |
|---|---|---|
| Problem, competitors, screenshots, persona detail | Google Doc | The brief links to it |
| Requirements and flow to build | The brief, copied from the doc after you approve | The doc tab shows the date you approved it |
| Decisions | `decisions.md`, numbered | The doc and brief give the number and the reason in one line |

A model that cannot open the doc cannot see its approval date either. So the brief carries its own date, and
`status.md` records the approval. If they differ, the AI says so before it builds.

**One name everywhere.** `status.md` has one row per feature: its name, doc tab, brief, handoffs, main screens, and
whether it is built, hidden or next. The doc tab, brief and handoffs all use that name, so SoD is `SoD`, `sod.md` and
`sod-….md`. A check confirms every path in the table exists.

## 2. The Repo

```
AGENTS.md              rules for every AI model, under 200 lines
CLAUDE.md              one line that loads AGENTS.md
README.md              how to run it
docs/
  thinking.md          how AI thinks before building
  design.md            how everything looks, reads and behaves
  decisions.md         every design and product decision, one short entry each
  product.md           terms, business rules, who can do what
  personas.md          short version of the doc's personas
  status.md            the feature map: what is built, hidden or next, and where each part lives
  research/            one brief per feature
  handoffs/            one file per screen
registries/            components, page types, and the few data files the app loads
apps/  tools/  exports/
```

| Today | Becomes |
|---|---|
| Constitution, contributing guide, and 5 AI rule files | `AGENTS.md` and `thinking.md` |
| 98 design decision files and 23 product decision files | `decisions.md`. Each entry keeps its number, so the 107 code files that mention one stay correct |
| `design-rules.md`, visual language, UX principles, interaction patterns, copywriting | `design.md` |
| About 50 other files in `docs/product` | `product.md` and `personas.md`. Outdated text is dropped |
| 17 files in `registries/product` (terms, rules, personas and more) | The ones the app loads stay, such as `navigation.json` and `attributes.json`. The rest merge into `product.md` and `personas.md`, so there are not two versions |
| Claude's private notes on this project | Hidden features, what is next, and how you like to work move to `status.md` and `AGENTS.md`. Other models cannot see those notes |
| 6 research files | Doc tabs, with a brief for each |
| 682 change notes | Deleted, along with the rule that creates them |

### Rules for the rules
- A rule is written only if it changes what the AI does. Anything visible in the code is left out.
- A rule lives in one place. No summaries of it elsewhere.
- If a rule and the existing code disagree, the AI says so and asks. It does not pick one silently.
- Anything a script can check becomes a check, not a sentence.
- `AGENTS.md` stays under 200 lines and `design.md` under 3,000 words. To add a rule, remove or shorten one.
- `decisions.md` is searched, not read in full. Only a choice with real alternatives gets an entry.

### `thinking.md`
1. **IGA expert:** who is accountable? Would it pass an audit? What happens when someone joins, moves or leaves?
2. **Persona:** who is this for, what are they trying to finish, and what do they already know?
3. **Senior product designer:** what matters most on this screen? What can go?
4. **Design system:** which existing component or pattern does this? Search the registry first.
5. **Senior engineer:** would they say this is overcomplicated? If yes, simplify.
6. **Before saying done:** what was checked, and what was not?

These are viewpoints the AI takes. They are not personas. Personas are the people who use the product.

### The design note
Questions in a file are easy to skip. For Medium and Large work, the AI fills this in and shows it to you **before
writing any UI**:

| Line | Example |
|---|---|
| Persona, and the question they have | Reviewer: "Is it safe to let this person keep both?" |
| What they must be able to do | Keep one side, remove the other, or accept the risk with a reason |
| Page type, and the screen to copy | Object detail |
| Components | Names from the registry. Anything missing is listed as new |
| States | Empty, loading, error, long list, no permission |
| What is left out, and why | No history chart. It does not help the decision |
| Rule or decision it follows | Number from `decisions.md`, or "none yet" |

### Nothing is hand-built
| Kind | Example | Rule |
|---|---|---|
| **Basic part** | Button, menu, input, dialog, chip, table, panel, clickable row or card | Always from the design system. If it does not exist, it is added there first: component, docs page, registry entry. No exceptions |
| **Feature part** | The SoD resolution panel | Made only of design system components, and lives with its feature |
| **Used in a second place** | Any feature part another screen needs | Moves into the design system before the second use |

Feature parts do not all go into the design system. The product has about 900 of them, and most serve one screen.
Adding them all would make the right component harder to find.

**Today** (454 product files):
- 13 files use MUI directly instead of our components.
- 92 files hold 203 hand-written buttons. Many are clickable rows or icon buttons, so the design system probably
  lacks one or two components for them.
- `NoteCell`, `PeriodPicker` and `TableColumnsDrawer` are in the design system but not in the registry.

| Check to add | Catches |
|---|---|
| No MUI import in product code | A hand-built menu, like the old account menu |
| No raw button, input, table or dialog in product code | Hand-written parts |
| Every component is in the registry with a docs page, and every path exists | A registry that no longer matches the code |
| No raw colors or font sizes in product code | Values that skip the tokens |
| Copy and segmented checks run with the main checks | Today they are run separately |

Today's cases go on a list that can only get shorter. A new one fails the check. Then the list is worked down,
starting with the 13 files.

### Working with any AI model
**What to expect:** a local model can match the components, layout, states and wording. It will not match the
judgment of a stronger model on a new problem. So the repo makes the judgment once and writes it down, and the
smaller model follows it.

| Work | Which model |
|---|---|
| Research, options, the brief, the design note, a new page type | The strongest you have |
| Building from an approved design note, small changes | Any model, including a local one |

What is missing for that today:

| Gap | Fix |
|---|---|
| `components.json` is about 100 KB, too much for a small model to hold along with the task | A one-page list, made from the registry: component, use it when, not when. The full entry is read only for the ones chosen |
| 8 patterns are written down for 136 pages, and none names one approved screen to copy | One approved screen for each main page type: list, detail, settings, form, dashboard, review and decide, drawer |
| The largest screen files run to 2,500 and 3,300 lines | Split when next worked on. No new file above 500 lines |
| Your corrections live in old chats | A short **This, not that** list in `design.md`, from your real corrections. Example: "You could try a wider scope", not "Choose a wider scope" |
| A failed check says what is wrong | It also names the component to use instead |
| `AGENTS.md` could send a model to every file | A small table: for this kind of task, read these files only |

**The model test.** This shows whether the repo works, instead of hoping it does. Three fixed tasks (a list with
filters, a drawer form, a review page) are given to a smaller model that has no other context. Each result is scored:

- Do the checks pass?
- Did it reuse the right components and page type?
- Are all the states there?
- Does the wording follow the rules?
- Does the screen answer the persona's question?

When it fails, the repo is fixed, not just that result. Run it after steps 4 and 7, and before relying on a new model.

## 3. The Google Doc

### What is there now
- 22 tabs and 38 images. Some topics are split: Access Request has two tabs, Reports two, Navigation three.
- The Emergency Access feature table is repeated in App Onboarding, Workflows and SoD, where it does not belong.
- App Onboarding also has Emergency Access's problem statement.
- Parts are pasted AI chats. Their competitor claims have no sources, so they need checking.
- The strongest parts are yours: the navigation reasoning, the SoD story and questions, the comparison of ways to
  create an entity, and the sourced identities gap list.

### New tabs
| New tab | Made from |
|---|---|
| **Start Here** | New: what the doc is, status of each feature, how research is done |
| **Personas** | New, plus the persona lines spread across tabs |
| **User Interviews** | New: questions for each persona, answers, what we learned |
| **IdP Customers** | New: what they have today, what would make them add governance, what would stop them |
| **Product Map** | Navigation, navigation solution, Research dump, and the four whiteboard charts |
| **Competitors** | Tab 16, plus how each competitor is set up overall |
| **Features** (one sub-tab each) | |
| - Application Onboarding | App Onboarding |
| - Identities | identities |
| - Access Requests | Access Request and Access Request updated |
| - Workflows and Approval Policies | Workflows, and the approval canvas notes in Access Request updated |
| - Provisioning Tasks | Provisioning tasks, and the fulfillment research in the repo |
| - SoD | SoD |
| - Emergency Access | Emergency access (EAM) |
| - Out-of-Band Changes | out of band, and three research files in the repo |
| - Ownership Handover | Reviewer reassignment |
| - Reports and Compliance | analytics reports and Reports analysis |
| - Dashboards | Dashboards |
| - Risk Score, Nested Entitlements | Research in the repo |
| **UX Methods** | UI/UX Methods used, and ux for creation of a new entity |
| **Meeting Notes** | Discussion summary, unchanged |
| **Archive** | AI skills/prompts, pasted chats, anything replaced |

Access Certification, Roles and Role Mining, License Governance and Peer Groups are in the product with no tab in
the doc. Start Here lists them as not researched. Each is written when it is next worked on.

### What is kept
- Every screenshot, comment, PDF link and source link. Each screenshot gets a caption: product, screen, what it shows.
- Replaced text goes to Archive. Only the feature distribution tables are deleted.

### Sections in a feature tab
| Part | Section | Contains |
|---|---|---|
| **Understand** | 1. Summary | The answer in a few lines, status, last updated, date approved |
| | 2. Problem | What goes wrong, for whom, and how we know |
| | 3. Personas | Who uses it, their questions, how often, what a mistake costs |
| | 4. User Interviews | Only the answers about this feature, with a link to the full interview |
| | 5. Today's Way | How they do it now, step by step, and what an IdP customer already has |
| | 6. How It Works in IGA | Terms, rules, what an auditor expects, which other features it touches |
| | 7. Competitors | Table with sources, dates and screenshots. What to take, what to avoid |
| **Define** | 8. Requirements | Must, should, later. Each names its persona |
| | 9. Not Doing | What could be expected here but is left out, and why |
| | 10. Success | What a persona can do afterward, and how we would measure it |
| | 11. Riskiest Assumption | The belief that would hurt most if wrong, and the cheapest way to test it |
| **Decide** | 12. Options | Two or three real alternatives, with what each gains and gives up |
| | 13. Design Decisions | Because this persona needs this, the UI does this. Who decided, and what would make us revisit it |
| **Design** | 14. Flow | Diagram of the main path and the failure paths |
| | 15. States and Edge Cases | Empty, loading, error, large data, no owner, leaver, no permission |
| | 16. Design System | Components reused, extended, or new |
| **Follow Up** | 17. Open Questions | Each with who can answer it |
| | 18. Links and Changes | Prototype, handoff, sources, test results, what changed |

### How much to write
| Size | Example | Sections |
|---|---|---|
| **Small** | New label, spacing, one more column | None. Go straight to the UI |
| **Medium** | Add a filter drawer, change one step of a flow | 1, 2, 3, 8, 13, 14. About one page |
| **Large** | New feature, new policy type, new persona | All 18. A section with nothing to say is removed, not padded |

The AI names the size when you ask, and you can change it.

### Labels on every claim
- **Confirmed:** a real user, a teammate, or an official source says so.
- **Competitor:** seen in their product or documentation, with a link.
- **Assumption:** our best guess, including anything AI says as a persona. To be tested.
- **Sample:** a made-up interview answer that shows the format. It is never a reason for a requirement or decision,
  never copied into the repo's briefs, and is deleted when a real answer arrives.

No customer has bought IGA yet, but some companies already use our identity provider (IdP). They are the best people
to interview, after our own support and sales teams.

### User interviews
The questions, with sample answers, are drafted in `docs/research/customer-interviews.md`. They move into the doc
during the pilot, and that file is then removed. Real interviews stay in the doc; a brief gets only what was learned.

### Customers who already use our IdP
| What is true for them | What it means for the design |
|---|---|
| The IdP knows who can **sign in** to an application, not what they can **do** inside it | The first useful moment is showing that difference |
| Their users, groups and applications already exist | Setup should start from these, not from an empty page. *Check with backend what can be brought over* |
| Old groups may be messy | Show what was found, and let them choose what to govern |
| They know the IdP's words and menus | Use the same word for the same thing. Where IGA means something else, say so |
| They fear losing access that people need | Show what would change before anything changes. Start with viewing only |
| The IdP admin may not be the person who buys | An early result worth forwarding: leavers with active accounts, or access nobody has reviewed |

These are assumptions until the interviews. **IdP administrator moving to IGA** is a starting situation for the IAM
Administrator persona, not an eighth persona.

### UX methods: which, and when
| Stage | Use | For |
|---|---|---|
| **Learn** | Support and sales interviews, customer interviews, support ticket review | What really goes wrong |
| **Map** | Task steps, and one journey each for joiner, mover, leaver and IdP customer | Where people and systems hand over |
| | Service blueprint | Work that crosses people, IGA and applications, such as provisioning |
| | Push, pull, worry, habit | Why an IdP customer would add governance, or not |
| **Design** | Competitor comparison, two or three options, prototype | Choosing a direction |
| | Expert review against known usability rules, accessibility check | Finding problems before users see it |
| | Tree test: "Where would you go to…?" using menu names only | The new navigation, before it is built |
| **Test** | Usability test: five people do a real task in the prototype | Whether it works. If only one method is possible, use this one |
| **After** | Support tickets, search terms, the same task timed again | Whether it got better |

**Left out on purpose:** A/B tests and surveys need more users than we have. Empathy maps repeat the persona. Diary
studies take weeks. Card sorting helps to invent a menu; we already have one drafted, so a tree test fits better.

## 4. Personas

The first three match the three consoles in the product, so they are written in full first: **IAM Administrator,
Reviewer, Employee**. The other four start at half a page and grow when a feature needs them. Seven detailed
personas with no interviews behind them would mostly be invention.

| Persona | Main job | What it means for the UI |
|---|---|---|
| **IAM Administrator** | Connects applications and keeps access data correct | Sets things up in any order, saves drafts, sees exactly what failed |
| **Governance Policy Admin** | Writes approval, SoD and birthright rules | Sees who a rule affects before turning it on |
| **CISO or Risk Owner** | Watches gaps and answers for them | Worst problems first, no setup screens |
| **Auditor or Compliance Officer** | Proves that controls work | Dates, who did what, and evidence to download. Read-only |
| **Manager or Reviewer** | Approves requests and reviews access, between other work | Enough context to decide in one place, and safe bulk actions |
| **Application or Entitlement Owner** | Answers for who has access to one thing | One view of who holds it and why |
| **Employee** | Gets the access they need and carries on | Plain words, few steps, clear status |

Each full persona has: a normal day, goals, frustrations, IGA knowledge, how often they visit, their screens, what a
mistake costs them, and an evidence label.

### Product principles
When two good options conflict, a principle settles it, not taste or seniority. First draft, for you to change:

1. **Proof over convenience.** If it cannot be shown to an auditor later, it is not finished.
2. **Show who is affected before the action.** Nobody should learn the impact after they confirm.
3. **Worst first.** Lists and dashboards open with what needs attention.
4. **Decide in one place.** The reviewer should not leave the page to find context.
5. **Plain words for employees, exact words for admins.**

### Examples of a design decision
| Because | The UI does | Instead of |
|---|---|---|
| The Employee does not know IGA words | Says "My Access" and "Request" | Entitlements, provisioning |
| The Reviewer has many people to review by a deadline | One page per person, with all access in one table | A drawer for each item |
| The Auditor needs proof that a check ran | Keeps a report that found nothing in the package | Leaving out empty reports |
| The CISO oversees gaps but does not set rules | Keeps Gaps separate from Policies in the menu | One menu group for both |
| The IAM Administrator returns to setup over days | Uses tabs with a checklist | A fixed step-by-step wizard |

## 5. How a Decision Is Made

1. **Frame the problem,** not the screen. "Reviewers approve without knowing why access exists", not "add a drawer".
2. **Say what it is not** (Not Doing).
3. **Find the riskiest assumption.**
4. **Compare two or three real options.** One can be "do nothing" or "use what we have".
5. **Try the closest two in the prototype** when words cannot settle it.
6. **Choose using persona, principle and evidence,** and name what is given up.
7. **You decide.** Facts about IGA or the backend come from the teammate who owns them.
8. **Record it,** with what would make us change our mind.

A close call between two similar looks is a craft choice. It gets no record.

### The process for a feature
1. **Size it.** Small goes straight to step 5.
2. **Research and decide** in the doc tab.
3. **You approve** the problem, options, requirements and flow.
4. **Brief** in `docs/research/`.
5. **Design note,** which you approve for Large work, then **build** from design system components.
6. **Check:** automatic checks, then walk the flow as each persona. For Large work, test it with real people.
7. **Close:** decisions, handoff, `status.md`, and what changed in the tab.
8. **Look back** after someone real uses it: was the riskiest assumption right?

## 6. Order of Work

| Step | Work | You check |
|---|---|---|
| 1 | Push the current work. Back up the Google Doc | - |
| 2 | **Pilot:** Start Here, User Interviews, three personas and the SoD tab, in the doc | Is this the quality and format you want? |
| 3 | New design system checks, and fix the 13 files that use MUI directly | The changed screens |
| 4 | `AGENTS.md`, `thinking.md` with the design note, `status.md`, the one-page component list and one approved screen per page type. First model test. Remove the old rule files | Approve the screens to copy |
| 5 | `decisions.md`, with its numbers kept | Skim it |
| 6 | `design.md` with This, not that; `product.md`; `personas.md` | Skim them |
| 7 | Model test again. Then the other doc tabs and briefs, only for features you are working on next | One tab at a time |
| 8 | Product Map with the whiteboard charts | - |
| 9 | Work down the 203 hand-written buttons | A few screens at a time |
| 10 | Delete the change notes, old folders and this file | - |

The pilot also tests whether editing Google Docs through the browser is fast enough. If not, I write each tab as
text and you paste it in, or the full research moves somewhere I can edit directly.

Each repo step is pushed on its own, so any one can be undone.

## 7. Limits

- **Google Docs is edited by hand in the browser,** so long tables are slow. Edits save at once and everyone the doc
  is shared with sees them. The backup comes first for this reason.
- **The whiteboard is private.** A link opens only for you until you share it. A picture of each chart goes in the
  doc beside the link. You may need to drag the pictures in.
- **Screenshots were counted, not studied,** while planning. Captions are written when each tab is done.
- **Shorter decisions lose detail** about rejected options. One line of why stays; the full text is in git history.

## 8. What the Outside Research Says

| Finding | Strength | Used in |
|---|---|---|
| Agents followed an outdated rules file over the code in 90% of choices; one added sentence reversed it ([paper](https://arxiv.org/abs/2610.30571)) | Measured, 320 runs, small Python projects | Fewer rules, and "say so and ask" |
| Rules files did not significantly raise success and raised cost; human-written beat AI-written, and repo overviews did not help ([summary](https://aaif.io/blog/writing-an-effective-agents-md)) | Measured | Short `AGENTS.md`, reviewed by you, with no folder tour |
| Claude's documentation recommends under 200 lines per rules file ([docs](https://code.claude.com/docs/en/memory)) | Vendor advice | Length limit |
| Ready-made components in a registry gave the most reliable match to a design system ([study](https://dl.acm.org/doi/10.1145/3772363.3798616)) | Study, read only through a search summary | Keep and check the registry |
| Google-style design docs treat alternatives and non-goals as key sections, and skip the doc when the solution is not ambiguous ([article](https://www.industrialempathy.com/posts/design-docs-at-google/)) | One engineer's account | Options, Not Doing, sizes |
| UK government teams test the riskiest assumptions with the least work, and may stop after research ([GOV.UK](https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works)) | Official guidance | Riskiest Assumption |
| Principles should take a side and settle trade-offs; 10 or more get forgotten ([NN/g](https://www.nngroup.com/articles/design-principles/)) | Expert advice | Five principles |
| Decide whether new work is a one-off or part of the system ([Brad Frost](https://bradfrost.com/blog/post/a-design-system-governance-process/)) | Expert advice | Basic and feature parts |
| Atlassian's decision template compares options in a table with pros, cons and cost ([Atlassian](https://www.atlassian.com/team-playbook/plays/daci)) | Read only through a search summary | Options |
| A guideline is a suggestion; an automatic check is enforced ([article](https://joshbowdenconcepts.com/articles/agent-proofing-design-system/)) | One practitioner's experience | New checks |
| A 4B model reached about 98% of its larger teacher's quality choosing from a fixed component list, but only after extra training; untrained, it produced valid output 62% of the time ([paper](https://arxiv.org/html/2609.04184v1)) | Measured, simpler screens than ours | Do not expect equal results. Checks, a component list and the model test |
| Methods by stage; usability testing is the one to pick if you can do only one ([NN/g](https://www.nngroup.com/articles/ux-research-cheat-sheet/)) | Expert advice | UX methods table |
| Ask for real past examples; avoid "would you", double questions and suggested reasons ([NN/g](https://www.nngroup.com/articles/interview-questions-mistakes/)) | Expert advice | Interview questions |
| People switch when push and pull outweigh worry and habit ([JTBD](https://jobstobedone.org/the-four-forces/)) | A common framework, not specific to adding a second product | IdP customer questions |
| AI-made users gave shallow or overly favorable feedback; treat it as something to test ([NN/g](https://www.nngroup.com/articles/synthetic-users/)) | Small test by researchers | Assumption label |

GitLab's and IBM's published processes could not be read, so nothing here relies on them.
