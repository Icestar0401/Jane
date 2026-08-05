# Component Methods — Daily Planner Application

**Stage**: INCEPTION — Application Design
**Date**: 2026-08-05T16:41:50Z

Method signatures with purpose and input/output types. **Detailed business rules are defined later, in Functional Design, per unit.** Where a rule would be needed to fully specify behaviour, it is marked `[FD]` and left open.

Signatures are TypeScript-shaped for concreteness but are design intent, not final code.

---

## Shared Types

```ts
// Identifiers — branded to prevent accidental substitution
type TaskId = string & { readonly __brand: 'TaskId' };
type GoalId = string & { readonly __brand: 'GoalId' };
type EntryId = string & { readonly __brand: 'EntryId' };
type AttachmentId = string & { readonly __brand: 'AttachmentId' };
type ReflectionId = string & { readonly __brand: 'ReflectionId' };

type IsoDate = string;            // YYYY-MM-DD, no time component
type IsoDateTime = string;        // full ISO 8601 instant

type Horizon = 'day' | 'week' | 'month' | 'year';
type GoalScope = 'week' | 'month' | 'year';

interface Period {
  horizon: Horizon;
  start: IsoDate;                 // inclusive
  end: IsoDate;                   // inclusive
  label: string;                  // display form, e.g. "Week of 3 Aug 2026"
}

// Ordinal scale. Actual values [FD]
type MoodRating = number & { readonly __brand: 'MoodRating' };

// Result convention per Q7:C — expected failures are values, bugs throw
type Result<T, E = AppError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

type AppError =
  | { kind: 'NotFound'; entity: string; id: string }
  | { kind: 'ValidationFailed'; issues: ValidationIssue[] }
  | { kind: 'FileTooLarge'; sizeBytes: number; limitBytes: number }
  | { kind: 'EmptyPeriod'; period: Period }
  | { kind: 'AiUnavailable'; detail: string }
  | { kind: 'AiTimeout'; elapsedMs: number }
  | { kind: 'MalformedAiResponse'; detail: string }
  | { kind: 'EditWouldBeLost'; reflectionId: ReflectionId }
  | { kind: 'NotAuthenticated' };
```

`EditWouldBeLost` and `EmptyPeriod` exist as first-class error kinds specifically so S13 and S14 are enforced by the type system rather than by discipline.

---

## TaskComponent

```ts
interface TaskComponent {
  create(input: CreateTaskInput): Promise<Result<Task>>;
  update(id: TaskId, input: UpdateTaskInput): Promise<Result<Task>>;
  delete(id: TaskId): Promise<Result<void>>;

  setComplete(id: TaskId, complete: boolean): Promise<Result<Task>>;

  reorderWithinDay(date: IsoDate, orderedIds: TaskId[]): Promise<Result<void>>;
  moveToDate(id: TaskId, date: IsoDate): Promise<Result<Task>>;

  linkToGoal(id: TaskId, goalId: GoalId | null): Promise<Result<Task>>;

  listForDate(date: IsoDate): Promise<Task[]>;
  listForPeriod(period: Period): Promise<Task[]>;
  listIncompleteBefore(date: IsoDate): Promise<Task[]>;   // serves S2
  listForGoal(goalId: GoalId): Promise<Task[]>;
}
```

| Method | Purpose | Notes |
|---|---|---|
| `create` | Add a task to a date | Title required and non-empty (FR-1.1) |
| `setComplete` | Toggle completion both ways | Whether the original date is preserved on completing a carried-over task is `[FD]` |
| `reorderWithinDay` | Persist explicit ordering | Takes the full ordered set to avoid partial-order ambiguity |
| `moveToDate` | Change a task's date without recreating it | FR-1.5 |
| `linkToGoal` | Attach or detach a goal | `null` detaches |
| `listIncompleteBefore` | The carry-over query for S2 | Range and cutoff rules `[FD]` |

---

## GoalComponent

```ts
interface GoalComponent {
  create(input: CreateGoalInput): Promise<Result<Goal>>;
  update(id: GoalId, input: UpdateGoalInput): Promise<Result<Goal>>;
  delete(id: GoalId): Promise<Result<GoalDeletionSummary>>;

  setComplete(id: GoalId, complete: boolean): Promise<Result<Goal>>;
  setParent(id: GoalId, parentId: GoalId | null): Promise<Result<Goal>>;

  listForPeriod(period: Period): Promise<Goal[]>;
  listByScope(scope: GoalScope, period: Period): Promise<Goal[]>;

  getProgress(id: GoalId): Promise<Result<GoalProgress>>;
}

type GoalProgress =
  | { kind: 'derived'; completedTasks: number; totalTasks: number; fraction: number }
  | { kind: 'noLinkedTasks' };
```

