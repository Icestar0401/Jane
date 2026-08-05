# Business Rules — Unit 1: Foundation and Planning

**Phase**: 🟢 CONSTRUCTION
**Unit**: Unit 1 — Foundation and Planning
**Stage**: Functional Design
**Date**: 2026-08-05T17:26:10Z

Every rule traces to a story or requirement. Nothing here is invented.

---

## Task Rules

### TR-1 — Creation
| | |
|---|---|
| **Rule** | A task requires a non-empty title after trimming, and a valid `plannedDate` |
| **On violation** | `ValidationFailed`. Task not created |
| **Traces to** | S1, FR-1.1 |

### TR-2 — New task position
| | |
|---|---|
| **Rule** | A new task is appended: `position` = the count of existing tasks on that date |
| **Traces to** | S1, FR-1.4 |

### TR-3 — Completion
| | |
|---|---|
| **Rule** | Completing sets `completedAt` to now. Un-completing sets it to null. `plannedDate` is **never** modified by either |
| **Traces to** | S1, S2, FR-1.2, Q1:C |

### TR-4 — Planned date is preserved on completion
| | |
|---|---|
| **Rule** | Completing a task whose `plannedDate` is in the past leaves `plannedDate` untouched. `completedAt` records when it was actually finished |
| **Why** | Rewriting the date would make past days retroactively look more productive than they were. Keeping both makes the plan-versus-actual gap visible, which is the point of Q1:C |
| **Traces to** | S2, Q1:C |

### TR-5 — Carry-over identification
| | |
|---|---|
| **Rule** | A task is carried over when `completedAt IS NULL AND plannedDate < today`. Derived on read, never stored |
| **Why derived** | A stored flag would need recomputing at every midnight boundary and would be wrong until it ran |
| **Traces to** | S2, FR-1.7 |

### TR-6 — Carry-over grouping
| | |
|---|---|
| **Rule** | Carried-over tasks within the last 7 days are listed individually. Older ones are collapsed into a single expandable group showing a count. No task is ever hidden entirely |
| **Rationale** | Unbounded lists of stale tasks on the main screen are a known way planners get abandoned; fixed cutoffs quietly hide commitments. Grouping keeps data honest and the screen usable |
| **Threshold** | 7 days, defined as a named constant rather than a literal, so it can be tuned without hunting through code |
| **Traces to** | S2, Q2:D |

### TR-7 — No carry-over section when empty
| | |
|---|---|
| **Rule** | When no carried-over tasks exist, the section is absent, not rendered empty |
| **Traces to** | S2 acceptance criteria |

### TR-8 — Completed past tasks do not carry over
| | |
|---|---|
| **Rule** | A task with a past `plannedDate` and a non-null `completedAt` never appears as carried over, regardless of when it was completed |
| **Traces to** | S2 acceptance criteria |

### TR-9 — Reordering
| | |
|---|---|
| **Rule** | Reordering accepts the complete ordered set of task identifiers for that date. Positions are rewritten contiguously from zero |
| **On violation** | If the supplied set does not exactly match the tasks on that date, `ValidationFailed` and no change is made |
| **Why the whole set** | A partial reorder leaves ambiguity about the unnamed tasks' positions |
| **Traces to** | S1, FR-1.4 |

### TR-10 — Moving to another date
| | |
|---|---|
| **Rule** | A moved task takes `position` 0 on the destination date. Existing tasks there shift up by one. The source date's positions close their gap |
| **Rationale** | A task deliberately moved to a day is probably wanted first, not buried under what is already there |
| **Traces to** | S1, FR-1.5, Q10:B |

### TR-11 — Goal linking
| | |
|---|---|
| **Rule** | A task links to at most one goal, of any scope. Setting `goalId` to null unlinks it. Any scope is permitted — a daily task may link directly to a yearly goal |
| **Traces to** | S4, FR-1.6 |

### TR-12 — Deletion
| | |
|---|---|
| **Rule** | Deleting a task closes the position gap on its date and recalculates any linked goal's derived progress on next read |
| **Traces to** | S1, S4 |

---

## Goal Rules

### GR-1 — Creation
| | |
|---|---|
| **Rule** | A goal requires a non-empty trimmed title, a scope of `week`, `month`, or `year`, and a `periodStart` normalised to that scope |
| **Traces to** | S3, FR-2.1 |

### GR-2 — Period normalisation
| | |
|---|---|
| **Rule** | `periodStart` is normalised on save: `week` to the Monday of that ISO week, `month` to the 1st, `year` to 1 January |
| **Why** | Makes period matching an equality test and guarantees a goal belongs to exactly one period |
| **Traces to** | S3 acceptance criteria, Q5:A |

