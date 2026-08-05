# Components — Daily Planner Application

**Stage**: INCEPTION — Application Design
**Date**: 2026-08-05T16:41:50Z

Component definitions, responsibilities, and interfaces. **Business rules are deliberately absent** — they belong to Functional Design, per unit, in the Construction phase. Where a rule is needed but undecided, it is named as deferred rather than invented.

---

## Organisation

Hybrid layout per Q1:C — feature directories for domain code, shared top-level directories for genuinely cross-cutting pieces.

```
src/
  features/
    tasks/          TaskComponent, TaskService, TaskRepository, schemas, UI
    goals/          GoalComponent, GoalService, GoalRepository, schemas, UI
    journal/        JournalComponent, JournalService, JournalRepository, schemas, UI
    attachments/    AttachmentComponent, AttachmentService, AttachmentRepository
    reflection/     ReflectionComponent, ReflectionService, ReflectionRepository,
                    ReflectionTranslator, prompt templates
    account/        AccountComponent, AccountService, AccountRepository
    portability/    DataPortabilityComponent, DataPortabilityService, contributor registry
  shared/
    period/         PeriodComponent — boundary arithmetic, single source of truth
    readmodel/      PeriodSnapshotReader — cross-domain period-shaped reads
    ports/          AttachmentStorePort, AiProviderPort
    db/             Prisma client construction and lifecycle
    result/         Result type and the AppError union
    validation/     Shared Zod primitives
  app/              Next.js routes, pages, Server Actions, the small external API
```

Rationale for what sits in `shared/`: period arithmetic, the two mandated ports, the Result type, and the read model belong to no single domain. Homing them under any one feature would be arbitrary.

---

## Domain Components

### TaskComponent

**Purpose**: Owns the daily task as an entity.

**Responsibilities**
- Task lifecycle: create, edit, delete
- Completion state transitions in both directions
- Ordering within a day
- Moving a task between dates
- Identifying tasks that are incomplete and dated before a given date
- Holding the link from a task to a goal

**Interface**: `TaskRepository` for persistence. Exposes itself to the rest of the app through `TaskService`.

**Serves**: S1, S2, and the task-linking half of S4

**Deferred to Functional Design**: whether completing a carried-over task preserves its original date. The design supports either; the decision is not made here.

---

### GoalComponent

**Purpose**: Owns goals at week, month, and year scope.

**Responsibilities**
- Goal lifecycle across all three scopes
- Upward nesting: week goal to month goal, month goal to year goal
- Completion state, independent of derived progress
- Exposing linked tasks for a goal
- Computing derived progress from linked task completion

**Interface**: `GoalRepository` for persistence. Depends on `TaskRepository` to read linked tasks for progress derivation.

**Serves**: S3, S4

**Deferred to Functional Design**: the exact progress formula, and the display treatment when a goal has no linked tasks. The interface returns a progress value that can express "not applicable" distinctly from zero; which is correct behaviour is not decided here.

---

### JournalComponent

**Purpose**: Owns journal entries and their mood ratings.

**Responsibilities**
- Entry lifecycle, multiple per day, each timestamped
- Markdown body storage as written; sanitisation happens at render, not on store
- Tag assignment and tag reuse
- Mood rating on a fixed ordinal scale
- Text and tag search across entries

**Interface**: `JournalRepository` for persistence.

**Serves**: S9, S10, and the search half of S8

**Deferred to Functional Design**: the mood scale's actual values, and the rule for deriving one day-level mood indicator from several entries with different moods. The interface returns a single derived indicator; the rule behind it is open.

**Note on sanitisation**: storing markdown as written and sanitising at render is deliberate. It keeps the user's text intact and puts the safety boundary at the point of danger, satisfying FR-4.7.

---

### AttachmentComponent

**Purpose**: Owns attachment metadata and delegates binaries to the storage port.

**Responsibilities**
- Attachment metadata lifecycle: filename, content type, size, storage reference
- Enforcing the 25MB per-file limit server-side
- Delegating binary read, write, and delete to `AttachmentStorePort`
- Cascading removal when the owning entry is deleted, leaving nothing orphaned

