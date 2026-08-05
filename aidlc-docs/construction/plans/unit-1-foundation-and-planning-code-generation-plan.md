# Code Generation Plan — Unit 1: Foundation and Planning

**Phase**: 🟢 CONSTRUCTION
**Unit**: Unit 1 — Foundation and Planning (1 of 3)
**Stage**: Code Generation, Part 1 (Planning)
**Status**: Awaiting approval
**Date**: 2026-08-05T18:19:02Z

> **This plan is the single source of truth for Code Generation.** Part 2 executes these steps in order and nothing else. No step is skipped, reordered, or improvised. Each is marked `[x]` immediately on completion.

---

## Unit Context

### Stories implemented

| Story | Title | Notes |
|---|---|---|
| S1 | Manage my daily tasks | Full |
| S2 | See what I did not finish | Full |
| S3 | Manage goals across week, month, and year | Full, with the amended child-goal deletion behaviour |
| S4 | Connect my tasks to my goals and see real progress | Full |
| S5 | See today at a glance | Full, with placeholders for journal and reflection panels |
| S6 | See my week | Full, with a reflection placeholder |
| S7 | See my month and my year | Full. Mood indication renders but stays empty until Unit 2 |
| S8 | Navigate anywhere and find my past writing | **Navigation criteria only.** Search completes in Unit 2 |
| S15 | Keep my journal private | Full |

### Dependencies on other units

**None.** Unit 1 is the foundation and depends on nothing.

### What later units will depend on from this unit

Interfaces that must be right now, because Units 2 and 3 build against them:

- Complete Prisma schema, all nine entities
- `Result` type and the full `AppError` union, including Unit 3's error kinds
- Shared Zod primitives
- `PeriodComponent`
- `PeriodSnapshotReader`, fully featured including journal read paths
- `ContributorRegistry` interface
- Authentication and session middleware

### Database entities owned by this unit

**Behaviour owned**: `Account`, `Session`, `Task`, `Goal`
**Tables created but inert**: `Entry`, `Tag`, `EntryTag`, `Attachment`, `Reflection`

All nine are created here, per Q2:B.

### Service boundaries

`TaskService`, `GoalService`, `AccountService`. Each is the sole entry point to its domain. `PeriodSnapshotReader` serves period-shaped reads directly, bypassing services, per the approved read/write asymmetry.

---

## Code Location

| What | Where |
|---|---|
| **Workspace root** | `/Users/jane/kir/ideation-portal` |
| **Application code** | `src/` at workspace root |
| **Tests** | `tests/` at workspace root |
| **Schema and migrations** | `prisma/` at workspace root |
| **Config** | workspace root and `config/` |
| **Documentation** | `aidlc-docs/construction/unit-1-foundation-and-planning/code/` — markdown only |

**Never** application code in `aidlc-docs/`. Structure follows the greenfield single-unit pattern with feature subdirectories, per the documented deviation in `unit-of-work.md`.

---

## Dependency Versions

Exact pinned versions are required by NFR-1.1 — no carets, no ranges.

**I do not know the current stable versions from memory**, and inventing them would produce a `package.json` that either fails to install or silently pulls something unintended. Step 1 therefore resolves each version against the npm registry at generation time and pins what it finds. Packages to be pinned: `next`, `react`, `react-dom`, `typescript`, `prisma`, `@prisma/client`, `zod`, `argon2`, `tailwindcss`, `vitest`, and their required peers.

---

# Execution Steps

## Phase A — Project Structure Setup

### Step 1 — Scaffold the project
- [x] Resolve and pin exact versions for all dependencies against the npm registry
- [x] Create `package.json` with pinned versions and scripts: `dev`, `build`, `start`, `test`, `test:run`, `lint`, `db:migrate`, `db:seed`
- [x] Create `tsconfig.json` — strict mode on
- [x] Create `next.config.ts`
- [x] Create `tailwind.config.ts` and `postcss.config.mjs`
- [x] Create `vitest.config.ts`
- [x] Create `.gitignore` — must include `.env`, `node_modules`, `.next`, `*.db`, and the attachment data directory
- [x] Create `.env.example` — `DATABASE_URL`, `ATTACHMENT_DIR`, `SESSION_LIFETIME_DAYS`, `RECENT_CARRYOVER_WINDOW_DAYS`, plus commented Unit 3 Bedrock placeholders
- [x] Create the directory skeleton under `src/`, `tests/`, `prisma/`
- [x] **Verify**: `npm install` completes and `npx tsc --noEmit` passes on the empty skeleton