### GR-3 — Nesting hierarchy
| | |
|---|---|
| **Rule** | A `week` goal may parent to a `month` goal. A `month` goal may parent to a `year` goal. No other pairing is permitted. Parent is always optional |
| **On violation** | `ValidationFailed` naming the attempted pairing |
| **Why optional** | Requiring every weekly goal to belong to a monthly goal is the sort of ceremony that stops people using a planner |
| **Traces to** | S3, FR-2.4, Q7:C |

### GR-4 — Cycle prevention
| | |
|---|---|
| **Rule** | A goal may not be its own ancestor |
| **Note** | GR-3's strict scope ordering makes cycles structurally impossible, since scopes only ascend. The check exists as a defensive assertion, and a violation indicates a bug rather than bad user input — so it throws rather than returning a `Result` |
| **Traces to** | S3 |

### GR-5 — Deletion blocked by child goals ⚠️ amended
| | |
|---|---|
| **Rule** | Deleting a goal that has child goals is **prevented**. The error names the blocking children. The user must reassign or delete them first |
| **On violation** | `ValidationFailed` listing the child goals |
| **Traces to** | S3 *as amended*, Q4:A |
| **Provenance** | Q4:A chose blocking. The original S3 clause said warn-then-confirm. Follow-up 4a was unanswered, so the story was amended **by AI decision** to match Q4:A. Reversible — see the amendment note in `stories.md` |

### GR-6 — Deletion with linked tasks
| | |
|---|---|
| **Rule** | Deleting a goal with linked tasks warns, naming the count, then on confirmation unlinks them. Tasks are **never** deleted |
| **Traces to** | S3 acceptance criteria, FR-2.3 |

### GR-7 — Progress derivation
| | |
|---|---|
| **Rule** | Progress = count of linked tasks with non-null `completedAt`, divided by total linked tasks. All linked tasks count regardless of their `plannedDate` |
| **Why all tasks** | Filtering to the goal's period makes progress jump around as dates pass, which is confusing |
| **Traces to** | S4, FR-2.3, Q3:A |

### GR-8 — No linked tasks
| | |
|---|---|
| **Rule** | A goal with zero linked tasks reports `noLinkedTasks`, a state distinct from zero percent |
| **Why** | Zero percent asserts that work exists and none is done. "No linked tasks" asserts that no work has been attached. Different statements |
| **Display** | "No linked tasks" — never a 0% bar |
| **Traces to** | S4 acceptance criteria, requirements FR-2.3 |

### GR-9 — Progress cannot be set
| | |
|---|---|
| **Rule** | No operation exists to write progress. It is derived on every read |
| **Enforcement** | Structural — the capability is absent from the interface rather than guarded at runtime |
| **Traces to** | FR-2.5, S4 acceptance criteria |

### GR-10 — Completion independent of progress
| | |
|---|---|
| **Rule** | A goal may be marked complete at any time, including with zero linked tasks or with linked tasks still incomplete |
| **Why** | A goal achieved by means outside the task list can still legitimately be closed |
| **Traces to** | S4 acceptance criteria, FR-2.2 |

---

## Period Rules

### PR-1 — Week definition
| | |
|---|---|
| **Rule** | Weeks start Monday and follow ISO 8601 week numbering |
| **Why not locale** | Locale-following means the same date can belong to different weeks depending on machine settings, which corrupts stored weekly goals and reflections. This is a correctness matter, not a preference |
| **Traces to** | Q5:A |

### PR-2 — Period boundaries
| | |
|---|---|
| **Rule** | Boundaries are inclusive at both ends. `day` is a single date. `week` is Monday to Sunday. `month` is the 1st to the last day. `year` is 1 January to 31 December |
| **Traces to** | S5 to S7, FR-3.1 to FR-3.4 |

### PR-3 — Single implementation
| | |
|---|---|
| **Rule** | All period arithmetic resolves through one component. No other code computes period boundaries |
| **Why** | Two implementations that disagree would make a reflection cover a different range than the view that triggered it |
| **Traces to** | Application Design, `PeriodComponent` |

### PR-4 — Month grid edges
| | |
|---|---|
| **Rule** | The Month view renders complete Monday-to-Sunday rows. Days belonging to adjacent months are shown de-emphasised and are read-only in place; clicking one navigates to that month |
| **Traces to** | S7, Q6:A |

### PR-5 — Navigation
| | |
|---|---|
| **Rule** | Every view supports previous period, next period, jump to a specific date, and return to today. No range limits in either direction |
| **Traces to** | S8, FR-3.5 |

### PR-6 — Default period
| | |
|---|---|
| **Rule** | Opening a view without a specified period defaults to the one containing the actual current date |
| **Traces to** | S5 acceptance criteria |

---

## Account Rules