**Interface**: `AttachmentRepository` for metadata, `AttachmentStorePort` for binaries.

**Serves**: S11

**Why the port exists**: NFR-2.3 mandates it. Local filesystem now, S3 with presigned URLs after the AWS move, with no caller changes. Accepted risk R-1 (any file type accepted) is a policy decision recorded in the requirements, not a design flaw — the component enforces size, not type.

---

### ReflectionComponent

**Purpose**: Owns the reflection entity and its lifecycle. The application's only novel component.

**Responsibilities**
- Reflection lifecycle: persist, read, edit, delete
- Recording provenance: which model produced it and when
- Tracking whether the user has edited it
- Enforcing that regeneration over an edited reflection cannot proceed without explicit confirmation
- Guaranteeing nothing partial is ever persisted

**Interface**: `ReflectionRepository` for persistence. Depends on `PeriodSnapshotReader` for input and `ReflectionTranslator` for generation.

**Serves**: S12, S13, S14

**Structural guarantee**: generation returns a `Result`. Persistence happens only on the success branch. A failed or timed-out generation therefore cannot write, which is how S14's "existing reflection left intact" and "no partial saves" criteria are enforced by shape rather than by remembering to check.

**Deferred to Functional Design**: prompt content, retry policy, token budgeting per horizon.

---

### PeriodComponent

**Purpose**: The single source of truth for period boundary arithmetic.

**Responsibilities**
- Resolving a date and a horizon into a concrete period with start and end
- Iterating a period's constituent parts: days in a week, days in a month, months in a year
- Adjacent period navigation, forward and backward
- Producing display labels for periods

**Interface**: pure functions, no persistence, no dependencies.

**Serves**: every view story (S5 to S8) and every reflection story (S12 to S14) indirectly

**Why it is its own component**: four horizons share this logic. Two implementations of "the week containing this date" that disagree would produce a reflection covering a different range than the view that triggered it. Exactly one implementation exists.

---

### PeriodSnapshotReader

**Purpose**: Assembles period-shaped reads across every domain. The read side of the deliberate read/write asymmetry established by Q4:C.

**Responsibilities**
- Producing a `PeriodSnapshot` for any period: its tasks with completion state, its goals, its journal entries, its mood ratings
- Serving both reflection generation and the calendar views from one code path
- Reporting whether a period is empty

**Interface**: depends on `TaskRepository`, `GoalRepository`, and `JournalRepository` for reads. Writes nothing, ever.

**Serves**: S5 to S8 (views), S12 (reflection input)

**Why it exists**: the Week, Month, and Year views need substantially the same aggregate reflection needs. Two implementations would drift, and a view disagreeing with the reflection about what happened in a week is a genuinely confusing bug. Its emptiness check is also what lets S14 refuse to reflect on a period the user did not live.

---

### AccountComponent

**Purpose**: The single account and its sessions.

**Responsibilities**
- Credential verification against a stored password hash
- Session creation, validation, expiry, and explicit logout
- Exposing authentication state to the route layer

**Interface**: `AccountRepository` for persistence.

**Serves**: S15

**Constraints from requirements**: exactly one account, no registration flow, no email-based reset (FR-7.2). Password hashed with a modern algorithm (FR-7.3). Failed login messages must not reveal which field was wrong.

---

### DataPortabilityComponent

**Purpose**: Complete export and complete erasure across every domain.

**Responsibilities**
- Assembling a full export covering all entities and attachment binaries
- Performing genuine deletion, including attachment files on disk, not soft-delete flags
- Maintaining the contributor registry that keeps both operations complete

**Interface**: depends on the contributor registry, not on individual domains.

**Serves**: S16

**The completeness mechanism**, which is the only reason this component needs a design rather than a function: each domain registers an `ExportContributor` and an `ErasureContributor`. `DataPortabilityComponent` iterates the registry and knows nothing about individual domains. A new entity is added by registering a contributor, and a test asserts every persisted model has one. This is what stops FR-8.2 silently breaking when the schema grows — the failure mode becomes a failing test rather than a quietly incomplete export.

