# Database Migrations — Unit 1

**Step 3 of the Unit 1 code generation plan.**

## Migration created

`prisma/migrations/20260805183947_initial_schema/migration.sql`

All nine entities in one migration, per Q2:B. Applied and verified against a fresh SQLite database.

## Tables

| Table | Behaviour arrives | Rows in Unit 1 |
|---|---|---|
| `Account` | Unit 1 | 1, created by seed |
| `Session` | Unit 1 | Yes |
| `Task` | Unit 1 | Yes |
| `Goal` | Unit 1 | Yes |
| `Entry` | Unit 2 | **None** — read paths live, no writer |
| `Tag` | Unit 2 | **None** |
| `EntryTag` | Unit 2 | **None** |
| `Attachment` | Unit 2 | **None** |
| `Reflection` | Unit 3 | **None** |

Five tables are deliberately inert. `PeriodSnapshotReader` reads `Entry` and its `moodRating` from Unit 1 onward per Q2:B, which is why Step 18 seeds `Entry` rows directly in tests — those read paths must be verified before a UI exercises them.

## Constraints verified present

**Unique (6)**: `Account.username`, `Session.token`, `Task(plannedDate, position)`, `Tag.name`, `Attachment.storageRef`, `Reflection(horizon, periodStart)`

**Indexes (9)**: `Session.expiresAt`, `Task(completedAt, plannedDate)`, `Task.goalId`, `Goal(scope, periodStart)`, `Goal.parentGoalId`, `Entry.entryDate`, `Entry.moodRating`, `EntryTag.tagId`, `Attachment.entryId`

Each index serves a query the business logic actually performs — carry-over lookup, progress derivation, the child-goal deletion block, and period reads.

## Referential actions

| Relation | Action | Why |
|---|---|---|
| `Task.goal` | `SetNull` | GR-6: deleting a goal unlinks tasks, never deletes them |
| `Goal.parent` | `Restrict` | GR-5: deletion is blocked while children exist. The database enforces what the domain rule states |
| `Session.account` | `Cascade` | Sessions have no meaning without their account |
| `Attachment.entry` | `Cascade` | S11: nothing orphaned |
| `EntryTag` both sides | `Cascade` | Association rows have no standalone meaning |

`Restrict` on the goal hierarchy is worth noting: the blocking behaviour from Q4:A is enforced at two levels, in the domain rule for a good error message and in the database as a backstop.

## Deviations from the plan, recorded

Three things differed from what Step 2 anticipated. None changes the design.

**1. Prisma 7 removed `url` from the schema datasource block.** Connection details now live in `prisma.config.ts`, and the runtime client takes a driver adapter. Discovered by running `prisma validate`, which failed with error P1012 naming the change. `prisma.config.ts` was added and reads `DATABASE_URL` from the environment, so NFR-2.1's requirement that the URL come from configuration is still met.

**2. Prisma 7 generates a TypeScript client to a project directory** rather than into `node_modules/.prisma`. Output is `src/generated/prisma`, which `.gitignore` excludes.

**3. SQLite now requires a driver adapter.** `@prisma/adapter-better-sqlite3` plus `better-sqlite3` are direct dependencies. The adapter depends on `better-sqlite3@^12.6.0`, so the top-level pin was corrected from 13.0.3 to 12.11.1 to dedupe — the original pin would have installed two copies with the adapter using the one I had not pinned.

## PostgreSQL swap at the AWS move

What changes:
- `provider = "sqlite"` becomes `provider = "postgresql"` in the schema
- `@prisma/adapter-better-sqlite3` is replaced by the PostgreSQL adapter in `src/shared/db/client.ts`
- `DATABASE_URL` becomes a connection string

What does not change: every model, every index, every constraint, and every query. This is the mechanism NFR-2.2 relies on.

One caveat worth recording rather than discovering later: SQLite stores `DateTime` without timezone information and is more permissive about types than PostgreSQL. The swap should be exercised against a real PostgreSQL instance before being trusted, not assumed to be free.
