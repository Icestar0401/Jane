# Business Logic Model — Unit 1: Foundation and Planning

**Phase**: 🟢 CONSTRUCTION
**Unit**: Unit 1 — Foundation and Planning
**Stage**: Functional Design
**Date**: 2026-08-05T17:26:10Z

Algorithms and data flows. Technology-agnostic — pseudocode expresses intent, not implementation.

---

## Algorithm 1: Period Resolution

The foundation everything else depends on. One implementation, per PR-3.

```
resolve(horizon, date):
    day:    start = date,                      end = date
    week:   start = monday_of_iso_week(date),  end = start + 6 days
    month:  start = first_day_of_month(date),  end = last_day_of_month(date)
    year:   start = january_1(date.year),      end = december_31(date.year)
    return { horizon, start, end, label: format(horizon, start) }
```

```
next(period):     resolve(period.horizon, period.end + 1 day)
previous(period): resolve(period.horizon, period.start - 1 day)
```

Deriving `next` and `previous` from `resolve` rather than implementing them separately means month-length and leap-year handling exist in exactly one place.

```
days_in(period):        every date from period.start to period.end inclusive
weeks_in(month_period): distinct ISO weeks touched by the month, each resolved to a full week period
months_in(year_period): twelve month periods
```

`weeks_in` returns **full** weeks, including days outside the month. This is what PR-4's complete-row month grid requires.

### Labels

| Horizon | Format | Example |
|---|---|---|
| `day` | Weekday, day month year | Wednesday, 5 August 2026 |
| `week` | Week of + Monday's date | Week of 3 August 2026 |
| `month` | Month year | August 2026 |
| `year` | Year | 2026 |

---

## Algorithm 2: Carried-Over Task Assembly

Implements TR-5 and TR-6.

```
carried_over_for(today):
    candidates = tasks where completedAt IS NULL and plannedDate < today
                 ordered by plannedDate ascending, position ascending

    if candidates is empty:
        return { recent: [], older: [], olderCount: 0 }     # TR-7: section absent

    cutoff = today - RECENT_CARRYOVER_WINDOW_DAYS           # named constant, 7
    recent = candidates where plannedDate >= cutoff
    older  = candidates where plannedDate <  cutoff

    return { recent, older, olderCount: count(older) }
```

Presentation shows `recent` individually with their original dates, and `older` collapsed behind `olderCount`, expandable.

**Design notes**
- Derived every read. No stored flag, so nothing goes stale at midnight (TR-5)
- Completed past tasks are excluded by the `completedAt IS NULL` predicate, satisfying TR-8 without a separate check
- `olderCount` is returned even when the group is collapsed, so nothing is silently hidden (TR-6)

### Completing a carried-over task

```
complete(task):
    task.completedAt = now()
    # task.plannedDate deliberately untouched — TR-4
```

The task leaves the carry-over set on the next read because the predicate no longer matches. It remains attributed to the day it was planned for, with the completion instant recorded separately. That gap is the data Q1:C exists to capture.

---

## Algorithm 3: Goal Progress Derivation

Implements GR-7, GR-8, GR-9.

```
progress_for(goal):
    linked = tasks where goalId = goal.id

    if count(linked) == 0:
        return NoLinkedTasks                    # GR-8: NOT zero percent

    completed = count(linked where completedAt IS NOT NULL)
    total     = count(linked)
    return Derived { completed, total, fraction: completed / total }
```

**Why the return type is a union.** `NoLinkedTasks` and `Derived { fraction: 0 }` are different statements: the first says no work has been attached, the second says work exists and none is done. A single numeric return would force conflating them, and a caller would eventually render "0%" for a goal with nothing linked. Making it a union means the confusion cannot be expressed.

All linked tasks count regardless of `plannedDate`, per GR-7. Filtering by the goal's period would make progress fluctuate as dates pass, which reads as a bug.

No caching. Derived on every read. At single-user data volume the cost is negligible, and caching would introduce invalidation on task create, complete, un-complete, delete, link, unlink, and move — seven paths to get wrong for no benefit.

---

## Algorithm 4: Goal Deletion

Implements GR-5 as amended, and GR-6.