| Method | Purpose | Notes |
|---|---|---|
| `delete` | Remove a goal | Returns a summary of affected children and tasks so the UI can warn before confirming (FR-2.3 story criteria). Tasks are unlinked, never deleted |
| `setParent` | Upward nesting | Which pairings are legal, and cycle prevention, are `[FD]` |
| `getProgress` | Derived progress only | The union makes `noLinkedTasks` structurally distinct from zero, so the S4 criterion cannot be violated by accident. Whether it displays as "no linked tasks" and what the fraction formula is are `[FD]` |

There is deliberately **no** `setProgress`. FR-2.5 requires progress be derived, and the absence of a setter enforces it rather than documenting it.

---

## JournalComponent

```ts
interface JournalComponent {
  create(input: CreateEntryInput): Promise<Result<Entry>>;
  update(id: EntryId, input: UpdateEntryInput): Promise<Result<Entry>>;
  delete(id: EntryId): Promise<Result<void>>;

  setMood(id: EntryId, mood: MoodRating | null): Promise<Result<Entry>>;
  setTags(id: EntryId, tags: string[]): Promise<Result<Entry>>;

  listForDate(date: IsoDate): Promise<Entry[]>;
  listForPeriod(period: Period): Promise<Entry[]>;

  search(query: EntrySearchQuery): Promise<Entry[]>;
  listAllTags(): Promise<TagSummary[]>;

  deriveDayMood(date: IsoDate): Promise<MoodRating | null>;
}
```

| Method | Purpose | Notes |
|---|---|---|
| `setMood` | Attach or clear a mood | `null` means no mood, which FR-4.4 requires be distinct from a neutral value |
| `setTags` | Replace the tag set | Full-set semantics avoid add/remove ordering issues |
| `search` | Text and tag search | Serves S8. Matching strategy `[FD]` |
| `deriveDayMood` | One indicator for a day with several entries | Returns `null` when no entry has a mood. **The derivation rule is `[FD]`** — latest, mean, and most extreme are all defensible and the choice is open |

Markdown is stored as written. Sanitisation is a render-layer concern, not a component method.

---

## AttachmentComponent

```ts
interface AttachmentComponent {
  attach(entryId: EntryId, file: IncomingFile): Promise<Result<Attachment>>;
  delete(id: AttachmentId): Promise<Result<void>>;
  listForEntry(entryId: EntryId): Promise<Attachment[]>;
  openStream(id: AttachmentId): Promise<Result<AttachmentStream>>;
  deleteAllForEntry(entryId: EntryId): Promise<Result<void>>;
}

interface IncomingFile {
  filename: string;
  contentType: string;
  sizeBytes: number;
  stream: ReadableStream;
}
```

| Method | Purpose | Notes |
|---|---|---|
| `attach` | Store binary and metadata | Returns `FileTooLarge` above 25MB (FR-5.2). Any content type accepted, per accepted risk R-1 |
| `openStream` | Read for download | Callers set `Content-Disposition: attachment` (FR-5.6). Never rendered inline by the server |
| `deleteAllForEntry` | Cascade on entry deletion | Exists so nothing is orphaned (S11 criterion) |

---

## PeriodComponent

Pure functions. No persistence, no async.

```ts
interface PeriodComponent {
  resolve(horizon: Horizon, date: IsoDate): Period;
  next(period: Period): Period;
  previous(period: Period): Period;
  contains(period: Period, date: IsoDate): boolean;
  daysIn(period: Period): IsoDate[];
  monthsIn(yearPeriod: Period): Period[];
  weeksIn(monthPeriod: Period): Period[];
  label(period: Period): string;
}
```

Week start day, and how partial weeks at month boundaries are handled, are `[FD]`. The design requires only that exactly one implementation answers these questions.

---

## PeriodSnapshotReader

```ts
interface PeriodSnapshotReader {
  read(period: Period): Promise<PeriodSnapshot>;
  isEmpty(period: Period): Promise<boolean>;
}

interface PeriodSnapshot {
  period: Period;
  tasks: TaskSummary[];
  goals: GoalSummary[];
  entries: EntrySummary[];
  moods: { date: IsoDate; rating: MoodRating }[];
  taskStats: { total: number; completed: number };
}
```

Read-only by construction — no write method exists on the interface. Serves both the calendar views and reflection input assembly, which is the point of Q4:C.

`isEmpty` is what lets `ReflectionService` return `EmptyPeriod` before spending a Bedrock call, satisfying S14's first criterion and avoiding a pointless paid API call.

---

## ReflectionComponent

```ts
interface ReflectionComponent {
  get(period: Period): Promise<Reflection | null>;
  save(input: SaveReflectionInput): Promise<Result<Reflection>>;
  applyUserEdit(id: ReflectionId, body: ReflectionBody): Promise<Result<Reflection>>;
  delete(id: ReflectionId): Promise<Result<void>>;
}

interface Reflection {
  id: ReflectionId;
  period: Period;
  body: ReflectionBody;
  provenance: { modelId: string; generatedAt: IsoDateTime };
  isUserEdited: boolean;
  lastEditedAt: IsoDateTime | null;
}

interface ReflectionBody {
  summary: string;
  patterns: string;
  suggestedAdjustments: string;
}
```

