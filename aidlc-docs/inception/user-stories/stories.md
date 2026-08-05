# User Stories — Daily Planner Application

**Stage**: INCEPTION — User Stories, Part 2 (Generation)
**Approach**: Epic-Based, epics aligned to domains (Q1:A)
**Granularity**: Coarse — each story is a whole capability (Q2:A)
**Format**: Classic Agile (Q3:A)
**Acceptance criteria**: Hybrid — Given/When/Then where behaviour is complex, bullet checklists for straightforward CRUD (Q4:C)
**Persona**: Jane, the Owner. See `personas.md`
**Prioritisation**: None, per Q7:A. Sequencing is decided in Workflow Planning
**Traceability**: Requirement IDs not cited per Q8:C. Coverage verified internally — see the closing note

**16 stories across 5 epics.** Marginally above the 12 to 15 guide from Q2:A; the extra story exists because splitting reflection failure handling out from reflection generation kept both readable.

---

# Epic A — Planning

The daily task list and the goal hierarchy above it. Mostly well-understood CRUD, with two exceptions that carry real behavioural weight: how unfinished work surfaces, and how goal progress is derived.

## S1 — Manage my daily tasks

**As** Jane,
**I want** to create, edit, complete, reorder, and move the tasks on any given day,
**so that** I have a single reliable list of what I intend to do.

### Acceptance criteria

- I can add a task to a specific date with a title, and optionally longer notes
- I can mark a task complete, and mark it incomplete again if I was premature
- I can edit a task's title and notes after creating it
- I can delete a task
- I can reorder tasks within a day, and the order persists
- I can move a task to a different date without recreating it
- A task always belongs to exactly one date
- Task titles cannot be empty; attempting to save an empty title is prevented with a clear message

**INVEST note**: deliberately fails **Small**. This is one capability covering six operations, per the coarse granularity choice. Splitting it would produce six near-identical CRUD stories with no added clarity.

---

## S2 — See what I did not finish

**As** Jane,
**I want** unfinished tasks from previous days to stay visible rather than silently disappearing into the past,
**so that** work I still intend to do does not get lost simply because a date rolled over.

### Acceptance criteria

**Given** I have incomplete tasks dated before today
**When** I open the Today view
**Then** those tasks are shown in a section distinct from today's own tasks, labelled with the date they were originally set

**Given** an incomplete task from a previous day is shown on Today
**When** I mark it complete
**Then** it is recorded as completed, and its original date is preserved rather than being rewritten to today

**Given** an incomplete task from a previous day is shown on Today
**When** I choose to move it to today
**Then** its date changes to today and it leaves the carried-over section

**Given** I have no incomplete tasks from previous days
**When** I open the Today view
**Then** no carried-over section is displayed at all, rather than an empty one

**Given** a task from a previous day was completed on time
**When** I open the Today view
**Then** it does not appear in the carried-over section

---

## S3 — Manage goals across week, month, and year

**As** Jane,
**I want** to keep goals at weekly, monthly, and yearly scope and relate them to each other,
**so that** my daily tasks sit under something I actually care about rather than floating free.

### Acceptance criteria

- I can create a goal at week, month, or year scope, with a title, optional description, and the period it belongs to
- I can edit a goal's title and description
- I can mark a goal complete, and reopen it
- I can delete a goal
- I can associate a weekly goal with a monthly goal, and a monthly goal with a yearly goal
- Deleting a goal that has child goals is prevented until those children are reassigned or deleted, and I am told which children are blocking it *(amended — see note below)*
- Deleting a goal that has linked tasks warns me about what else is affected before I confirm
- Deleting a goal does not delete the tasks that were linked to it; those tasks simply become unlinked
- A goal belongs to exactly one period at exactly one scope

**INVEST note**: deliberately fails **Small**, same reasoning as S1.

**Amendment 2026-08-05T17:26:10Z** — the child-goal deletion criterion was changed from warn-then-confirm to prevent-until-resolved.

*Reason*: Unit 1 Functional Design question Q4 asked specifically what should happen when deleting a goal with child goals, and the answer was "block it — you must handle the children first". That contradicted this story's original warn-then-confirm wording. Follow-up 4a offered four resolutions and was left unanswered with the instruction "continue", so the amendment was made by **AI decision, not user decision**, choosing to honour the more recent and more specific Q4 answer over the earlier story clause. The linked-tasks criterion was split out and left unchanged. Reversible — say so and this reverts to warn-then-confirm with children unparented. Recorded in `aidlc-docs/construction/plans/unit-1-foundation-and-planning-functional-design-plan.md` Section 7 and in `audit.md`.

