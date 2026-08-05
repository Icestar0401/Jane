# Unit 1 Code Generation Summary

**Unit**: Unit 1 — Foundation and Planning
**Date**: 2026-08-05
**Plan**: `aidlc-docs/construction/plans/unit-1-foundation-and-planning-code-generation-plan.md` — all 33 steps

## Verified state

| Measure | Result |
|---|---|
| `npx tsc --noEmit` | Clean |
| `npm run build` | Succeeds, 7 routes |
| `npm run test:run` | **104 passing**, 0 failing |
| Unauthenticated smoke test | 11/11 |
| Authenticated end-to-end test | 28/28 |
| Migration | Applied, 9 tables, 6 unique constraints, 9 indexes |
| Account provisioning | Verified working |

## Files created

### Configuration and build
`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.mts`, `prisma.config.ts`, `.gitignore`, `.env.example`, `README.md`, `config/README.md`

### Database
`prisma/schema.prisma`, `prisma/migrations/20260805183947_initial_schema/migration.sql`, `prisma/seed.ts`

### Shared foundations
- `src/shared/result/result.ts` — `Result`, constructors, helpers
- `src/shared/result/app-error.ts` — the complete `AppError` union including all five Unit 3 kinds
- `src/shared/config/config.ts` — typed environment access, named constants
- `src/shared/db/client.ts` — lazy Prisma client
- `src/shared/validation/primitives.ts` — shared Zod primitives
- `src/shared/period/period.ts`, `period-component.ts` — Algorithm 1
- `src/shared/readmodel/period-snapshot-reader.ts` — Algorithm 6
- `src/shared/portability/contributor-registry.ts`, `register-contributors.ts`

### Domains
- **Tasks**: `task-repository.ts`, `task-component.ts`, `task-service.ts`, `task-schemas.ts`, `task-contributors.ts`
- **Goals**: `goal-repository.ts`, `goal-component.ts`, `goal-service.ts`, `goal-schemas.ts`, `goal-contributors.ts`
- **Account**: `account-repository.ts`, `account-component.ts`, `account-service.ts`, `account-schemas.ts`, `account-contributors.ts`

### Server Actions and routing
`src/app/actions/action-result.ts`, `session.ts`, `task-actions.ts`, `goal-actions.ts`, `account-actions.ts`, `src/middleware.ts`

### Frontend
`src/app/layout.tsx`, `globals.css`, `page.tsx`, `login/page.tsx`, `(app)/layout.tsx`, `(app)/view-scaffold.tsx`, `(app)/page-data.ts`, `(app)/today/page.tsx`, `(app)/week/page.tsx`, `(app)/month/page.tsx`, `(app)/year/page.tsx`, `src/components/top-bar.tsx`, `horizon-tabs.tsx`, `period-navigator.tsx`, `goal-progress-indicator.tsx`, `error-banner.tsx`, `confirm-dialog.tsx`, `views/month-grid.tsx`, `src/features/account/components/login-form.tsx`, `src/features/tasks/components/task-list.tsx`, `carried-over-panel.tsx`, `src/features/goals/components/goals-panel.tsx`

### Tests
`tests/setup.ts`, `tests/helpers/test-db.ts`, `tests/unit/period-component.test.ts`, `tests/integration/task-repository.test.ts`, `goal-repository.test.ts`, `task-component.test.ts`, `goal-component.test.ts`, `period-snapshot-reader.test.ts`

## Bugs found by verification, not by the compiler

**1. Week goals were looked up by the wrong date.** `PeriodSnapshotReader.goalsInScopeFor` queried week goals using a day period's own date, but a week goal's `periodStart` is its Monday, so nothing ever matched. The Today view would have silently shown no weekly goals. Found by `tests/integration/period-snapshot-reader.test.ts` — the test file the plan mandated specifically because those paths are unexercised in Unit 1. Fixed by resolving the containing week first.