`ReflectionBody` has three required fields rather than one free-text blob. That is how S12's three-section requirement becomes structural — a response that will not parse into these three cannot be constructed, so it cannot be saved.

`applyUserEdit` is separate from `save` because it must set `isUserEdited`. One combined method would make it possible to save an edit without marking it, which is precisely what S13 forbids.

---

## ReflectionTranslator

```ts
interface ReflectionTranslator {
  buildPrompt(snapshot: PeriodSnapshot): PromptRequest;
  parseResponse(raw: string): Result<ReflectionBody, AppError>;
}
```

| Method | Purpose |
|---|---|
| `buildPrompt` | Render a snapshot into a prompt using the template for that horizon, loaded from a version-controlled file per NFR-6.2 |
| `parseResponse` | Parse into the three-section body, returning `MalformedAiResponse` when it will not parse — so a broken generation fails cleanly instead of persisting as a damaged reflection |

Prompt content and horizon-specific template differences are `[FD]`.

---

## AiProviderPort

```ts
interface AiProviderPort {
  generate(request: PromptRequest): Promise<Result<string, AiError>>;
}

interface PromptRequest {
  prompt: string;
  maxOutputTokens: number;
  temperature: number;
  timeoutMs: number;
}

type AiError =
  | { kind: 'AiUnavailable'; detail: string }
  | { kind: 'AiTimeout'; elapsedMs: number };
```

Generic by design. No reflection, period, or mood concept appears. No Bedrock or AWS SDK type crosses the boundary. Timeout is included because it is a transport concern; retry policy and token budgeting are `[FD]`.

---

## AttachmentStorePort

```ts
interface AttachmentStorePort {
  put(content: ReadableStream, meta: StoredObjectMeta): Promise<Result<StorageRef>>;
  get(ref: StorageRef): Promise<Result<ReadableStream>>;
  delete(ref: StorageRef): Promise<Result<void>>;
}

type StorageRef = string & { readonly __brand: 'StorageRef' };
```

`StorageRef` is opaque. Callers cannot interpret it as a path or a key, which is what makes the local-to-S3 swap invisible above the port.

---

## AccountComponent

```ts
interface AccountComponent {
  verifyCredentials(username: string, password: string): Promise<Result<AccountId>>;
  createSession(accountId: AccountId): Promise<Result<Session>>;
  validateSession(token: string): Promise<Result<AccountId>>;
  endSession(token: string): Promise<Result<void>>;
  setPassword(accountId: AccountId, newPassword: string): Promise<Result<void>>;
}
```

`verifyCredentials` returns a single undifferentiated failure whether the username or the password was wrong, so the S15 criterion about not revealing which field failed is enforced by the signature. Hash algorithm choice and session duration are `[FD]`.

No `register` method exists — FR-7.2 specifies a single account with no registration flow. Initial account setup is a provisioning concern for Code Generation, not a runtime capability.

---

## DataPortabilityComponent

```ts
interface DataPortabilityComponent {
  exportAll(): Promise<Result<ExportBundle>>;
  eraseAll(confirmation: EraseConfirmation): Promise<Result<EraseSummary>>;
}

interface ExportContributor {
  readonly name: string;
  collect(): Promise<unknown>;
}

interface ErasureContributor {
  readonly name: string;
  erase(): Promise<void>;
}

interface ContributorRegistry {
  registerExport(c: ExportContributor): void;
  registerErasure(c: ErasureContributor): void;
  allExport(): ExportContributor[];
  allErasure(): ErasureContributor[];
}
```

`eraseAll` requires an explicit confirmation object rather than a boolean, so an accidental call with a default argument cannot destroy everything. Erasure is genuine deletion including attachment binaries, per FR-8.3.

The registry is the mechanism that keeps export complete as the schema grows. `DataPortabilityComponent` never names a domain; it iterates contributors. Export format and the completeness test are `[FD]`.

---

## Deferred to Functional Design

Collected for handover, so nothing here is mistaken for settled:

| Item | Component | Why deferred |
|---|---|---|
| Carried-over task date on completion | TaskComponent | Raised by S2, flagged as an open question in `stories.md` |
| Goal progress formula and no-tasks display | GoalComponent | Raised by S4 |
| Day-level mood derivation rule | JournalComponent | Raised by S10 |
| Mood scale values | JournalComponent | Requirements FR-4.5 requires fixed and ordinal, not specific values |
| Week start day, partial week handling | PeriodComponent | Not addressed by requirements |
| Prompt templates per horizon | ReflectionTranslator | Requires iteration against real data |
| Retry policy, token budgeting | AiProviderPort, ReflectionTranslator | NFR Requirements was skipped; these land in Functional Design |
| Password hash algorithm, session duration | AccountComponent | Requirements specify "modern", not which |
| Export format, completeness test | DataPortabilityComponent | Format needs to be documented, not chosen here |
| Goal nesting legality and cycle prevention | GoalComponent | Business rule |
| Search matching strategy | JournalComponent | Business rule |
