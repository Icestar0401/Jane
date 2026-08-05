# Daily Planner

A private daily planner with a goal hierarchy, a journal, and AI-generated reflections.

Built with the AI-DLC workflow. All design decisions, requirements, and their rationale live in [`aidlc-docs/`](aidlc-docs/).

## Status: complete

All three units built. **218 tests passing**, typecheck clean, production build succeeding, 54/54 end-to-end checks passing against the running server.

| Unit | Scope | Status |
|---|---|---|
| **1 — Foundation and Planning** | Auth, tasks, goals, four calendar views | ✅ |
| **2 — Journalling** | Markdown entries, tags, moods, attachments, search | ✅ |
| **3 — Reflection and Data Ownership** | Bedrock reflections, export, erasure | ✅ |

**What it does**

- Daily task list, with unfinished work carried forward honestly rather than silently rolled over
- Goals at week, month, and year scope, nested upward, with progress derived from linked tasks and never enterable by hand
- Today / Week / Month / Year views, navigable to any date
- Markdown journal, several entries a day, tags with autocomplete, a five-point labelled mood scale, and attachments up to 25MB
- Search across entry text and tags
- On-demand AI reflections at all four horizons via Amazon Bedrock, reading your planner data, your writing, and your moods — saved, editable, and regenerable
- Full data export, and genuine permanent erasure

**One thing to know about reflections**: they need `BEDROCK_MODEL_ID` and AWS credentials, and each generation bills your AWS account per token. Everything else works without AWS configured at all.

## Prerequisites

- **Node.js 24 or newer** (developed against v26.6.0)
- npm 11 or newer

No AWS account or Bedrock credentials are needed for Unit 1. Those become necessary in Unit 3.

## Setup

```bash
# 1. Install dependencies
npm install
```

**If you are on npm 11 or newer**, native modules need their install scripts approved or the app will fail at runtime with a clean-looking install:

```bash
npm install-scripts approve argon2 better-sqlite3 prisma @prisma/engines esbuild
npm install
```

`argon2` hashes your password and `better-sqlite3` is the database driver — neither works without its native binding.

```bash
# 2. Configure the environment
cp .env.example .env

# 3. Generate a session secret and put it in .env as SESSION_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 4. Create the database
npm run db:migrate

# 5. Create your account (there is no sign-up page — see below)
SEED_USERNAME=yourname SEED_PASSWORD='a long passphrase' npm run db:seed

# 6. Run it
npm run dev
```

Then open http://localhost:3000 and sign in.

### Why there is no sign-up page

The application supports exactly one account by design (requirement FR-7.2). Provisioning happens through `npm run db:seed`, which refuses to run if an account already exists. Remove `SEED_USERNAME` and `SEED_PASSWORD` from `.env` once your account exists.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Tests in watch mode |
| `npm run test:run` | Tests once |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Provision the single account |
| `npm run db:generate` | Regenerate the Prisma client |

## Configuration

Every variable is documented in [`.env.example`](.env.example) and [`config/README.md`](config/README.md).

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | SQLite file path. Becomes a PostgreSQL connection string on AWS |
| `SESSION_SECRET` | Yes | Signs the session cookie |
| `SESSION_LIFETIME_DAYS` | No (30) | Sliding inactivity window |
| `RECENT_CARRYOVER_WINDOW_DAYS` | No (7) | Carried-over tasks newer than this are listed individually; older ones are grouped |
| `SEED_USERNAME`, `SEED_PASSWORD` | Provisioning only | Used once by `db:seed` |

## Tests

```bash
npm run test:run              # 218 tests
npx tsx tests/e2e-smoke.mjs   # end-to-end, needs the server running
```

Integration tests build a temporary SQLite database from the **committed migrations**, so a migration that drifted from the schema would be caught.

**No test makes a live paid Bedrock call.** The AI provider is injected, and several tests assert the fake was *never invoked* — which is how "an empty period spends nothing" is verified rather than assumed.

Verification caught seven bugs the compiler did not, including week goals being looked up by the wrong date and an erasure ordering bug that orphaned attachment files on disk. Details are in `aidlc-docs/construction/build-and-test/build-and-test-summary.md`.

**What the tests cannot establish**, stated plainly: reflection *quality* has no correctness oracle, so the tests assert structure, inputs, persistence, and failure paths only. There is no browser automation, so drag interactions and dialog focus trapping are uncovered. Accessibility conformance is not claimed — that needs manual assistive-technology testing.

## Architecture

Detail is in [`aidlc-docs/inception/application-design/`](aidlc-docs/inception/application-design/). The short version:

```
Presentation   pages, Server Actions
Services       one per domain, the only entry point to it
Components     own one entity and its invariants
Repositories   interface per domain, Prisma behind it
Ports          AttachmentStorePort (Unit 2), AiProviderPort (Unit 3)
Persistence    Prisma -> SQLite (PostgreSQL on AWS)
```

**Reads and writes take different paths, deliberately.** Writes go through the owning domain's service. Period-shaped reads bypass services entirely via `PeriodSnapshotReader`. The reason: the Week, Month, and Year views need almost the same aggregate that reflection generation will need, and two implementations would drift — a view disagreeing with a reflection about what happened in a week is a confusing bug.

Several requirements are enforced structurally rather than by convention:

- `Goal` has no progress column and no setter. Progress is derived on read, so it cannot go stale or be faked
- `GoalProgress` is a union with a distinct `noLinkedTasks` variant, so "no tasks linked" can never render as 0%
- `Task.completedAt` is a nullable timestamp doubling as the completion flag, so "complete but no completion time" is unrepresentable
- Completing a task never rewrites its planned date, so past days keep an honest record

## Security posture

Deliberately light for a local single-user build, per a recorded decision:

- Authentication required for all content routes
- Argon2id password hashing
- Login failures never reveal whether the username or the password was wrong
- No secrets in source; `.env` is git-ignored

**Not implemented, deliberately deferred**: encryption at rest. Journal content will sit unencrypted in the SQLite file. Full-disk encryption on the host is the practical mitigation. This is recorded as accepted risk R-2 and should be revisited before the app is hosted on AWS.

## Moving to AWS later

The design keeps this cheap. What changes: the Prisma provider becomes `postgresql`, one new `AttachmentStorePort` implementation for S3, and configuration. What does not change: every component, service, repository interface, and query.

Two things to revisit before going internet-facing:

1. **Accepted risk R-1** — attachments accept any file type up to 25MB without inspection. Contained while local and single-user; materially more serious when exposed
2. **Session length** — 30 days suits a local machine where the threat model is physical access. It is too long for a public host

One caveat worth stating: the PostgreSQL swap should be exercised against a real instance rather than assumed free. SQLite is more permissive about types and stores `DateTime` without timezone information.