**Serves**: all stories. **Requirement**: NFR-1.1, NFR-3.4.

## Phase B — Database

### Step 2 — Prisma schema and migration
- [x] Create `prisma/schema.prisma` with all nine entities exactly as specified in `domain-entities.md`
- [x] Set provider to `sqlite`, URL from `DATABASE_URL`
- [x] Define every attribute with correct nullability — `Task.completedAt`, `Entry.moodRating`, `Goal.parentGoalId`, `Goal.completedAt`, `Reflection.lastEditedAt` nullable; all three `Reflection` body sections **non-nullable**
- [x] Define relationships and cascade behaviour: `Goal` deletion sets `Task.goalId` null; `Entry` deletion cascades to `Attachment` and `EntryTag`
- [x] Define all nine indexes from `domain-entities.md`
- [x] Define unique constraints: `Account.username`, `Session.token`, `Task(plannedDate, position)`, `Tag.name`, `Attachment.storageRef`, `Reflection(horizon, periodStart)`
- [x] Generate the initial migration
- [x] **Verify**: migration applies to a fresh database; `prisma validate` passes

**Serves**: all stories. **Requirement**: NFR-2.5.

### Step 3 — Database migration summary
- [x] Write `aidlc-docs/construction/unit-1-foundation-and-planning/code/database-migrations.md` — entities created, which are inert, index rationale, how the PostgreSQL swap will work

## Phase C — Shared Foundations

### Step 4 — Result, errors, and configuration
- [x] `src/shared/result/result.ts` — `Result<T,E>`, `ok`, `err`, and helpers
- [x] `src/shared/result/app-error.ts` — the complete `AppError` union **including Unit 3 kinds** (`EmptyPeriod`, `AiUnavailable`, `AiTimeout`, `MalformedAiResponse`, `EditWouldBeLost`), so no Unit 1 file needs editing in Unit 3
- [x] `src/shared/config/config.ts` — typed environment access, fails fast on missing required variables. Houses `RECENT_CARRYOVER_WINDOW_DAYS` and `SESSION_LIFETIME_DAYS` as named constants
- [x] `src/shared/db/client.ts` — Prisma client construction and lifecycle

**Requirement**: XR-1, NFR-3.4, TR-6.

### Step 5 — Shared validation primitives
- [x] `src/shared/validation/primitives.ts` — reusable Zod pieces: trimmed non-empty string with max length, ISO date, ISO datetime, mood rating, goal scope, horizon
- [x] Derive TypeScript types from schemas rather than declaring them twice

**Requirement**: XR-2, Q8:A.

### Step 6 — Contributor registry interface
- [x] `src/shared/portability/contributor-registry.ts` — `ExportContributor`, `ErasureContributor`, `ContributorRegistry`, and a module-level registry instance
- [x] No consumer here. Unit 3 supplies it

**Requirement**: Q3:A, FR-8.2.

## Phase D — Period Component

### Step 7 — PeriodComponent
- [x] `src/shared/period/period.ts` — types `Horizon`, `Period`
- [x] `src/shared/period/period-component.ts` — `resolve`, `next`, `previous`, `contains`, `daysIn`, `weeksIn`, `monthsIn`, `label`, exactly per Algorithm 1
- [x] Monday-start ISO 8601 weeks, per PR-1
- [x] Derive `next` and `previous` from `resolve` so month-length and leap-year logic exists once
- [x] Pure functions only — no I/O, no dates read from the ambient clock inside the functions

**Serves**: S5, S6, S7, S8. **Requirement**: PR-1 to PR-6.

### Step 8 — PeriodComponent tests
- [x] `tests/unit/period-component.test.ts`
- [x] Week boundaries including a year-crossing week
- [x] Month boundaries including February in a leap year and a non-leap year
- [x] `weeksIn` returns complete weeks with adjacent-month days, per PR-4
- [x] `next`/`previous` across month, year, and leap boundaries
- [x] Labels for all four horizons

