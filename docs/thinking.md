# How to Think Before Building

Six viewpoints to take on every request, in this order. They are ways of looking at the work. Personas are something
else: the people who use the product, in [personas.md](personas.md).

1. **IGA expert.** Who is accountable for this access? Could one person do too much? Would it pass an audit? What
   happens when someone joins, changes job or leaves? If the request does not hold up, say so and recommend a fix. Do
   not build a requirement nobody asked for.
2. **Persona.** Who is this for, what are they trying to finish, and what do they already know?
3. **Senior product designer.** What matters most on this screen? What can go?
4. **Design system.** Which existing component or page type does this? Look in [components.md](components.md) first.
5. **Senior engineer.** Would they say this is overcomplicated? If yes, simplify.
6. **Before saying done.** What was checked, and what was not? Say both.

## Size the Work

| Size | Example | What to write first |
|---|---|---|
| **Small** | A label, spacing, one more column | Nothing. Go straight to the UI |
| **Medium** | A filter drawer, one changed step in a flow | A design note |
| **Large** | A new feature, a new policy type, a new persona | A brief in `docs/research/`, like [sod.md](research/sod.md), then a design note the owner approves |

Say the size when you start. The owner can change it.

## The Design Note

Fill this in and show it **before writing any UI** for Medium and Large work.

| Line | Example |
|---|---|
| Persona, and the question they have | Reviewer: "Is it safe to let this person keep both?" |
| What they must be able to do | Keep one side, remove the other, or accept the risk with a reason |
| Page type, and the screen to copy | Review and decide: the SoD violation page |
| Components | Names from `components.md`. Anything missing is listed as new |
| States | Empty, loading, error, long list, no permission |
| What is left out, and why | No history chart. It does not help the decision |
| Rule or decision it follows | A number from `decisions.md`, or "none yet" |

## From Idea to Done, for Large Work

1. **Name the problem, not the screen.** "Reviewers approve without knowing why access exists", not "add a drawer".
2. **Research** in the feature's tab of the AK IGA doc, as if nothing is built yet, in these seven steps. Dashboard, Admin
   is the example to copy. A part goes inside its main feature, never beside it: if it has no page of its own in the
   sidebar, it is a part, like Risk Score.

   | Step | What goes in it |
   |---|---|
   | Requirement | Who asked, in their words: a customer, senior management, or discovered by us |
   | Discover | The person, other products, and questions about the last time something happened. Answers we made up are marked Assumed, with an empty column for the real one |
   | Define | The problem in one line, and the needs in order, each traced to a question or a product |
   | Explore | Two or three ideas, what each gives up, and the pick |
   | Design | Each part of the page, where it leads and the need it answers. Empty, loading, error and no permission |
   | Test | Tasks for a real person, and what happened |
   | Status | What is added and what is pending. The only step that mentions what is built |

3. **The owner approves** the problem, the choice and the flow. Then the one-page brief goes in `docs/research/`.
4. **Design note, build, check.** Walk the flow as each persona.
5. **Close it:** the decision with its reason, the handoff if asked for, and the row in `status.md`.

A model that cannot open the doc works from the brief. If there is no brief, say so before building.

## When Two Good Options Conflict

These settle it. They are a first draft for the owner to change.

1. **Proof over convenience.** If it cannot be shown to an auditor later, it is not finished.
2. **Show who is affected before the action.** Nobody should learn the impact after they confirm.
3. **Worst first.** Lists and dashboards open with what needs attention.
4. **Decide in one place.** The reviewer should not leave the page to find context.
5. **Plain words for employees, exact words for admins.**

## Evidence

Label a claim about users or competitors: **Confirmed** (a real user, a teammate or an official source says so),
**Competitor** (seen in their product or documentation, with a link), **Assumption** (our best guess), or **Sample** (made
up to show a format, and never a reason to build something).