```
delete_goal(goal, confirmed):
    children = goals where parentGoalId = goal.id
    if count(children) > 0:
        return ValidationFailed(
            "Cannot delete: N child goals must be reassigned or deleted first",
            children: names_of(children))        # GR-5: blocked, not warned

    linked = tasks where goalId = goal.id
    if count(linked) > 0 and not confirmed:
        return NeedsConfirmation(linkedTaskCount: count(linked))   # GR-6

    transaction:
        set goalId = null for all linked tasks   # GR-6: tasks survive
        delete goal
```

**Two different treatments, deliberately.** Child goals block; linked tasks warn and proceed. The asymmetry is intentional: unlinking a task is trivially reversible by relinking it, whereas dissolving a goal hierarchy loses structure you deliberately built.

**Provenance**: the blocking behaviour comes from Q4:A. The original story S3 specified warn-then-confirm for both cases. Follow-up 4a went unanswered, so S3's child-goal clause was amended **by AI decision** to match Q4:A. Reversible — see the amendment note in `stories.md`.

---

## Algorithm 5: Task Reordering and Moving

Implements TR-9, TR-10, TR-2, TR-12.

```
reorder_within_day(date, ordered_ids):
    existing = task ids on date
    if set(ordered_ids) != set(existing):
        return ValidationFailed("supplied order does not match tasks on this date")
    transaction:
        for index, id in enumerate(ordered_ids):
            set position = index for id
```

Requiring the exact set makes a partial reorder impossible to submit, which removes the question of where unnamed tasks should end up (TR-9).

```
move_to_date(task, destination):
    if destination == task.plannedDate: return task     # no-op
    transaction:
        # source: close the gap
        for t on task.plannedDate where position > task.position:
            t.position -= 1
        # destination: make room at the front — TR-10, Q10:B
        for t on destination:
            t.position += 1
        task.plannedDate = destination
        task.position = 0
```

```
append(date):  position = count(tasks on date)          # TR-2
delete(task):  close the gap on its date                # TR-12
```

Positions stay contiguous and zero-based after every operation. The invariant is checkable: for any date, positions must be exactly `0..n-1`. A violation is a bug and throws, per XR-1.

---

## Algorithm 6: `PeriodSnapshotReader` Assembly

Serves both the calendar views now and reflection input in Unit 3. Includes the journal paths that ship inert in Unit 1, per Q2:B.

```
read(period):
    tasks   = tasks where plannedDate between period.start and period.end
              ordered by plannedDate, position
    goals   = goals_in_scope_for(period)
    entries = entries where entryDate between period.start and period.end
              ordered by writtenAt                      # inert in Unit 1
    moods   = day_mood_for each date in period          # inert in Unit 1

    return PeriodSnapshot {
        period, tasks, goals, entries, moods,
        taskStats: { total: count(tasks),
                     completed: count(tasks where completedAt IS NOT NULL) }
    }
```

```
goals_in_scope_for(period):
    day:   goals for the week containing this day
    week:  week goals for this week
    month: month goals for this month, plus week goals for weeks within it
    year:  year goals for this year, plus month goals within it
```

```
is_empty(period):
    return count(tasks in period) == 0
       and count(goals in scope)  == 0
       and count(entries in period) == 0
```

### Why the journal paths ship inert

Per Q2:B the reader is built complete in Unit 1, so Unit 2 adds no reader changes and Month view mood indication works the moment entries exist.

**The risk this creates**: code that appears to work only because nothing calls it. `entries` and `moods` return empty in Unit 1 no matter what the logic does, so a bug there would be invisible.

**Mitigation, which is a Unit 1 exit criterion**: tests seed journal rows directly and assert the reader returns them correctly grouped, with moods derived per date. Those paths are verified in Unit 1 despite having no UI.

`is_empty` already counts entries, so Unit 3's empty-period check works correctly the moment journalling exists, with no change to this function.

---

## Algorithm 7: Session Validation

Implements AR-1, AR-4.

```
validate(token):
    session = session where token = token
    if session is null:        return NotAuthenticated
    if session.expiresAt <= now():
        delete session
        return NotAuthenticated

    # sliding window — AR-4
    session.lastActiveAt = now()
    session.expiresAt    = now() + SESSION_LIFETIME    # 30 days
    return session.accountId
```