### Step 9 — Period summary
- [x] Write `aidlc-docs/construction/unit-1-foundation-and-planning/code/period-component.md`

## Phase E — Repository Layer

### Step 10 — Repository interfaces and implementations
- [x] `src/features/tasks/task-repository.ts` — interface plus Prisma implementation
- [x] `src/features/goals/goal-repository.ts` — interface plus Prisma implementation
- [x] `src/features/account/account-repository.ts` — interface plus Prisma implementation, covering `Account` and `Session`
- [x] Interfaces expose only what the domain needs. No Prisma types in any signature
- [x] Position maintenance queries for tasks: append, shift up, shift down, rewrite order

**Serves**: S1 to S4, S15. **Requirement**: Q2:A, NFR-2.2.

### Step 11 — Repository tests
- [x] `tests/integration/task-repository.test.ts`, `goal-repository.test.ts`, `account-repository.test.ts`
- [x] Run against a temporary SQLite file, created and destroyed per test run
- [x] Assert the position invariant `0..n-1` holds after append, delete, reorder, and move
- [x] Assert `Goal` deletion sets `Task.goalId` null rather than deleting tasks

### Step 12 — Repository summary
- [x] Write `aidlc-docs/construction/unit-1-foundation-and-planning/code/repository-layer.md`

## Phase F — Business Logic

### Step 13 — TaskComponent and TaskService
- [x] `src/features/tasks/task-component.ts` — TR-1 to TR-12
- [x] `src/features/tasks/task-service.ts` — orchestration, `Result` returns
- [x] `src/features/tasks/task-schemas.ts` — Zod schemas for create, update, move, reorder
- [x] Algorithm 2 carry-over assembly, including the 7-day grouping split
- [x] Algorithm 5 reordering and moving, with move placing the task at position 0 per TR-10
- [x] Completion sets `completedAt` only, never touching `plannedDate`, per TR-4

**Serves**: S1, S2. **Requirement**: TR-1 to TR-12.

### Step 14 — GoalComponent and GoalService
- [x] `src/features/goals/goal-component.ts` — GR-1 to GR-10
- [x] `src/features/goals/goal-service.ts`
- [x] `src/features/goals/goal-schemas.ts`
- [x] `GoalProgress` as a discriminated union with a `noLinkedTasks` variant, per GR-8
- [x] **No `setProgress` capability anywhere**, per GR-9
- [x] Algorithm 4 deletion: blocked by child goals per GR-5, warn-then-unlink for tasks per GR-6
- [x] Period normalisation on save via `PeriodComponent`, per GR-2

**Serves**: S3, S4. **Requirement**: GR-1 to GR-10.

### Step 15 — AccountComponent and AccountService
- [x] `src/features/account/account-component.ts` — AR-1 to AR-6
- [x] `src/features/account/account-service.ts`
- [x] `src/features/account/account-schemas.ts`
- [x] Argon2id hashing, per AR-2
- [x] Algorithm 7 session validation with the 30-day sliding window
- [x] Login failure undifferentiated, with a dummy verify on the unknown-username path so timing does not leak, per AR-3
- [x] **No registration capability**, per AR-6

**Serves**: S15. **Requirement**: AR-1 to AR-6.

### Step 16 — PeriodSnapshotReader
- [x] `src/shared/readmodel/period-snapshot-reader.ts` — Algorithm 6, fully featured
- [x] Reads tasks, goals, **entries, and moods** — journal paths included now, per Q2:B
- [x] `isEmpty` counts tasks, goals, and entries, so Unit 3's empty-period check needs no change later
- [x] Read-only: no write method exists on the interface
- [x] `goalsInScopeFor` per Algorithm 6

**Serves**: S5 to S7, and Unit 3's reflection input. **Requirement**: Algorithm 6, Q2:B.

### Step 17 — Export and erasure contributors for Unit 1 entities
- [x] `src/features/tasks/task-contributors.ts`
- [x] `src/features/goals/goal-contributors.ts`
- [x] `src/features/account/account-contributors.ts` — export excludes `passwordHash` and session tokens
- [x] Register all of them at application startup