---

## Ports

Both mandated by NFR-2.3. The rule is that swapping the implementation changes no call site.

### AttachmentStorePort

| | |
|---|---|
| **Purpose** | Binary storage, abstracted from where the bytes live |
| **Local implementation** | Filesystem under a configured data directory |
| **AWS implementation** | Private S3 bucket with presigned URLs |
| **Leak check** | No path, bucket name, or filesystem concept appears in the port's signatures. Callers hold an opaque storage reference |

### AiProviderPort

| | |
|---|---|
| **Purpose** | Text generation, abstracted from provider |
| **Implementation** | `BedrockAiProvider`, the only one in this build |
| **Shape** | Generic. Takes a prompt and generation parameters, returns text or a typed failure. Knows nothing about reflections, periods, or moods |
| **Owns** | Transport concerns only: the call, the timeout, mapping provider errors to the `AiError` union |
| **Leak check** | No Bedrock type, model identifier, or AWS SDK type crosses the port boundary |

**Q5 decision**: generic port with a reflection-aware translator above it, decided by AI on "continue" rather than by the user. Recorded in the design plan Section 7 and reversible until Code Generation.

---

## ReflectionTranslator

Not a port. A component sitting between `ReflectionService` and `AiProviderPort`.

**Responsibilities**
- Loading prompt templates from dedicated version-controlled files, per NFR-6.2
- Rendering a `PeriodSnapshot` into a prompt for the relevant horizon
- Parsing the response into the three-section structure S12 requires: summary, patterns, suggested adjustments
- Rejecting a response that does not parse into that structure, so a malformed generation fails rather than persisting as a broken reflection

**Why it is separate**: prompts will be iterated on constantly. Keeping them out of both the service and the port means the thing that changes most often is isolated from the things that should stay stable.

---

## Repositories

Per Q2:A — explicit interfaces, Prisma behind them. One per domain: `TaskRepository`, `GoalRepository`, `JournalRepository`, `AttachmentRepository`, `ReflectionRepository`, `AccountRepository`.

Each is an interface in its feature directory with a Prisma-backed implementation. Domain code depends on the interface only.

**Note on this choice**: the user revised Q2 from C to A. My recommendation had been against a repository layer, on the grounds that Prisma's provider mechanism already handles the SQLite-to-PostgreSQL swap. The counter-argument, which I under-weighted: the interfaces give clean test doubles without a test database, which serves NFR-6.4, and consistency with the two mandated ports is worth something in itself. Both sides are recorded in the design plan.

---

## Story Coverage

| Story | Components |
|---|---|
| S1 Manage daily tasks | TaskComponent |
| S2 See unfinished work | TaskComponent, PeriodComponent |
| S3 Manage goals | GoalComponent |
| S4 Connect tasks to goals | GoalComponent, TaskComponent |
| S5 Today at a glance | PeriodSnapshotReader, PeriodComponent, all domains |
| S6 Week view | PeriodSnapshotReader, PeriodComponent |
| S7 Month and year views | PeriodSnapshotReader, PeriodComponent, JournalComponent (mood indication) |
| S8 Navigate and search | PeriodComponent, JournalComponent |
| S9 Write entries | JournalComponent |
| S10 Record mood | JournalComponent |
| S11 Attach files | AttachmentComponent, AttachmentStorePort |
| S12 Generate reflection | ReflectionComponent, ReflectionTranslator, AiProviderPort, PeriodSnapshotReader |
| S13 Keep, revise, discard | ReflectionComponent |
| S14 Generation failures | ReflectionComponent, ReflectionTranslator, AiProviderPort, PeriodSnapshotReader |
| S15 Private behind login | AccountComponent |
| S16 Export or erase | DataPortabilityComponent, contributor registry, AttachmentStorePort |

Every component traces to at least one story. Every story has at least one component.
