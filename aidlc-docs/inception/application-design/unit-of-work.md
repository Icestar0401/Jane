# Units of Work — Daily Planner Application

**Stage**: INCEPTION — Units Generation, Part 2
**Date**: 2026-08-05T17:04:36Z
**Decomposition**: Three units, per Q1:A

A unit of work here is a **logical module within one application**, not an independently deployable service. The application is a single Next.js deployable (requirements section 4.1), so units are a temporal device: they decide build order, not deployment topology.

---

## Code Organisation Strategy

Per Q5:A, units do **not** map to directories. Layout follows the hybrid feature-based structure settled in Application Design Q1:C.

```
/Users/jane/kir/ideation-portal/          workspace root — application code
  src/
    features/
      tasks/          goals/         journal/
      attachments/    reflection/    account/    portability/
    shared/
      period/    readmodel/    ports/    db/    result/    validation/
    app/                                Next.js routes, Server Actions, external API
  tests/
    unit/    integration/
  prisma/
    schema.prisma    migrations/
  config/
  aidlc-docs/                             documentation only — never application code
```

### Deviation from the rule's structure pattern, recorded

`code-generation.md` lists a pattern for **greenfield multi-unit monolith**: `src/{unit-name}/`, `tests/{unit-name}/`. This design does **not** follow it.

**Why**: two approved decisions rule it out. Application Design Q1:C chose feature-based organisation with shared top-level directories, and Units Generation Q5:A explicitly rejected mapping units to directories — the reasoning being that units are a temporary sequencing concern and encoding them into a permanent directory tree leaves dead structure behind once the build is done.

**What is followed instead**: the **greenfield single unit** pattern — `src/`, `tests/`, `config/` at the workspace root — with feature subdirectories inside `src/` per Q1:C. That is the closest applicable pattern, because in deployment terms this genuinely is a single unit.

This is a deliberate, documented deviation from a rule's suggested pattern in favour of two explicit user decisions. Flagged rather than silently resolved.

---

## Unit 1 — Foundation and Planning

**Purpose**: Establish the application and deliver a working planner.

### Scope

| Category | Contents |
|---|---|
| **Stories** | S1, S2, S3, S4, S5, S6, S7, S8 (partial — see below), S15 |
| **Domain components** | TaskComponent, GoalComponent, AccountComponent |
| **Shared components** | PeriodComponent, PeriodSnapshotReader (**fully featured**, per Q2:B) |
| **Repositories** | TaskRepository, GoalRepository, AccountRepository — interfaces and Prisma implementations |
| **Services** | TaskService, GoalService, AccountService |
| **Foundations** | Next.js project setup, **complete Prisma schema for every entity**, `Result` type and `AppError` union, shared Zod primitives, `ContributorRegistry` interface (per Q3:A), Tailwind setup, Vitest setup, `.env.example` |
| **Presentation** | Today, Week, Month, Year views; period navigation; login |

### Entry criteria
Empty workspace. Nothing required.

### Exit criteria — checkable, not aspirational

- [x] `npm run build` succeeds
- [x] Application starts and requires login before any content route is reachable
- [x] A task can be created, edited, completed, reordered, moved, deleted
- [x] Incomplete tasks from previous days appear distinctly on Today
- [x] Goals can be created at week, month, and year scope and nested upward
- [x] A task can be linked to a goal, and goal progress derives from linked task completion
- [x] A goal with no linked tasks reports `noLinkedTasks`, not zero
- [x] All four views render and navigate to arbitrary periods
- [x] Unit tests pass, **including tests covering `PeriodSnapshotReader`'s journal read paths against seeded data**
- [x] No secrets committed; `.env` git-ignored

### Usable at the end of this unit (Q4:A)
A working authenticated daily planner with tasks, goals across three horizons, and four calendar views. No journal, no AI.

### Notes carried from planning

**Contains code nothing exercises yet.** Per Q2:B, `PeriodSnapshotReader` reads journal entries and moods, but no UI creates entries until Unit 2. Those paths must be tested against seeded data in this unit — code that appears to work only because nothing calls it is a trap, and this is a known instance.