**2. Repository modules opened a database connection at import time.** Module-level singletons eagerly constructed a Prisma client, so importing any repository required `DATABASE_URL` and broke tests injecting their own client. Fixed at the cause with a lazy proxy rather than worked around in tests.

**3. `provisionAccount` returned `AuthFailed` when an account already existed** — semantically wrong, since that error means bad credentials. Changed to `ValidationFailed` with a clear message.

## Environment problems worth recording

**npm 11 blocks install scripts by default.** After the first `npm install`, `argon2` and `better-sqlite3` had **no native bindings** despite a clean-looking install with zero vulnerabilities. The application would have failed at runtime. Scripts were approved for five named packages individually, and both bindings verified by executing a real argon2id hash. Documented in the README because anyone cloning this will hit it.

**The `better-sqlite3` pin was wrong.** `@prisma/adapter-better-sqlite3` hard-depends on `^12.6.0`, so pinning 13.0.3 installed a second copy and the adapter used a version that had not been pinned. Corrected to 12.11.1.

**Prisma 7 rejected the schema.** Error P1012 — `url` is no longer permitted in the datasource block. Added `prisma.config.ts`, which still reads `DATABASE_URL` from the environment so NFR-2.1 holds.

## Deviations from the plan

| Deviation | Reason |
|---|---|
| **TypeScript pinned to 5.9.3, not the latest 7.0.2** | TypeScript 7 is a brand-new major. Not a risk worth taking on a first build. Flagged for the user |
| **No `tailwind.config.ts`** | Tailwind v4 uses CSS-first configuration. Theme lives in `globals.css` |
| **`vitest.config.mts`, not `.ts`** | Vite 4's native config loader warned about ESM-in-CJS. Renaming one file was preferable to setting `"type": "module"` project-wide, which would have changed module resolution for `next.config.ts`, `prisma.config.ts`, and the seed script |
| **`dotenv` added as a direct devDependency** | `prisma.config.ts` was relying on it resolving transitively |
| **Server Actions layer instead of "API Layer"** | The plan's API-layer steps, realised as Server Actions per Q6:C. No external HTTP API is needed in Unit 1 |

## Decision made during generation

**Day-level mood derivation: the latest entry of the day wins.** Functional Design left this open between latest, mean, and most extreme. Latest was chosen because a mean of a subjective ordinal scale is not meaningful arithmetic, and most-extreme would let one bad hour define a whole day. Documented in `period-snapshot-reader.ts`. Inert until Unit 2 supplies entries, so it is still cheap to change.

## A correction to an earlier assertion

The first version of the authenticated smoke test reported **five failures that were not real**. It counted raw substring occurrences in the HTTP response, but a Next.js response contains both the rendered markup and an embedded RSC flight payload, so each element appeared roughly twice; React also inserts `<!-- -->` separators between adjacent text nodes, which broke phrase matching.

The application was correct in all five cases. The test was rewritten to count unique `data-testid` values and strip comment separators, after which all 28 checks passed. Recorded because "the test failed" was reported before the cause was established, and the distinction between a broken test and broken code matters.

## What is deliberately not built

| Excluded | Where it lands |
|---|---|
| Journal entries, tags, moods, attachments | Unit 2 |
| Journal search, completing story S8 | Unit 2 |
| Bedrock, reflections, prompts | Unit 3 |
| `AttachmentStorePort` implementation | Unit 2 |
| `DataPortabilityComponent` (consumer of the registry defined here) | Unit 3 |
| Cloud deployment artifacts | Infrastructure Design, skipped for a local build |
| Encryption at rest | Deferred to the AWS phase (accepted risk R-2) |

Five database tables — `Entry`, `Tag`, `EntryTag`, `Attachment`, `Reflection` — exist and are empty. `PeriodSnapshotReader` already reads `Entry` and its mood column, which is why the Month view's mood affordance will work the moment Unit 2 supplies data, with no change to that component.