---

## S4 — Connect my tasks to my goals and see real progress

**As** Jane,
**I want** to link daily tasks to a goal and see progress that comes from the tasks themselves,
**so that** goal progress reflects what I have actually done rather than what I felt like claiming.

### Acceptance criteria

**Given** I am editing a task
**When** I link it to a weekly, monthly, or yearly goal
**Then** the task appears in that goal's list of linked tasks

**Given** a goal has linked tasks, some complete and some not
**When** I view the goal
**Then** its progress is shown as a proportion derived from the completion state of those linked tasks

**Given** a goal has linked tasks
**When** I try to set its progress directly
**Then** I cannot — progress is derived only, never manually entered

**Given** a goal has no linked tasks at all
**When** I view the goal
**Then** it shows an explicit "no linked tasks" state rather than zero percent, because zero would falsely imply work exists and none is done

**Given** a goal has no linked tasks
**When** I mark the goal complete manually
**Then** it is accepted — completion is a separate act from derived progress, so a goal achieved by means outside the task list can still be closed

**Given** a task is linked to a goal
**When** I delete that task
**Then** the goal's derived progress recalculates immediately to reflect the remaining tasks

---

# Epic B — Views and Navigation

Four time horizons plus the ability to move around them and find things. Straightforward presentation once the underlying model is settled, which is why these are bullet criteria.

## S5 — See today at a glance

**As** Jane,
**I want** one screen showing everything about today,
**so that** my morning planning and evening review both have a single place to start.

### Acceptance criteria

- The Today view shows today's tasks with their completion state
- It shows today's journal entries
- It shows today's reflection if one exists, or an obvious way to generate one if not
- It shows the goals in scope for the current week, for context
- It shows unfinished tasks carried over from previous days, per S2
- Adding a task and completing a task are both possible directly from this view without navigating elsewhere
- The view defaults to the actual current date whenever opened fresh

---

## S6 — See my week

**As** Jane,
**I want** a week view showing all seven days together,
**so that** I can see how the week is shaped rather than only the day I am standing in.

### Acceptance criteria

- The Week view shows the seven days of the week with each day's task count and how many are complete
- It shows the goals set for that week
- It shows the week's reflection if one exists
- I can click into any day to open its Today-style detail
- The current day is visually distinguished from the others
- The view makes clear which week is being shown, by date range

---

## S7 — See my month and my year

**As** Jane,
**I want** month and year views,
**so that** the monthly and yearly goals I set and the reflections I generate at those horizons have somewhere to live.

### Acceptance criteria

- The Month view shows a calendar of the month, indicating per day whether tasks were completed and what the mood was
- The Month view shows that month's goals and that month's reflection if one exists
- The Year view shows the year's goals, a month-by-month roll-up, and the year's reflection if one exists
- Days with no data are visually distinct from days with data, without cluttering the display
- Both views make clear which period is being shown

---

## S8 — Navigate anywhere and find my past writing

**As** Jane,
**I want** to move to any period and search what I have written,
**so that** the app is a record I can actually interrogate rather than just a rolling present.

### Acceptance criteria

- I can move to the previous or next period from any of the four views
- I can jump to a specific date or period directly
- I can return to today from anywhere in one action
- I can search journal entries by their text content
- I can filter journal entries by tag
- Search results show enough context to identify the entry, and link through to it
- Searching something with no matches gives a clear empty result, not a blank screen

---

# Epic C — Journalling

Content authoring. Where Jane writes things she would not want anyone else to read.

## S9 — Write about how my day went

**As** Jane,
**I want** to write multiple short entries a day in markdown, with tags,
**so that** I can record how things actually felt while it is still fresh.

### Acceptance criteria

- I can create more than one entry on the same day, each with its own timestamp
- I can write in markdown, and see it rendered when displayed
- I can add free-form tags to an entry, and reuse tags I have used before
- I can edit an entry after saving it
- I can delete an entry, with confirmation
- Rendered markdown is sanitised, so content in an entry can never execute as script when displayed
- An entry's timestamp reflects when it was written, and remains stable when the entry is later edited

**INVEST note**: deliberately fails **Small**, same reasoning as S1.