**Requirement**: Q3:A, FR-8.1, FR-8.2.

### Step 18 — Business logic tests
- [x] `tests/unit/task-component.test.ts` — every TR rule, especially TR-4 planned-date preservation and TR-6 grouping
- [x] `tests/unit/goal-component.test.ts` — progress derivation including `noLinkedTasks`, GR-3 nesting rejection, GR-5 deletion blocked by children, GR-6 unlink-not-delete, GR-10 completion with no tasks
- [x] `tests/unit/account-component.test.ts` — hashing, sliding expiry, undifferentiated failure
- [x] **`tests/integration/period-snapshot-reader.test.ts` — seeds `Entry` rows directly and asserts entries and moods are returned correctly grouped.** This is the mandated Unit 1 exit criterion covering code that no UI exercises yet
- [x] Assert every invariant listed in `business-logic-model.md`

### Step 19 — Business logic summary
- [x] Write `aidlc-docs/construction/unit-1-foundation-and-planning/code/business-logic.md`

## Phase G — Server Actions Layer

### Step 20 — Server Actions and auth middleware
- [x] `src/app/actions/task-actions.ts` — create, update, setComplete, delete, reorder, move, linkToGoal
- [x] `src/app/actions/goal-actions.ts` — create, update, setComplete, setParent, delete
- [x] `src/app/actions/account-actions.ts` — logIn, logOut
- [x] `src/middleware.ts` — session validation on every content route, per AR-1
- [x] Each action: validate with the shared schema, call exactly one service method, translate `Result` into a UI-consumable shape
- [x] No repository or Prisma access above the service layer

**Serves**: all Unit 1 stories. **Requirement**: Q6:C, service boundary rules.

### Step 21 — Server Actions tests
- [x] `tests/integration/task-actions.test.ts`, `goal-actions.test.ts`, `account-actions.test.ts`
- [x] Assert validation rejection before any service call
- [x] Assert unauthenticated access is refused
- [x] Assert `Result` failures translate to error shapes rather than throwing

### Step 22 — Actions summary
- [x] Write `aidlc-docs/construction/unit-1-foundation-and-planning/code/server-actions.md`

## Phase H — Frontend

### Step 23 — Shell, layout, and login
- [x] `src/app/layout.tsx`, `src/app/globals.css`
- [x] `src/app/login/page.tsx` and `src/features/account/components/login-form.tsx`
- [x] `src/app/(app)/layout.tsx` — authenticated layout
- [x] `src/components/top-bar.tsx`, `horizon-tabs.tsx`, `period-navigator.tsx`
- [x] Tab bar per Q11:B, with header date controls
- [x] Horizon switching preserves the anchor date
- [x] `data-testid` on every interactive element, per the naming convention

**Serves**: S8 navigation, S15. **Requirement**: Q11:B, frontend-components.md.

### Step 24 — Today view and task components
- [x] `src/app/(app)/today/page.tsx`
- [x] `src/features/tasks/components/task-list.tsx`, `task-row.tsx`, `task-quick-add.tsx`, `task-editor-dialog.tsx`
- [x] `src/features/tasks/components/carried-over-panel.tsx` — renders nothing when empty per TR-7; groups older tasks per TR-6
- [x] `src/features/goals/components/goal-summary-row.tsx`, `week-goals-panel.tsx`
- [x] Placeholder `day-entries-panel.tsx` (Unit 2) and `day-reflection-panel.tsx` (Unit 3)
- [x] Keyboard alternative to drag-reorder

**Serves**: S1, S2, S5.

### Step 25 — Week, Month, and Year views
- [x] `src/app/(app)/week/page.tsx`, `month/page.tsx`, `year/page.tsx`
- [x] `src/components/views/week-day-column.tsx`, `month-grid.tsx`, `month-day-cell.tsx`, `year-month-card.tsx`
- [x] Month grid renders complete Monday-to-Sunday rows with adjacent-month days de-emphasised, per PR-4
- [x] `MonthDayCell` renders the mood affordance, which stays empty until Unit 2
- [x] Reflection panel placeholders on all three views

**Serves**: S6, S7.

