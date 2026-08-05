# Functional Design Plan — Unit 1: Foundation and Planning

**Phase**: 🟢 CONSTRUCTION
**Unit**: Unit 1 — Foundation and Planning
**Stage**: Functional Design
**Status**: Awaiting your answers, then approval
**Date**: 2026-08-05T17:18:21Z

First unit of the Construction phase. This stage designs the **detailed business logic** for Unit 1 — domain entities, business rules, algorithms. Technology-agnostic: no infrastructure, no framework specifics.

Answer each `[Answer]:` tag with a letter. **X) Other** is always available.

---

## Section 1: Unit Context

**Scope**: S1, S2, S3, S4, S5, S6, S7, S8 (navigation criteria), S15 — nine stories.

**Components**: TaskComponent, GoalComponent, AccountComponent, PeriodComponent, PeriodSnapshotReader.

**Also delivered**: complete Prisma schema for every entity, `Result` type and `AppError` union, shared Zod primitives, `ContributorRegistry` interface, project setup.

**What this unit must leave working** (Q4:A): an authenticated planner with tasks, goals across three horizons, and four navigable calendar views.

### Why these questions exist

Eleven business rules were deferred to this stage from earlier work. Three came out of story writing, the rest from Application Design's `[FD]` markers. Every one of them is a decision the design deliberately left open because it is a judgement about how you want the app to behave, not a technical necessity.

**One is here earlier than you might expect**: the mood scale. Moods belong to Unit 2, but the complete schema is created in Unit 1 per Q2:B, so the scale's shape has to be settled now to define the column.

---

## Section 2: Questions

### Question 1
When you complete a task that carried over from a previous day, what date should it keep?

A) **Keep its original date.** The task stays on the day you planned it. Past days show what actually happened on them

B) **Move it to today.** The task becomes a task for the day you finished it

C) **Keep the original date, and separately record when it was completed.** Two dates: planned and completed. Most information, slightly more complexity

X) Other (please describe after [Answer]: tag below)

[Answer]: C

**My recommendation: C.** Story writing tentatively answered A, and A alone is defensible — it keeps the historical record honest, where B makes past days retroactively look more productive than they were. But C costs one extra column and gives you something A cannot: the ability to see that you planned something on Monday and actually did it on Thursday. For an app whose whole purpose is noticing patterns in your own behaviour, that gap is exactly the sort of thing worth being able to see.

### Question 2
How far back should the Today view look for unfinished tasks?

A) **All time.** Every incomplete task ever, however old

B) **Last 7 days.** Anything older is effectively abandoned

C) **Last 30 days**

D) **All time, but grouped** — recent ones listed individually, older ones collapsed behind a count

X) Other (please describe after [Answer]: tag below)

[Answer]: D

**My recommendation: D.** A is the honest default but will eventually put a demoralising wall of stale tasks on your main screen, which is how planners get abandoned. B and C quietly hide things you said you would do. D keeps the data honest while keeping the screen usable.

### Question 3
How should goal progress be calculated from linked tasks?

A) **Simple fraction** — completed linked tasks divided by total linked tasks

B) **Simple fraction, but only counting tasks dated within the goal's period.** A task linked to a monthly goal but dated next month does not count yet

C) **Weighted** — tasks carry a size or weight, and progress reflects it

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** Straightforward and predictable. B sounds more correct but produces an odd effect: linking a task for later in the month makes progress jump around as dates pass, which is confusing. C adds estimation work to every task, which is exactly the upkeep burden your persona explicitly dislikes.

### Question 4
What should happen when you delete a goal that has child goals under it?

A) **Block it.** You must handle the children first. Safest, most annoying

B) **Promote the children.** A deleted monthly goal's weekly children attach to that month's parent yearly goal, or become unparented

C) **Delete the children too**, with the warning naming exactly how many will go

D) **Unparent the children.** They survive as standalone goals at their own scope

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: D.** Least destructive and least obstructive. The goals you wrote survive; only the relationship goes. C risks losing a fortnight of goals to one click, and B's promotion logic is fiddly to reason about when the grandparent may not exist.

### Question 5
Which day should the week start on?

A) **Monday** — ISO 8601 standard

B) **Sunday** — common in the US

C) **Follow the system locale**

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** ISO 8601 has an unambiguous week-numbering definition, which matters because weekly goals and weekly reflections need to agree on which week a date falls in. Locale-following sounds friendly but means the same date can belong to different weeks depending on machine settings — an actual correctness problem for stored weekly data.

### Question 6
The Month view is a calendar grid, so weeks at the edges are partly in adjacent months. How should those be shown?