Expired sessions are deleted on discovery rather than swept periodically. Simpler, and there is no accumulation problem for one user.

```
log_in(username, password):
    account = account where username = username
    if account is null:
        dummy_hash_verify()                 # constant-time shape
        return AuthFailed                   # AR-3: undifferentiated
    if not argon2_verify(account.passwordHash, password):
        return AuthFailed                   # AR-3: identical failure
    return create_session(account.id)
```

The dummy verify on the unknown-username path keeps the two failure paths similar in duration, so response timing does not reveal whether a username exists. Both return the same failure type, per AR-3.

---

## Data Flows by Story

### S1 — Manage daily tasks
```
User action -> Server Action -> Zod validate -> TaskService -> TaskComponent
            -> TaskRepository -> database
Read: page -> PeriodSnapshotReader.read(day) -> repositories
```

### S2 — See unfinished work
```
Today view -> TaskService.carried_over_for(today) -> Algorithm 2
           -> { recent, older, olderCount }
Complete carried-over -> TaskService.setComplete -> sets completedAt only (TR-4)
```

### S3 — Manage goals
```
Create/edit -> GoalService -> GoalComponent -> validate GR-3 nesting -> GoalRepository
Delete      -> GoalService -> Algorithm 4 -> blocked, or needs confirmation, or proceeds
```

### S4 — Connect tasks to goals
```
Link  -> TaskService.linkToGoal -> sets goalId
Read  -> GoalService.getProgress -> Algorithm 3 -> Derived | NoLinkedTasks
```

### S5 to S7 — Views
```
Page -> PeriodComponent.resolve(horizon, date) -> Period
     -> PeriodSnapshotReader.read(period)      -> Algorithm 6
     -> render
Month view additionally -> PeriodComponent.weeks_in(month) -> complete rows (PR-4)
```

### S8 — Navigation (Unit 1 part)
```
Prev/next -> PeriodComponent.previous/next -> navigate to resolved period
Jump      -> PeriodComponent.resolve(current horizon, chosen date)
Today     -> PeriodComponent.resolve(current horizon, today)
```

### S15 — Authentication
```
Login   -> AccountService.logIn -> Algorithm 7 -> session token in cookie
Request -> middleware -> AccountService.validateSession -> Algorithm 7
Logout  -> AccountService.endSession -> delete session row
```

---

## Error Paths

| Scenario | `AppError` kind | Behaviour |
|---|---|---|
| Empty task title | `ValidationFailed` | Rejected client and server side |
| Task title over 200 characters | `ValidationFailed` | Rejected with the actual limit named |
| Task not found | `NotFound` | Message names the entity |
| Reorder set mismatch | `ValidationFailed` | No positions changed |
| Illegal goal nesting | `ValidationFailed` | Names the attempted pairing |
| Goal deletion with children | `ValidationFailed` | Names the blocking children (GR-5) |
| Goal deletion with linked tasks, unconfirmed | `NeedsConfirmation` | Names the count, awaits confirmation |
| Unauthenticated request | `NotAuthenticated` | Redirect to login |
| Failed login | `AuthFailed` | One message, no field discrimination (AR-3) |
| Expired session | `NotAuthenticated` | Session deleted, redirect to login |
| Position sequence corrupt | **throws** | A bug, not user input (XR-1) |
| Goal cycle detected | **throws** | Structurally impossible via GR-3; a bug if reached |

---

## Invariants

Checkable properties worth asserting in tests.

| Invariant | Where enforced |
|---|---|
| For any date, task positions are exactly `0..n-1` | Algorithm 5, every mutation |
| `completedAt IS NULL` is the sole definition of incomplete | Entity design — no separate flag exists |
| `plannedDate` changes only via an explicit move | TR-4, Algorithm 5 |
| A goal's `periodStart` is always normalised for its scope | GR-2, on save |
| Goal parent scope is always one level above child scope | GR-3, on save |
| Progress is never stored | GR-9, structurally — no write path exists |
| A goal with zero linked tasks never reports a fraction | Algorithm 3 return union |
| Every period calculation routes through one component | PR-3 |
| No content is reachable without a valid session | AR-1, middleware |
