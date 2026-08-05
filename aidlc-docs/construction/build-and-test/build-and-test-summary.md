# Build and Test — Daily Planner

**Phase**: 🟢 CONSTRUCTION — final stage, after all three units
**Date**: 2026-08-05
**Status**: Complete

---

## Verified results

Every figure here was produced by running the commands, not estimated.

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | **Clean**, zero errors |
| Test suite | `npm run test:run` | **218 passing**, 0 failing, 12 files |
| Production build | `npm run build` | **Succeeds**, 10 routes |
| End-to-end, all units | `npx tsx tests/e2e-smoke.mjs` | **54/54 passing** against the running server |
| Migration | `prisma migrate deploy` | Applies to a fresh database |
| Account provisioning | `npm run db:seed` | Verified working |

## Build instructions

```bash
npm install
# npm 11+ blocks install scripts, and the native modules will not work without them:
npm install-scripts approve argon2 better-sqlite3 prisma @prisma/engines esbuild
npm install

cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # SESSION_SECRET

npm run db:migrate
SEED_USERNAME=you SEED_PASSWORD='a long passphrase' npm run db:seed

npm run dev      # or: npm run build && npm start
```

Reflections additionally need `BEDROCK_MODEL_ID` and AWS credentials. Everything else works without them — configuration is resolved lazily, at the point of use, so the app runs fully without AWS until you press Reflect.

## Test instructions

```bash
npm run test:run          # everything, once
npm test                  # watch mode
npx vitest run tests/unit          # pure logic only
npx vitest run tests/integration   # against a temporary SQLite database
```

Integration tests build a real temporary database from the **committed migrations**, so a migration that drifted from the schema would be caught rather than silently tolerated.

### End-to-end

```bash
npm run build && npm start -- --port 3112 &
npx tsx tests/e2e-smoke.mjs
```

Drives the real domain services against the real database, creates a real session, then fetches every page and asserts what rendered.

## Coverage by unit

| Unit | Test files | What is covered |
|---|---|---|
| Shared | `period-component.test.ts` | 30 tests: ISO weeks, leap years, year-crossing weeks, complete month grids |
| Unit 1 | `task-repository`, `goal-repository`, `task-component`, `goal-component`, `period-snapshot-reader` | Position invariants, carry-over rules, derived goal progress, blocked deletion, the reader's journal paths |
| Unit 2 | `markdown`, `journal-component`, `attachment-component` | Markdown safety, entry and tag rules, search, size limits, storage layout, deletion ordering |
| Unit 3 | `reflection-translator`, `reflection-service`, `data-portability` | Prompt construction, section parsing, all S14 failure paths, S13 edit guard, export completeness, erasure |

## NFR-6.4: no test makes a live paid Bedrock call

Enforced by construction. `ReflectionService` takes an `AiProviderPort` and every test injects a fake. Several tests go further and assert the fake was **never invoked** — which is how "an empty period spends nothing" is actually verified rather than assumed.

The real `BedrockAiProvider` is never constructed in the suite. If it were, the tests would require AWS credentials and would bill per run.

## What testing cannot establish

Stated plainly rather than left implied.

**Reflection quality.** Accepted risk R-5: generated text about someone's own life has no correctness oracle. The tests assert structure, inputs, persistence, provenance, and every failure path. Whether a reflection is *insightful* is a judgement only the user can make, and prompt iteration in `src/features/reflection/prompts/reflection-prompts.ts` is expected to continue after this build.

**Browser behaviour.** No browser automation. Not covered: drag interactions, dialog focus trapping, and the client-side halves of interaction flows. The keyboard alternatives to drag *are* covered, and both routes call the same action.

**Accessibility conformance.** Per NFR-5.2 this needs manual assistive-technology testing and expert review. Semantic markup, labels, keyboard operability, focus indicators, and never-colour-alone are implemented. Conformance is **not claimed**.

**Long-window behaviour.** 30-day session expiry is unit-tested with an injected clock, not by waiting.

**The PostgreSQL swap.** Designed for and structurally supported, but never executed. SQLite is more permissive about types and stores `DateTime` without timezone, so this should be exercised against a real instance before being trusted.

## Bugs found during construction, by verification rather than the compiler

Seven, each with the mechanism that caught it.

1. **Week goals were looked up by the wrong date** — a week goal's `periodStart` is its Monday, so a day period querying its own date matched nothing and Today silently showed no weekly goals. Caught by the mandated seeded-journal test.
2. **Repository modules opened a database connection at import time** — importing any repository required `DATABASE_URL`. Fixed with a lazy client.
3. **`provisionAccount` returned `AuthFailed`** when an account already existed, which means "bad credentials". Corrected to `ValidationFailed`.
4. **`markdownToPlainText` left list markers**, so search excerpts read "- item".
5. **The reflection section parser was broken on well-formed input** — a subtly wrong regex. Replaced with line-by-line matching that is both correct and readable.
6. **`ReflectionService` eagerly constructed the Bedrock provider**, making `BEDROCK_MODEL_ID` required merely to import it — including in tests injecting a fake. Same class of bug as #2. Fixed with lazy resolution.
7. **Erasure orphaned attachment files on disk** — the journal contributor deleted attachment *rows* before the attachment contributor could use them to delete the *files*. Fixed by making erasure order explicit and documented, and by removing the cross-domain deletion.

Bugs 2 and 6 are the same mistake made twice: resolving configuration at module load rather than at point of use. Worth noting as a pattern rather than two incidents.

## Corrections to earlier claims

Recorded because both were surfaced before their cause was established.

**The functional requirement count** was stated as 41 in early artifacts. The verified count is **48**.

**Two smoke test runs reported failures that were not real.** The first counted raw substrings in responses that embed an RSC flight payload, so elements appeared twice; React's `<!-- -->` text separators also broke phrase matching. Five reported failures were all correct behaviour. Later, four markdown assertions tested for the *absence of a word* where the security property is the *absence of an element* — escaped text containing "onerror" is inert. Both sets of assertions were rewritten. The distinction between a broken test and broken code matters, and in both cases the code was right.

## Story completion

**16 of 16 complete.**

| Unit | Stories |
|---|---|
| 1 | S1, S2, S3, S4, S5, S6, S7, S8 (navigation), S15 |
| 2 | S8 (search), S9, S10, S11 |
| 3 | S12, S13, S14, S16 |

S8 was completed across two units by the approved Conflict C resolution.

## Operations

The Operations phase is a placeholder in the workflow and is not executed. This build runs locally: one process, a SQLite file, a local attachment directory. No cloud deployment artifacts are produced, because Infrastructure Design was skipped for exactly that reason.

Before an AWS move, three items are carried forward and recorded in `requirements.md`:

- **Accepted risk R-1** — attachments accept any type without inspection. Contained while local and single-user; materially more serious once internet-facing
- **Accepted risk R-2** — no encryption at rest. Journal content sits unencrypted in the SQLite file
- **Session length** — 30 days suits a local machine; too long for a public host