### AR-1 — Authentication required
| | |
|---|---|
| **Rule** | No task, goal, entry, or reflection data is reachable without a valid session |
| **On violation** | `NotAuthenticated`, redirect to login |
| **Traces to** | S15, FR-7.1 |

### AR-2 — Password storage
| | |
|---|---|
| **Rule** | Passwords hashed with Argon2id. Plain text never stored, never logged |
| **Traces to** | S15, FR-7.3, Q9:A |

### AR-3 — Undifferentiated login failure
| | |
|---|---|
| **Rule** | A failed login returns one message regardless of whether the username or the password was wrong |
| **Enforcement** | Structural — credential verification returns a single failure type with no discriminator to leak |
| **Traces to** | S15 acceptance criteria |

### AR-4 — Session expiry
| | |
|---|---|
| **Rule** | Sessions expire after 30 days of inactivity. `lastActiveAt` and `expiresAt` are refreshed on each authenticated request |
| **Note** | 30 days suits a local single-user app where the threat model is physical machine access. Worth revisiting when the app becomes internet-facing on AWS |
| **Traces to** | S15, FR-7.4, Q9:A |

### AR-5 — Explicit logout
| | |
|---|---|
| **Rule** | Logout deletes the session row. The token becomes invalid immediately |
| **Traces to** | S15, FR-7.4 |

### AR-6 — No registration
| | |
|---|---|
| **Rule** | No runtime account creation and no email-based password reset. Initial account setup is a provisioning step |
| **Traces to** | FR-7.2 |

---

## Cross-Cutting Rules

### XR-1 — Error convention
| | |
|---|---|
| **Rule** | Expected failures return `Result` values. Bugs and invariant violations throw |
| **Expected** | Validation failures, not-found, blocked goal deletion |
| **Throws** | Cycle detection, corrupt position sequences, missing session for an authenticated request |
| **Traces to** | Application Design Q7:C |

### XR-2 — Validation location
| | |
|---|---|
| **Rule** | One schema per input shape, used client-side for feedback and server-side for correctness. The server-side check is authoritative |
| **Traces to** | Application Design Q8:A |

### XR-3 — Dates carry no time
| | |
|---|---|
| **Rule** | `plannedDate`, `entryDate`, and `periodStart` are date-only. Timestamps are used only for events: `completedAt`, `writtenAt`, `generatedAt` |
| **Why** | A task belongs to a day, not an instant. Mixing the two invites timezone bugs at day boundaries |
| **Traces to** | Domain entities |

### XR-4 — Single timezone
| | |
|---|---|
| **Rule** | All date arithmetic uses one timezone, the machine's local zone, resolved in one place |
| **Note** | Acceptable because this is a single-user local application. It would need revisiting if the app were ever accessed from a different timezone than the one that wrote the data |
| **Traces to** | Practical necessity, not a stated requirement — flagged as such |

---

## Rule Coverage by Story

| Story | Rules |
|---|---|
| S1 Manage daily tasks | TR-1, TR-2, TR-3, TR-9, TR-10, TR-11, TR-12 |
| S2 See unfinished work | TR-3, TR-4, TR-5, TR-6, TR-7, TR-8 |
| S3 Manage goals | GR-1, GR-2, GR-3, GR-4, GR-5, GR-6 |
| S4 Connect tasks to goals | TR-11, GR-7, GR-8, GR-9, GR-10 |
| S5 Today at a glance | PR-2, PR-6, TR-5, TR-6 |
| S6 Week view | PR-1, PR-2, PR-5 |
| S7 Month and year views | PR-1, PR-2, PR-4, PR-5 |
| S8 Navigation (Unit 1 part) | PR-5, PR-6 |
| S15 Private behind login | AR-1, AR-2, AR-3, AR-4, AR-5, AR-6 |

All nine Unit 1 stories covered. Every acceptance criterion in those stories traces to at least one rule above.

### Rules not in the per-story table

Five rules are deliberately absent from the table above, because they apply across all stories rather than serving any one of them. Their traces:

| Rule | Traces to |
|---|---|
| PR-3 Single period implementation | Application Design — `PeriodComponent` exists precisely to satisfy this |
| XR-1 Error convention | Application Design Q7:C |
| XR-2 Validation location | Application Design Q8:A |
| XR-3 Dates carry no time | Domain entity design, and timezone-safety at day boundaries |
| XR-4 Single timezone | **No stated requirement.** A practical necessity of date arithmetic, flagged as such rather than presented as derived from anything. It is acceptable only because this is a single-user local application, and would need revisiting if the data were ever read from a different timezone than the one that wrote it |

XR-4 is the only rule in this document not traceable to an approved artifact. Recording it plainly rather than inventing a justification.
