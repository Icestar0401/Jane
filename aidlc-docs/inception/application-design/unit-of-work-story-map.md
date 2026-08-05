# Story to Unit Map — Daily Planner Application

**Stage**: INCEPTION — Units Generation, Part 2
**Date**: 2026-08-05T17:04:36Z

All 16 stories mapped to units. Story detail is in `aidlc-docs/inception/user-stories/stories.md`.

---

## Complete Map

| Story | Title | Epic | Unit |
|---|---|---|---|
| S1 | Manage my daily tasks | A Planning | **1** |
| S2 | See what I did not finish | A Planning | **1** |
| S3 | Manage goals across week, month, and year | A Planning | **1** |
| S4 | Connect my tasks to my goals and see real progress | A Planning | **1** |
| S5 | See today at a glance | B Views | **1** |
| S6 | See my week | B Views | **1** |
| S7 | See my month and my year | B Views | **1** |
| S8 | Navigate anywhere and find my past writing | B Views | **1** (search criteria completed in **2**) |
| S9 | Write about how my day went | C Journalling | **2** |
| S10 | Record how I felt | C Journalling | **2** |
| S11 | Attach files to an entry | C Journalling | **2** |
| S12 | Get a reflection on any period | D Reflection | **3** |
| S13 | Keep, revise, or discard a reflection | D Reflection | **3** |
| S14 | Understand it when a reflection cannot be produced | D Reflection | **3** |
| S15 | Keep my journal private | E Account | **1** |
| S16 | Take my data out, or erase it entirely | E Account | **3** |

---

## By Unit

### Unit 1 — Foundation and Planning (9 stories)

S1, S2, S3, S4, S5, S6, S7, S8, S15

All of Epic A, all of Epic B, and the authentication half of Epic E. Nine of sixteen stories, which makes this the largest unit — a consequence of Q2:B and Q3:A pushing foundation work forward to avoid later rework.

**Delivers**: an authenticated working planner. Tasks, goals across three horizons, four calendar views, period navigation.

### Unit 2 — Journalling (3 stories)

S9, S10, S11

All of Epic C, plus completion of S8's two search criteria.

**Delivers**: markdown journal with tags, moods, and attachments. Activates Month view mood indication, which Unit 1 already renders.

### Unit 3 — Reflection and Data Ownership (4 stories)

S12, S13, S14, S16

All of Epic D, plus the data-ownership half of Epic E.

**Delivers**: the feature the project exists for, and the guarantee the data is never trapped.

---

## Epic Distribution

| Epic | Stories | Units | Split? |
|---|---|---|---|
| A — Planning | S1-S4 | 1 | No |
| B — Views and Navigation | S5-S8 | 1 (S8 partly 2) | Partly |
| C — Journalling | S9-S11 | 2 | No |
| D — Reflection | S12-S14 | 3 | No |
| E — Account and Data | S15, S16 | 1 and 3 | **Yes** |

**Epic E is deliberately split.** S15 (login) belongs in Unit 1 because nothing is reachable without authentication. S16 (export and erase) belongs in Unit 3 because export must cover every entity, which is only possible once all entities exist. Splitting the epic is correct here; keeping it together would either delay login to Unit 3 or force an incomplete export.

---

## Coverage Verification

| Check | Result |
|---|---|
| All 16 stories assigned | **Pass** — S1-S16 all appear exactly once in the map |
| No story dropped | **Pass** |
| No story duplicated across units | **Pass, with one qualified exception** — S8 is assigned to Unit 1, with two of its eight acceptance criteria completed in Unit 2. It is not assigned twice; it is completed across a boundary |
| All 9 components assigned | **Pass** — see below |
| Unit dependencies acyclic | **Pass** — verified in `unit-of-work-dependency.md` |

### Component assignment

| Component | Unit |
|---|---|
| TaskComponent | 1 |
| GoalComponent | 1 |
| AccountComponent | 1 |
| PeriodComponent | 1 |
| PeriodSnapshotReader | 1 (fully featured, per Q2:B) |
| JournalComponent | 2 |
| AttachmentComponent | 2 |
| ReflectionComponent | 3 |
| DataPortabilityComponent | 3 |

Plus `ReflectionTranslator` in Unit 3, `AttachmentStorePort` in Unit 2, `AiProviderPort` in Unit 3, and the `ContributorRegistry` interface in Unit 1 with its consumer in Unit 3.

All nine components assigned. None duplicated.

---

## The One Story That Crosses a Boundary

S8 needs stating plainly rather than hidden in a table.

**Its criteria divide in two:**

| Criterion | Unit | Why |
|---|---|---|
| Move to previous or next period | 1 | Inseparable from the four views |
| Jump to a specific date or period | 1 | Same |
| Return to today in one action | 1 | Same |
| Search journal entries by text | **2** | Needs `JournalComponent` |
| Filter journal entries by tag | **2** | Needs `JournalComponent` |
| Search results show context and link through | **2** | Needs entries to exist |
| Empty search gives a clear empty result | **2** | Same |

**Why not split it cleanly**: putting all of S8 in Unit 2 would leave Unit 1's four views unable to navigate between periods, which breaks Q4:A's requirement that each unit leaves a usable application. Putting all of it in Unit 1 would require building journal search before the journal exists.

**The clean alternative, if you want it**: split S8 into two stories — navigation for Unit 1, search for Unit 2. That changes approved stories, so it is your call rather than something I should do on my own initiative. Raised here for that reason.

**As it stands**: S8 counts as a Unit 1 story, and Unit 2's exit criteria include completing its search behaviour. Nothing is lost; the boundary is just untidy.

---

## Story Completion Tracking

Marked `[x]` during each unit's Code Generation, per the story traceability rule.

### Unit 1
- [x] S1 Manage my daily tasks
- [x] S2 See what I did not finish
- [x] S3 Manage goals across week, month, and year
- [x] S4 Connect my tasks to my goals and see real progress
- [x] S5 See today at a glance
- [x] S6 See my week
- [x] S7 See my month and my year
- [x] S8 Navigate anywhere and find my past writing (navigation criteria)
- [x] S15 Keep my journal private

### Unit 2
- [x] S8 Navigate anywhere and find my past writing (search criteria)
- [x] S9 Write about how my day went
- [x] S10 Record how I felt
- [x] S11 Attach files to an entry

### Unit 3
- [x] S12 Get a reflection on any period
- [x] S13 Keep, revise, or discard a reflection
- [x] S14 Understand it when a reflection cannot be produced
- [x] S16 Take my data out, or erase it entirely