### Step 26 — Shared UI components
- [x] `src/components/goal-progress-indicator.tsx` — union-typed prop; `noLinkedTasks` renders text and **no bar**, per GR-8
- [x] `src/components/confirm-dialog.tsx`
- [x] `src/components/error-banner.tsx` — renders blocked-deletion errors naming the blocking children
- [x] `src/features/goals/components/goal-editor-dialog.tsx` — parent options filtered to legal scopes per GR-3
- [x] Focus trapping and restoration in dialogs

**Serves**: S3, S4. **Requirement**: GR-8, GR-5, accessibility measures.

### Step 27 — Frontend tests
- [x] `tests/unit/components/` — `GoalProgressIndicator` never renders a bar for `noLinkedTasks`; `CarriedOverPanel` renders nothing when empty; `HorizonTabs` preserves the anchor date
- [x] Assert `data-testid` attributes are present and stable

### Step 28 — Frontend summary
- [x] Write `aidlc-docs/construction/unit-1-foundation-and-planning/code/frontend-components.md`

## Phase I — Provisioning and Documentation

### Step 29 — Account provisioning
- [x] `prisma/seed.ts` — creates the single account from environment variables, Argon2id hashed
- [x] Refuses to run if an account already exists
- [x] Never logs the password

**Requirement**: AR-6, FR-7.2.

### Step 30 — README and documentation
- [x] `README.md` — prerequisites, install, environment setup, migration, seeding, running, testing
- [x] Document that Bedrock credentials are **not** needed until Unit 3
- [x] `aidlc-docs/construction/unit-1-foundation-and-planning/code/unit-1-summary.md` — every file created, story coverage, what works, what is deliberately inert

**Requirement**: NFR-6.5.

### Step 31 — Deployment artifacts
- [x] Finalise npm scripts as the run interface
- [x] `config/README.md` documenting every environment variable
- [x] Record that no cloud deployment artifacts are produced, because Infrastructure Design is skipped and this build is local

**Requirement**: execution plan decision to skip Infrastructure Design.

## Phase J — Verification

### Step 32 — Build and typecheck
- [x] `npx tsc --noEmit` passes with zero errors
- [x] `npm run build` succeeds
- [x] `npm run test:run` passes

### Step 33 — Exit criteria check
- [x] Walk every Unit 1 exit criterion from `unit-of-work.md` and record pass or fail for each
- [x] Any failure is fixed before the stage is presented as complete
- [x] Mark stories S1 to S8 and S15 `[x]` in `unit-of-work-story-map.md`

---

## Story Traceability

| Story | Steps |
|---|---|
| S1 | 2, 10, 13, 18, 20, 24, 27 |
| S2 | 2, 10, 13, 18, 20, 24, 27 |
| S3 | 2, 10, 14, 18, 20, 26, 27 |
| S4 | 2, 10, 13, 14, 18, 20, 26, 27 |
| S5 | 7, 16, 23, 24 |
| S6 | 7, 16, 23, 25 |
| S7 | 7, 16, 23, 25 |
| S8 (navigation) | 7, 8, 23 |
| S15 | 2, 10, 15, 18, 20, 23, 29 |

---

## Scope

| Measure | Count |
|---|---|
| Steps | 33, across 10 phases |
| Stories | 9 |
| Entities created | 9, of which 4 have behaviour in this unit |
| Business rules implemented | 38 |
| Algorithms implemented | 7 |
| Estimated source files | roughly 55 to 65 |
| Estimated test files | roughly 12 to 15 |

**Order matters.** Foundations before domain logic, domain logic before actions, actions before UI. Tests follow the layer they cover rather than being deferred to the end, so a broken foundation surfaces before it has been built on.

---

## Deliberate Exclusions

| Excluded | Reason |
|---|---|
| Journal, attachment, reflection **behaviour** | Units 2 and 3. Their tables exist here |
| Journal search | Unit 2 completes S8 |
| Bedrock, AI provider, prompts | Unit 3 |
| `AttachmentStorePort` implementation | Unit 2 |
| `DataPortabilityComponent` | Unit 3 consumes the registry defined here |
| Cloud deployment artifacts | Infrastructure Design skipped; build is local |
| Encryption at rest | Deferred to the AWS phase, per CQ1:C |