---

## S10 — Record how I felt

**As** Jane,
**I want** to attach an explicit mood rating to an entry,
**so that** how I felt becomes something the app can compare across time rather than only prose I have to reread.

### Acceptance criteria

**Given** I am writing or editing an entry
**When** I set a mood rating
**Then** it is recorded from a fixed ordinal scale, the same scale for every entry

**Given** entries exist across many months
**When** their moods are compared
**Then** the comparison is meaningful, because the scale has not changed between them

**Given** I am writing an entry
**When** I choose not to set a mood
**Then** the entry saves without one, and is treated as having no mood rather than a neutral or middling one

**Given** a day has several entries with different moods
**When** that day is shown in the Month view
**Then** the day's mood indication is derived by a single documented rule, applied consistently

---

## S11 — Attach files to an entry

**As** Jane,
**I want** to attach files and images to a journal entry,
**so that** a photo or document that belongs to a memory sits with the writing about it.

### Acceptance criteria

- I can attach one or more files to an entry
- Any file type is accepted, up to 25MB per file
- A file over 25MB is rejected with a message naming the actual limit
- Image attachments display as inline previews within the entry
- Non-image attachments display as download links showing the original filename
- Attachments are served as downloads and are never rendered or executed by the app
- I can delete an attachment from an entry without deleting the entry
- Deleting an entry also removes its attachments, leaving nothing orphaned

**INVEST note**: deliberately fails **Small**, same reasoning as S1.

---

# Epic D — Reflection

The novel part of the application, and the reason it is worth building. These stories carry the most detail because this is where an implementation is most likely to guess wrong, and because AI output has no correctness oracle (requirements R-5).

## S12 — Get a reflection on any period

**As** Jane,
**I want** to ask for a reflection covering a day, week, month, or year,
**so that** I get an outside read on the relationship between what I did and how I felt.

### Acceptance criteria

**Given** I am viewing any of the four periods
**When** I ask for a reflection
**Then** one is generated for that specific period, on demand — the app never generates one on its own

**Given** a reflection is being generated
**When** the model is assembling its input
**Then** that input includes the period's tasks and their completion state, its goals, its journal entry text, and its mood ratings

**Given** a reflection has been generated
**When** I read it
**Then** it contains three clearly separated sections: a summary of the period, patterns observed, and suggested adjustments for the next period

**Given** the period contains both mood ratings and task completion data
**When** patterns are produced
**Then** they explicitly consider the relationship between the two, because that connection is the reason the feature exists

**Given** generation is in progress
**When** I am waiting
**Then** progress is visible and I can still use the rest of the app

---

## S13 — Keep, revise, or discard a reflection

**As** Jane,
**I want** reflections saved with the period they describe, and to be able to regenerate, edit, or delete them,
**so that** they become part of my record and I stay in control of what that record says.

### Acceptance criteria

**Given** a reflection has been generated
**When** generation completes
**Then** it is saved against the period it describes and is there when I return to that period later

**Given** a saved reflection exists
**When** I view it
**Then** I can see which model produced it and when

**Given** a saved reflection I have not touched
**When** I regenerate it
**Then** it is replaced with the new one

**Given** a reflection I have edited myself
**When** I ask to regenerate it
**Then** I am warned that my edits will be lost and must confirm before anything is overwritten — my own words are never silently discarded

**Given** a saved reflection
**When** I edit its text
**Then** my version is saved and the reflection is marked as edited, distinguishing it from untouched model output

**Given** a saved reflection
**When** I delete it
**Then** it is removed after confirmation, and the period returns to offering generation afresh

---

## S14 — Understand it when a reflection cannot be produced

**As** Jane,
**I want** clear, honest behaviour when a reflection cannot be generated,
**so that** I am never shown invented content and never left staring at a broken screen.

### Acceptance criteria

**Given** a period with no tasks, no goals, and no journal entries
**When** I ask for a reflection
**Then** I am told there is nothing to reflect on, and no reflection is generated or saved — the app does not invent a period I did not live

**Given** the AI service is unreachable or returns an error
**When** I ask for a reflection
**Then** I see a clear message explaining generation failed and that I can retry

**Given** a reflection already exists for the period
**When** I regenerate it and the attempt fails
**Then** the existing reflection is left completely intact