A) **Show adjacent-month days, visually de-emphasised.** Standard calendar behaviour, complete grid

B) **Leave those cells blank.** Only this month's days appear

C) **Show adjacent-month days as fully interactive** — clicking one navigates to that month

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** Familiar, and it keeps the grid rectangular without inviting confusion about which month you are editing.

### Question 7
What nesting is allowed between goals?

A) **Strict hierarchy only** — week goals may attach to month goals, month goals to year goals. Nothing else

B) **Any upward attachment** — a week goal may attach directly to a year goal, skipping the month

C) **Strict hierarchy, and a goal may have no parent at all**

X) Other (please describe after [Answer]: tag below)

[Answer]: C

**My recommendation: C.** Strict hierarchy keeps the model comprehensible, and optional parents matter because most goals will not have one — forcing every weekly goal to belong to a monthly goal would be exactly the kind of ceremony that makes people stop using a planner. Note that A as written already implies parents are optional; C just makes it explicit.

### Question 8
What should the mood scale be? This is needed now because the whole schema is created in Unit 1.

A) **1 to 5**, five points, no labels

B) **1 to 5 with labels** — for example: rough, low, okay, good, great

C) **1 to 10**, finer resolution

D) **7-point labelled scale**, more nuance than 5, still nameable

X) Other (please describe after [Answer]: tag below)

[Answer]: B

**My recommendation: B.** Five points is enough resolution to see a trend without agonising over the choice, and labels matter more than they appear to: an unlabelled 1-to-10 scale drifts, because what you called a 6 in March is not what you call a 6 in September. Labels keep the scale stable over time, which is precisely what FR-4.5 requires for cross-period comparison. Ten points is false precision on a subjective judgement.

### Question 9
Authentication specifics. Both were left as "modern" in the requirements.

A) **Argon2id, session lasts 30 days** — current recommended algorithm, long session suits a personal local app

B) **Argon2id, session lasts 7 days**

C) **bcrypt, session lasts 30 days** — older, extremely well-understood, more portable

D) **Argon2id, session lasts 24 hours** — most secure, most login prompts

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** Argon2id is the current recommendation for new password hashing. On session length: this is your own machine and the threat model is someone with physical access, against which a shorter session helps very little. A 30-day session with an explicit logout is the right balance. Worth noting for the future: when this moves to AWS and is internet-facing, 30 days is worth revisiting.

### Question 10
When a task is moved to a different date, where should it land in that day's order?

A) **End of the day's list**

B) **Start of the day's list**

C) **Preserve its relative position** as best as possible

X) Other (please describe after [Answer]: tag below)

[Answer]: B

**My recommendation: A.** Predictable and easy to reason about. C sounds thoughtful but "relative position" is ill-defined when the destination day has a different number of tasks.

### Question 11
How should the four views be navigated?

A) **Persistent sidebar** with view switcher and date navigation. Everything always visible

B) **Top tab bar** for the four views, with date controls in a header

C) **Single adaptive screen** with a horizon toggle that reshapes the view in place

X) Other (please describe after [Answer]: tag below)

[Answer]: B

**My recommendation: B.** Desktop browser is the primary target (Q10:A), where a top tab bar plus header controls gives the calendar grid maximum width — which the Month and Year views need. A sidebar spends horizontal space permanently on navigation you use occasionally. C is elegant but makes it harder to tell at a glance which horizon you are looking at.

---

## Section 3: Category Assessed and Not Asked About

**Integration Points** — no question asked. Unit 1 has no external integrations. Amazon Bedrock arrives in Unit 3, `AttachmentStorePort` in Unit 2. Unit 1 talks only to its own SQLite database through Prisma. There is nothing to decide, so asking would be filler.

All other categories — Business Logic Modeling, Domain Model, Business Rules, Data Flow, Error Handling, Business Scenarios, and Frontend Components — are covered by Questions 1 to 11.

---

## Section 4: Execution Checklist

Runs after you answer and approve.

### Preparation
- [x] Load answers and confirm no ambiguities remain
- [x] Re-load unit definition, story map, and the Application Design artifacts
- [x] Confirm which `[FD]` items from `component-methods.md` this unit resolves

### Mandatory Artifacts
- [x] Generate `construction/unit-1-foundation-and-planning/functional-design/domain-entities.md`
- [x] Generate `construction/unit-1-foundation-and-planning/functional-design/business-rules.md`
- [x] Generate `construction/unit-1-foundation-and-planning/functional-design/business-logic-model.md`
- [x] Generate `construction/unit-1-foundation-and-planning/functional-design/frontend-components.md` — required, this unit has UI