**Whole schema created here**, including reflection and attachment tables that stay empty until later units. Simpler than three incremental migrations.

**Month view mood indication ships inert.** S7 requires per-day mood indication. The data path exists from Unit 1, so the view renders it correctly and simply shows no mood until entries exist. This is a benefit of Q2:B, not a gap.

---

## Unit 2 — Journalling

**Purpose**: Add the journal, and light up the mood-dependent parts of Unit 1's views.

### Scope

| Category | Contents |
|---|---|
| **Stories** | S9, S10, S11, plus the deferred search criteria of S8 |
| **Domain components** | JournalComponent, AttachmentComponent |
| **Ports** | AttachmentStorePort + local filesystem implementation |
| **Repositories** | JournalRepository, AttachmentRepository |
| **Services** | JournalService, AttachmentService |
| **Contributors** | Export and erasure contributors for journal, moods, tags, attachments |
| **Presentation** | Entry authoring with markdown, tag input, mood control, attachment upload and display, journal search UI |

### Entry criteria
Unit 1 complete. Requires: Prisma schema, `Result` type, Zod primitives, `ContributorRegistry` interface, `PeriodComponent`, authentication, and the four views to attach journal UI to.

### Exit criteria

- [x] `npm run build` succeeds
- [x] Multiple markdown entries per day can be created, edited, deleted, each timestamped
- [x] Tags can be assigned and reused
- [x] Mood can be set from the fixed ordinal scale, and left unset without defaulting to a middle value
- [x] Rendered markdown is sanitised — verified by a test attempting script injection
- [x] Files of any type up to 25MB attach; an over-limit file is rejected naming the actual limit *(tested at exactly limit+1 bytes rather than 31MB)*
- [x] Images preview inline; other types download with original filename *(download path and filename verified end-to-end; the inline `<img>` render itself is not browser-verified — no browser automation in this build)*
- [x] Deleting an entry removes its attachments, leaving no orphaned binaries
- [x] Journal text search and tag filtering work — completing S8
- [x] Month view now shows real mood indication
- [x] Export and erasure contributors registered for every entity added here
- [x] Unit tests pass

### Usable at the end of this unit
Planner plus a full journal with moods and attachments. Still no AI.

---

## Unit 3 — Reflection and Data Ownership

**Purpose**: Add the feature the project exists for, and the guarantee that the data is never trapped.

### Scope

| Category | Contents |
|---|---|
| **Stories** | S12, S13, S14, S16 |
| **Domain components** | ReflectionComponent, DataPortabilityComponent |
| **Shared components** | ReflectionTranslator with prompt templates per horizon |
| **Ports** | AiProviderPort + Bedrock implementation |
| **Repositories** | ReflectionRepository |
| **Services** | ReflectionService, DataPortabilityService |
| **Registry** | The consuming side — `DataPortabilityComponent` iterating contributors registered in Units 1 and 2 |
| **Presentation** | Reflect controls on all four views, reflection display with three sections, edit and regenerate with confirmation, export and erase screens |

### Entry criteria
Units 1 and 2 complete. Requires: `PeriodSnapshotReader` returning tasks, goals, entries, and moods; the contributor registry populated by both earlier units; real data to reflect on.

### Exit criteria

- [x] `npm run build` succeeds
- [x] A reflection can be generated on demand for a day, week, month, and year
- [x] Output has three populated sections: summary, patterns, suggested adjustments
- [x] Patterns address the relationship between mood and task completion *(the prompt demands it and that is asserted; whether the OUTPUT does cannot be verified — accepted risk R-5, no correctness oracle)*
- [x] Reflections persist with model identifier and generation timestamp
- [x] Regenerating over an unedited reflection replaces it
- [x] Regenerating over an **edited** reflection warns and requires confirmation first
- [x] An empty period returns "nothing to reflect on" and makes **no** Bedrock call — verified by asserting the mock was not invoked
- [x] Bedrock failure and timeout leave any existing reflection completely intact
- [x] No partial reflection is ever persisted
- [x] Export produces every entity plus attachment binaries in a documented format
- [x] A test asserts every persisted Prisma model has both an export and an erasure contributor
- [x] Erase removes everything including binaries on disk, after explicit confirmation
- [x] **No test makes a live paid Bedrock call** (NFR-6.4)
- [x] Unit and integration tests pass