**Given** generation is taking longer than the configured timeout
**When** the timeout is reached
**Then** the attempt is abandoned cleanly with a message saying so, rather than hanging indefinitely

**Given** a generation attempt failed
**When** I look at the period afterwards
**Then** no partial or truncated reflection has been saved

---

# Epic E — Account and Data

## S15 — Keep my journal private

**As** Jane,
**I want** the app to require a login before showing anything,
**so that** writing I would not want read by anyone else is not sitting open on my machine.

### Acceptance criteria

- No task, goal, entry, or reflection is reachable without logging in first
- There is a single account; no registration flow and no email-based password reset
- My password is stored using a modern password hashing algorithm, never in plain text
- I can log out deliberately
- My session expires after a period of inactivity and I must log in again
- A failed login gives a message that does not reveal whether the username or the password was the problem

**INVEST note**: deliberately fails **Small**, same reasoning as S1.

---

## S16 — Take my data out, or erase it entirely

**As** Jane,
**I want** to export everything and to be able to delete everything,
**so that** years of personal writing are never trapped in this application and never beyond my power to remove.

### Acceptance criteria

**Given** I have data in the app
**When** I export it
**Then** I receive my tasks, goals, journal entries, mood ratings, reflections, and attachments in a documented, machine-readable format

**Given** I have exported my data
**When** I inspect the export
**Then** it is complete enough to reconstruct my record elsewhere without needing this application

**Given** I choose to delete all my data
**When** I confirm the action
**Then** everything is genuinely removed, not flagged as hidden — including attachment files on disk

**Given** I choose to delete all my data
**When** I am asked to confirm
**Then** the confirmation makes the irreversibility explicit before I can proceed

---

# Coverage Verification

Per Q8:C no requirement IDs are cited in the stories themselves and no coverage table is published. Coverage was still verified internally, as agreed when that answer was analysed.

**Result: all 48 functional requirements in `requirements.md` are covered by at least one story.** No requirement is left without a home.

**Correction to an earlier statement**: I previously said there were 41 functional requirements, in the story plan, the user stories assessment, and the audit log. The actual count is 48 — seven in FR-1, five in FR-2, six in FR-3, seven in FR-4, six in FR-5, ten in FR-6, four in FR-7, three in FR-8. The earlier figure was an addition error on my part, not a change to the requirements. Those three files have been corrected.

**Requirements deliberately not turned into stories**: none. All 48 are functional and user-visible. The non-functional requirements are excluded by Q6:A, which confined stories to user-visible behaviour, with one exception worth naming: FR-6.9's clean-failure behaviour is user-visible and so appears in S14, even though its cause is technical.

# INVEST Summary

| Criterion | Status |
|---|---|
| **Independent** | Met, with two known couplings: S2 depends on tasks existing (S1), and S5 surfaces S2's carried-over behaviour. Both are natural sequencing, not hidden entanglement |
| **Negotiable** | Met. Stories describe outcomes, not implementations. No story names a framework, table, or component |
| **Valuable** | Met. Every story delivers something Jane can perceive |
| **Estimable** | Met. Scope is bounded in each case |
| **Small** | **Deliberately not met** for S1, S3, S9, S11, and S15. Each covers a full capability rather than a single interaction, which is the direct consequence of the coarse granularity chosen in Q2:A. Each is annotated in place. The detail that finer stories would have carried in their titles lives in the acceptance criteria instead |
| **Testable** | Met. Every criterion is observable. The one inherent limit, recorded as R-5 in the requirements, is that reflection *quality* cannot be asserted — so S12 to S14 test structure, inputs, persistence, and failure behaviour, never whether an insight is any good |

# Open Questions Raised by Story Writing

Three behavioural details surfaced while writing acceptance criteria that the requirements did not settle. Each has been given a defensible answer in the criteria above rather than left blank, but each is a genuine design decision that Functional Design should confirm.

1. **Completing a carried-over task preserves its original date** (S2). The alternative is rewriting the date to today. Preserving it keeps the historical record honest; rewriting would make past days look more complete than they were.
2. **A goal with no linked tasks shows "no linked tasks" rather than 0%** (S4), and can still be completed manually. Zero percent would imply work exists and none is done, which is a different and false statement.
3. **A day with several entries at different moods needs one rule to derive the day's mood indicator** for the Month view (S10). The criterion requires a single documented rule applied consistently; which rule — latest entry, mean, or most extreme — is left to Functional Design.
