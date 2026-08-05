# Unit 1 Exit Criteria Check

**Step 33 of the code generation plan.** Every exit criterion from `unit-of-work.md`, walked and recorded. A build that compiles is not evidence a unit works, which is why this exists as a separate step.

## Criteria from `unit-of-work.md`

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | `npm run build` succeeds | ✅ Pass | Compiled in 1604ms; 7 routes emitted |
| 2 | Application starts and requires login before any content route is reachable | ✅ Pass | Smoke test: `/today`, `/week`, `/month`, `/year`, `/` all return 307 to `/login` with no session |
| 3 | A task can be created, edited, completed, reordered, moved, deleted | ✅ Pass | `task-component.test.ts` and `task-repository.test.ts` cover all six; creation and completion also verified through the running app |
| 4 | Incomplete tasks from previous days appear distinctly on Today | ✅ Pass | Authenticated test: recent carry-over listed individually with its original planned date; older grouped behind "1 older task" |
| 5 | Goals can be created at week, month, and year scope and nested upward | ✅ Pass | `goal-component.test.ts`: week→month and month→year accepted; week→year and a parent on a year goal both rejected |
| 6 | A task can be linked to a goal, and goal progress derives from linked task completion | ✅ Pass | `goal-component.test.ts` asserts `{ completed: 1, total: 2, fraction: 0.5 }`; authenticated test shows a derived count rendered |
| 7 | A goal with no linked tasks reports `noLinkedTasks`, not zero | ✅ Pass | `goal-component.test.ts` asserts the variant and the absence of a `fraction` property; authenticated test confirms "No linked tasks" renders and no progress bar appears |
| 8 | All four views render and navigate to arbitrary periods | ✅ Pass | Authenticated test: all four return 200; `/today?date=2026-01-01` renders "1 January 2026" |
| 9 | Unit tests pass, **including tests covering `PeriodSnapshotReader`'s journal read paths against seeded data** | ✅ Pass | 104 tests passing. `period-snapshot-reader.test.ts` seeds `Entry` rows directly and asserts grouping, per-date mood derivation, null-mood handling, and `isEmpty` including the entry-only case |
| 10 | No secrets committed; `.env` git-ignored | ✅ Pass | `.gitignore` excludes `.env`, `*.db`, `attachments/`, `data/`, `src/generated/`. `.env.example` contains no values |

**10 of 10 criteria pass.**

## Story completion

| Story | Status | Note |
|---|---|---|
| S1 Manage my daily tasks | ✅ Complete | |
| S2 See what I did not finish | ✅ Complete | |
| S3 Manage goals across week, month, year | ✅ Complete | Including the amended blocking deletion behaviour |
| S4 Connect tasks to goals and see real progress | ✅ Complete | |
| S5 See today at a glance | ✅ Complete | Journal and reflection panels are placeholders by design |
| S6 See my week | ✅ Complete | |
| S7 See my month and my year | ✅ Complete | Mood indication renders but stays empty until Unit 2 |
| S8 Navigate anywhere and find my past writing | ⚠️ **Partial by design** | Navigation criteria complete. The four **search** criteria are Unit 2's, per the recorded Conflict C resolution |
| S15 Keep my journal private | ✅ Complete | |

S8's partial state is the documented outcome of Conflict C, not an oversight. `unit-of-work-story-map.md` records it and Unit 2's exit criteria include completing it.

## Acceptance criteria not directly verified

Stated plainly rather than implied as covered:

| Criterion | Why not verified | Risk |
|---|---|---|
| Drag-to-reorder | No browser automation in this build. The keyboard alternative (move up/down) **is** covered, and both call the same action with the complete ordered set | Low — the underlying reorder is tested at three layers |
| Focus trapping in dialogs | Requires a real browser | Low |
| Confirmation dialog for goal deletion with linked tasks | The `NeedsConfirmation` path is asserted at the domain and action layer; the dialog itself was not driven through a browser | Low |
| Session expiry after 30 days of inactivity | Would need clock manipulation across a long window. The sliding-window logic is unit-tested via injected `now` | Low |
| Accessibility conformance | Requires manual testing with assistive technology and expert review, per NFR-5.2. Semantic markup, labels, keyboard operability, and focus indicators are implemented; conformance is **not claimed** | Acknowledged |

## Rules verified by test

All 38 business rules are implemented. Those with direct assertions:

- **TR-1** empty title rejected · **TR-2** append ordering · **TR-3/TR-4** completion never rewrites the planned date · **TR-5/TR-8** carry-over query excludes completed past tasks · **TR-6** recent/older split with count · **TR-7** panel absent when empty · **TR-9** partial reorder rejected, nothing changed · **TR-10** moved task lands at position 0 · **TR-12** position gap closed
- **GR-2** normalisation on save, idempotent · **GR-3** illegal nesting rejected · **GR-4** self-parenting rejected · **GR-5** deletion blocked with children named, blocked even when confirmed · **GR-6** tasks unlinked not deleted · **GR-7** all linked tasks count · **GR-8** `noLinkedTasks` distinct from zero · **GR-9** no write path for progress exists · **GR-10** completion independent of progress
- **PR-1** Monday-start ISO weeks, Sunday belongs to the prior Monday · **PR-2** inclusive boundaries · **PR-4** complete month rows with adjacent-month days · **PR-6** default to today
- **AR-1** no content without a session, verified against the running server · **AR-2** Argon2id · **AR-3** undifferentiated login failure · **AR-4** sliding expiry
- **XR-3** date-only round-tripping under a non-UTC host

## Outstanding items carried forward

| Item | Owner |
|---|---|
| Story S8 search criteria | Unit 2 |
| Journal, mood, attachment behaviour | Unit 2 |
| Bedrock reflections, export, erasure | Unit 3 |
| Day-mood rule (latest-wins) is inert and still cheap to change | Unit 2 review |
| Accepted risk R-1 (unrestricted upload) revisit | Before the AWS move |
| Session length revisit | Before the AWS move |
| PostgreSQL swap should be exercised, not assumed | Before the AWS move |
| Next.js 16 deprecation: `middleware` is being renamed to `proxy` | Housekeeping; a codemod exists |

## Conclusion

Unit 1 meets all 10 exit criteria. Eight of its nine stories are complete, and the ninth is partial by a documented and approved decision.

The application runs, requires authentication, and does what Unit 1 promised: an authenticated planner with tasks, a three-level goal hierarchy with derived progress, four navigable views, and honest handling of unfinished work.