### Usable at the end of this unit
The complete application as specified.

### Notes

**Prompt iteration lives here** and is the least predictable work in the build. Per accepted risk R-5 there is no test that can tell you a reflection is good. Exit criteria assert structure, inputs, persistence, and failure behaviour. Whether the output is *useful* is your judgement, and this unit ends when you say so.

---

## Shared Foundations Built in Unit 1

Relied on by later units, so their interfaces need to be right early:

| Foundation | First used | Later consumers |
|---|---|---|
| Prisma schema, all entities | Unit 1 | Units 2 and 3 use tables created here |
| `Result` type, `AppError` union | Unit 1 | Every service in every unit |
| Shared Zod primitives | Unit 1 | Units 2 and 3 |
| `PeriodComponent` | Unit 1 | Unit 3 reflection horizons |
| `PeriodSnapshotReader` | Unit 1 | Unit 3 reflection input |
| `ContributorRegistry` interface | Unit 1 | Units 2 and 3 register; Unit 3 consumes |
| Auth and session handling | Unit 1 | Guards every later route |

`AppError` is worth calling out: `EmptyPeriod`, `AiUnavailable`, `AiTimeout`, `MalformedAiResponse`, and `EditWouldBeLost` are all Unit 3 concerns but belong in the union defined in Unit 1. Defining them upfront avoids editing a Unit 1 file during Unit 3.

---

## Conflicts and How They Are Resolved

### Conflict A — `PeriodSnapshotReader` spans Units 1 and 2

**Resolved per Q2:B**: built fully in Unit 1, including journal read paths.

**Cost**: Unit 1 contains untested-by-use code. Mitigated by requiring seeded-data tests in Unit 1's exit criteria.
**Benefit**: Unit 2 adds no reader changes. Month view mood indication works the moment entries exist, with no Unit 1 edit.

### Conflict B — contributor registry needed before its consumer

**Resolved per Q3:A**: interface defined in Unit 1, domains register as they are built, consumer arrives in Unit 3.

**Cost**: an interface sits unused through Units 1 and 2.
**Benefit**: no retrofit pass touching all seven domains in Unit 3 — the kind of sprawling change that misses one.

### Conflict C — S8 spans a unit boundary (found during generation)

Not identified during planning. Recording it rather than quietly assigning it.

S8, "Navigate anywhere and find my past writing", has criteria of two kinds:
- **Period navigation** — previous/next period, jump to a date, return to today. Inseparable from the four views, and Unit 1 is unusable without it
- **Journal search** — text search and tag filtering. Depends on `JournalComponent`, which does not exist until Unit 2

**Resolution**: S8 is assigned to **Unit 1**, with its two search criteria explicitly completed in Unit 2.

**This breaks the one-story-one-unit rule**, and it is the only story that does. The alternatives are worse: putting all of S8 in Unit 2 leaves Unit 1's views unable to navigate, violating Q4:A; putting all of it in Unit 1 requires building journal search before the journal exists.

**If you would rather keep the rule intact**, the clean fix is to split S8 into two stories — one for navigation in Unit 1, one for search in Unit 2. That is a change to approved stories, so it needs your say-so rather than my initiative. Flagged for that reason.

---

## Sequencing

```
Unit 1 ──> Unit 2 ──> Unit 3
```

Strictly sequential. Each unit is completed fully — Functional Design then Code Generation — before the next begins, per the workflow's per-unit loop.

**No parallelisation is possible or desirable.** Unit 2 needs Unit 1's schema and views. Unit 3 needs both earlier units' data to reflect on. With one developer, parallelisation would have no meaning anyway.
