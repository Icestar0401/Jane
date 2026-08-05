# AI-DLC State Tracking

## Project Information
- **Project Name**: Daily Planner (AI reflections + feelings journal)
- **Project Type**: Greenfield
- **Start Date**: 2026-08-05T15:12:45Z
- **Current Stage**: ✅ **COMPLETE** — all three units built, Build and Test finished
- **Workspace Root**: /Users/jane/kir/ideation-portal

## Verified Final State

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Clean |
| `npm run test:run` | **218 passing**, 12 files |
| `npm run build` | Succeeds, 10 routes |
| End-to-end smoke, all units | **54/54 passing** against the running server |
| Stories delivered | **16 of 16** |
| Source files | 81 |
| AI-DLC documents | 36 |

## Stage Progress

### 🔵 INCEPTION PHASE — complete
- [x] Workspace Detection
- [~] Reverse Engineering — SKIPPED (greenfield)
- [x] Requirements Analysis (48 functional requirements)
- [x] User Stories (16 stories, 5 epics, 1 persona)
- [x] Workflow Planning
- [x] Application Design (9 components, 2 ports, 7 services)
- [x] Units Generation (3 units)

### 🟢 CONSTRUCTION PHASE — complete

#### Unit 1 — Foundation and Planning ✅
- [x] Functional Design · [x] Code Generation (33 steps)
- [~] NFR Requirements / NFR Design / Infrastructure Design — SKIPPED
- Stories: S1–S8 (navigation), S15

#### Unit 2 — Journalling ✅
- [x] Functional Design · [x] Code Generation
- [~] NFR Requirements / NFR Design / Infrastructure Design — SKIPPED
- Stories: S8 (search), S9, S10, S11

#### Unit 3 — Reflection and Data Ownership ✅
- [x] Functional Design · [x] Code Generation
- [~] NFR Requirements / NFR Design / Infrastructure Design — SKIPPED
- Stories: S12, S13, S14, S16

#### Build and Test ✅
- [x] Complete — see `aidlc-docs/construction/build-and-test/build-and-test-summary.md`

### 🟡 OPERATIONS PHASE
- [~] Operations — PLACEHOLDER, not executed. Local build, no cloud deployment artifacts

## Decisions Made by AI Rather Than the User

Approval gates were waived for Units 2 and 3, so a number of decisions were made without user input. Listed for review; all are reversible.

| Decision | Where |
|---|---|
| **Day-level mood rule: latest entry wins** | Decided twice by AI. Deliberately handed back before Unit 2 because it goes live there, then decided by AI again when gates were waived. Shapes how every month of history reads at a glance — **most worth a second look** |
| Q5:C generic AI port plus translator | Application Design; user approved after the fact |
| Unit 2 Q2:A substring search over SQLite FTS5 | FTS5 is the better engine; rejected because it undercuts the portability NFR-2.2 protects |
| Unit 2 Q4:A safe markdown subset, HTML never parsed | Stronger than parse-then-sanitise: no sanitiser to be wrong |
| Unit 2 Q6:B unrestricted backdating | A backdated entry can change a past reflection; regeneration is available |
| Unit 2 Q7:B date-sharded storage, generated filenames | Removes path traversal rather than mitigating it |
| Unit 2 Q8:A full inline previews | Thumbnails become right at the AWS move, not before |
| Unit 2 Q9:C binary deleted before metadata | Fails loudly (a broken reference) rather than silently (an orphaned file) |
| TypeScript pinned to 5.9.3 rather than 7.0.2 | TypeScript 7 is a brand-new major |
| Story S3 child-goal deletion criterion amended | Honoured the later, more specific Q4:A answer over the earlier AI-drafted clause |

## Amendments to Approved Artifacts
- **Story S3**, child-goal deletion: warn-then-confirm → prevent-until-resolved, by AI decision. Amendment note in place in `stories.md`

## Bugs Found by Verification, Not the Compiler
1. Week goals looked up by the wrong date (caught by the mandated seeded-journal test)
2. Repositories opened a database connection at import time
3. `provisionAccount` returned "bad credentials" for an existing account
4. `markdownToPlainText` left list markers in search excerpts
5. The reflection section parser was broken on well-formed input
6. `ReflectionService` eagerly constructed the Bedrock provider — **the same mistake as #2**
7. Erasure orphaned attachment files on disk through a contributor ordering bug

## Corrections to Earlier Claims
- Functional requirement count stated as 41; verified count is **48**
- **Two smoke test runs reported failures that were not real** — first from counting raw substrings in responses that embed an RSC payload, then from asserting the absence of a word where the security property is the absence of an element. The code was correct in all cases; the assertions were rewritten

## What Testing Cannot Establish
Recorded in full in `build-and-test-summary.md`: reflection quality (accepted risk R-5, no correctness oracle), browser behaviour including drag and focus trapping, accessibility conformance (NFR-5.2 requires manual assistive-technology testing — **not claimed**), long-window session expiry, and the PostgreSQL swap which is designed for but never executed.

## Carried Forward Before Any AWS Move
- **Accepted risk R-1** — attachments accept any type without inspection. Contained locally; materially more serious once internet-facing
- **Accepted risk R-2** — no encryption at rest; journal content sits unencrypted in the SQLite file
- **Session length** — 30 days suits a local machine, too long for a public host
- **PostgreSQL swap** should be exercised against a real instance, not assumed free
- **Next.js 16 deprecation** — `middleware` is being renamed to `proxy`; a codemod exists

## Extension Configuration
| Extension | Enabled |
|---|---|
| Security Baseline | No (CQ1:C) |
| Resiliency Baseline | No |
| Property-Based Testing | No |
