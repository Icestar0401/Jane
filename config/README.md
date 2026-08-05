# Configuration

Every value the application reads from the environment. Defined in `.env.example`, read through `src/shared/config/config.ts`, which fails fast on a missing required value rather than discovering it at the first request.

NFR-2.1: nothing here is hardcoded in business logic, so the AWS move is an environment change rather than a code change.

## Unit 1 — required now

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | — | SQLite file URL, e.g. `file:./data/planner.db`. Becomes a PostgreSQL connection string at the AWS move |
| `SESSION_SECRET` | **Yes** | — | Signs the session cookie. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `SESSION_LIFETIME_DAYS` | No | `30` | Sliding inactivity window (AR-4). 30 days suits a local machine where the threat model is physical access; shorten it before hosting publicly |
| `RECENT_CARRYOVER_WINDOW_DAYS` | No | `7` | Carried-over tasks newer than this are listed individually on Today; older ones are grouped behind a count (TR-6) |

## Provisioning only

| Variable | Purpose |
|---|---|
| `SEED_USERNAME` | Username for the single account, used once by `npm run db:seed` |
| `SEED_PASSWORD` | Password for that account. Minimum 12 characters. **Remove both from `.env` once the account exists** |

There is no sign-up page by design (FR-7.2, AR-6), so this is the only way an account is created.

## Unit 2 — commented out, not needed yet

| Variable | Purpose |
|---|---|
| `ATTACHMENT_DIR` | Local directory for attachment binaries. Becomes a private S3 bucket at the AWS move |

## Unit 3 — commented out, not needed yet

| Variable | Purpose |
|---|---|
| `AWS_REGION` | Region for Amazon Bedrock |
| `BEDROCK_MODEL_ID` | Which model generates reflections |
| `REFLECTION_TIMEOUT_MS` | Generation timeout. The port owns the timeout and returns a clean failure (S14) |

No AWS credentials are required until Unit 3. Reflection generation will bill your AWS account per token.

## Deployment artifacts

There are none, deliberately. Infrastructure Design was skipped for this build because it runs locally: one process, a SQLite file, and a local directory. `npm` scripts are the run interface.

That stage becomes genuinely necessary at the AWS move, which is a separate piece of work — compute, PostgreSQL, a private S3 bucket, the website integration, and the private-access model.