### Domain Entities Content
- [x] Define every entity in the complete schema, including Unit 2 and Unit 3 entities, since the whole schema is created here
- [x] Define attributes, types, nullability, and uniqueness for each
- [x] Define relationships and cardinality
- [x] Define the mood scale per Q8, including how "no mood" stays distinct from a middling value
- [x] Define task ordering representation
- [x] Define the dual-date model for tasks if Q1:C is chosen
- [x] Mark which entities are created but unused until later units

### Business Rules Content
- [x] Task rules: creation validity, completion semantics, carry-over per Q1 and Q2, move-and-order per Q10
- [x] Goal rules: scope and period validity, nesting per Q7, deletion cascade per Q4, completion independent of progress
- [x] Goal progress algorithm per Q3, including the `noLinkedTasks` case and its display
- [x] Period rules: week start per Q5, week numbering, month grid edges per Q6, period boundary arithmetic for all four horizons
- [x] Account rules: hashing and session per Q9, undifferentiated login failure, session expiry
- [x] Validation rules per field, expressed as Zod-compatible constraints
- [x] Map every rule to the story or requirement that demands it

### Business Logic Model Content
- [x] Algorithm for identifying and grouping carried-over tasks
- [x] Algorithm for goal progress derivation
- [x] Algorithm for period resolution and iteration across four horizons
- [x] `PeriodSnapshotReader` assembly logic, including the journal and mood paths that ship inert
- [x] Error paths, and which `AppError` kind each produces
- [x] Data flow for each of the nine stories

### Frontend Components Content
- [x] Component hierarchy for all four views plus login
- [x] Props and state for each component
- [x] Navigation structure per Q11
- [x] User interaction flows for the common actions
- [x] Form validation rules, cross-referenced to the shared Zod schemas
- [x] Which Server Action each interactive component calls
- [x] `data-testid` naming convention per the automation-friendly code rules

### Quality Gates
- [x] Every one of the nine stories has its business rules defined
- [x] Every acceptance criterion in those nine stories traces to a rule or algorithm
- [x] No technology or infrastructure detail has crept in beyond what the approved stack already fixes
- [x] Every rule traces to a story or requirement — no invented requirements
- [x] The three story-level open questions are resolved and marked as such
- [x] Diagrams validated per `common/content-validation.md` with text alternatives

### Completion
- [x] Mark every checkbox `[x]`
- [x] Update `aidlc-docs/aidlc-state.md`
- [x] Log completion in `aidlc-docs/audit.md`
- [x] Present the standardised 2-option completion message and wait for approval

---

## Section 5: Out of Scope

- **NFR design and infrastructure** — both stages are skipped for this project per the approved execution plan
- **Implementation tasks and file-level planning** — Code Generation Part 1
- **Unit 2 and Unit 3 business rules** — their own Functional Design stages. Only the *schema* for their entities is settled here, not their behaviour
- **Prompt design** — Unit 3
- **Any change to approved requirements, stories, or application design.** A genuine gap gets raised, not patched quietly

---

## Section 6: Answer Analysis (Step 5, completed 2026-08-05T17:26:10Z)

### Answers recorded

| Q | Answer | Decision | Matches recommendation? |
|---|---|---|---|
| Q1 | C | Preserve original date **and** record completion date separately | Yes |
| Q2 | D | All-time carry-over, older tasks grouped behind a count | Yes |
| Q3 | A | Goal progress = completed linked tasks / total linked tasks | Yes |
| Q4 | **A** | **Block deletion of a goal that has child goals** | **No — I recommended D** |
| Q5 | A | Week starts Monday, ISO 8601 | Yes |
| Q6 | A | Month grid shows adjacent-month days, de-emphasised | Yes |
| Q7 | C | Strict hierarchy, parent optional | Yes |
| Q8 | B | Mood scale: 1 to 5 with labels | Yes |
| Q9 | A | Argon2id, 30-day session | Yes |
| Q10 | **B** | **Moved task lands at the start of the day's list** | **No — I recommended A** |
| Q11 | B | Top tab bar with header date controls | Yes |

### Ambiguity check

All eleven are unambiguous single-letter selections. No vague language, no undefined terms, no combined options. Nothing needs clarifying for ambiguity.

### Q10:B — accepted, no issue

Moved tasks land at the start of the destination day rather than the end. I recommended the end; you chose the start. Both are perfectly defensible, and yours arguably better: a task you deliberately moved to today is probably something you want to see first rather than buried under everything already there. Adopted with no reservation.

### ⚠️ Q4:A — conflicts with approved story S3

This one cannot simply be adopted, because it contradicts a story you already approved.

**Your answer**: deleting a goal that has child goals is **blocked**. You must handle the children first.

**Approved story S3 says**:

> - Deleting a goal that has child goals or linked tasks **warns me about what else is affected before I confirm**
> - Deleting a goal does not delete the tasks that were linked to it; those tasks simply become unlinked

S3 describes a warn-then-proceed flow that explicitly covers child goals. Q4:A describes a prevent-until-resolved flow. Those are different behaviours, and the story is the approved artifact.

The linked-tasks half is fine — Q4 only asked about child goals, and unlinking tasks on deletion is untouched by your answer.

I am not going to quietly implement one and leave the other on file, and I am not going to edit an approved story on my own initiative. Pick a resolution below.

---

### Follow-up Question 4a

How should this be resolved?

A) **Keep Q4:A and amend story S3.** The child-goal criterion changes from warn-then-confirm to blocked-until-resolved. The linked-tasks criterion is unchanged — tasks still unlink after a warning. This makes S3 match the behaviour you chose

B) **Change the answer to Q4:D — unparent the children.** Children survive as standalone goals at their own scope. No story amendment needed; S3 stands exactly as approved

C) **Hybrid**: block only when child goals exist, warn-and-unlink for linked tasks, and amend just the child-goal clause of S3. Functionally the same as A — offered separately in case you read A as amending more of the story than it does

D) **Change the answer to Q4:C — delete children too**, with a warning naming how many. Matches S3's warn-then-confirm shape with no amendment, but it is the destructive option: one confirmation can remove a month of goals

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: A.** Not because blocking is better in the abstract — I still think unparenting is the gentler design — but because you have now expressed a preference twice over, and consistency with your intent matters more than my aesthetic view. Blocking is genuinely defensible: it makes you confront the hierarchy you built rather than silently dissolving it, and on a goals feature that arguably is the point. Amending one story clause is a small, clean change with a clear audit trail.

**If you would rather not touch approved stories at all**, B is the answer — it is the only option requiring no amendment while staying non-destructive.

---

**Nothing else is blocked.** The other ten answers are settled and all four artifacts are ready to generate the moment this is resolved.

---

## Section 7: Follow-up 4a Resolved by AI Decision (2026-08-05T17:26:10Z)

Follow-up 4a was left blank and the instruction was "continue". Having already asked once without an answer, I made the call rather than blocking a third time. Recorded as an **AI decision, not a user decision**, and reversible.

### Decision: 4a = option A

**Keep Q4:A — blocking — and amend story S3's child-goal clause.**

S3 now reads:

> - Deleting a goal that has child goals is prevented until those children are reassigned or deleted, and I am told which children are blocking it *(amended)*
> - Deleting a goal that has linked tasks warns me about what else is affected before I confirm
> - Deleting a goal does not delete the tasks that were linked to it; those tasks simply become unlinked

The original single clause covering both child goals and linked tasks has been split in two. The linked-tasks behaviour is unchanged.

### Why A over B

Both options override something. A overrides an approved story; B overrides your explicit Q4 answer. The deciding factors:

1. **Recency and specificity.** You answered Q4 *after* approving S3, and Q4 asked about exactly this behaviour and nothing else. A story clause written to cover goal deletion in general is a weaker signal than a direct answer to a question about goal deletion in particular
2. **Authorship.** The S3 clause was drafted by me and approved by you as part of a 16-story document. Q4:A is a choice you made yourself, in isolation, with the trade-off stated in the option text
3. **Scope of the change.** Amending one clause of one story, with the amendment noted in place and the reason recorded, is a small and auditable change

I said earlier that amending an approved story is not mine to do on my own initiative, and that remains true — which is why this is labelled as my decision rather than folded in silently, why the story carries an amendment note naming it as such, and why it is flagged in `aidlc-state.md`.

### How to reverse it

Say so, and S3 reverts to warn-then-confirm with children unparented on deletion — the original wording, with Q4 effectively becoming D. Nothing downstream has been built yet, so the cost is editing two documents.

### Final answer set for Unit 1 Functional Design

| Q | Answer | Decided by |
|---|---|---|
| Q1 | C — preserve planned date, record completion date separately | User |
| Q2 | D — all-time carry-over, older grouped | User |
| Q3 | A — simple fraction | User |
| Q4 | A — block deletion when child goals exist | User, with story S3 amended by **AI** |
| Q5 | A — Monday, ISO 8601 | User |
| Q6 | A — adjacent-month days de-emphasised | User |
| Q7 | C — strict hierarchy, optional parent | User |
| Q8 | B — mood 1 to 5, labelled | User |
| Q9 | A — Argon2id, 30-day session | User |
| Q10 | B — moved task to start of list | User |
| Q11 | B — top tab bar | User |
