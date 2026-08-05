# Requirements — Daily Planner Application

**Status**: Draft awaiting approval
**Stage**: INCEPTION — Requirements Analysis
**Depth**: Standard
**Date**: 2026-08-05

---

## 1. Intent Analysis

| Attribute | Value |
|---|---|
| **User Request** | "Create a daily planner application. Need to be able to create reflection generated through AI, and allow me to write short blogs to document my feelings." |
| **Request Type** | New Project (greenfield) |
| **Request Clarity** | Clear, after two rounds of clarification |
| **Scope Estimate** | System-wide — full application, frontend through persistence |
| **Complexity Estimate** | Moderate. Mostly CRUD, with one genuinely non-trivial area: AI reflection generation across four time horizons |
| **Requirements Depth** | Standard |
| **Workspace** | `/Users/jane/kir/ideation-portal` (greenfield, no existing code) |

### Product summary

A private, single-user daily planner. Three capability areas that feed each other:

1. **Planning** — a daily task list, sitting under a hierarchy of weekly, monthly, and yearly goals
2. **Journalling** — short markdown blog entries with tags, mood ratings, and attachments, capturing how the day felt
3. **AI reflection** — on-demand reflections at day, week, month, and year level, reading both the planning data and the journal, producing a summary, observed patterns, and suggested adjustments

The distinguishing characteristic is the feedback loop: reflections connect what was planned and completed against how the user felt while doing it. That crossover is the reason mood ratings and task data live in the same system.

---

## 2. Scope

### In scope

- Daily task management with completion state
- Goal hierarchy at week, month, and year level, with day tasks linkable to goals
- Four calendar views: Today, Week, Month, Year
- Markdown blog entries, multiple per day, with tags and mood rating
- File attachments on blog entries
- On-demand AI reflection generation at all four horizons, via Amazon Bedrock
- Saved reflections that can be regenerated, edited, and deleted
- Single-user authentication
- Full data export and permanent deletion
- Local-first deployment, structured for a later move to AWS

### Out of scope (this build)

- Multi-user support, sharing, or collaboration
- Time-blocked scheduling with start and end times (deliberately excluded — task list only, per Q1)
- Recurring tasks and habit tracking (Q1 option D not taken)
- Native mobile applications
- Calendar integrations (Google Calendar, iCal)
- Notifications, reminders, push, or email
- Automatic end-of-day reflection generation (reflections are user-triggered, per Q3)
- Encryption at rest (deferred to the AWS phase, per CQ1)
- Public website integration (target state, not this build)

---

## 3. Functional Requirements

### 3.1 Daily Tasks

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | The user can create a task for a specific date, with a title and optional notes | Must |
| FR-1.2 | The user can mark a task complete or incomplete | Must |
| FR-1.3 | The user can edit and delete a task | Must |
| FR-1.4 | The user can reorder tasks within a day | Should |
| FR-1.5 | The user can move a task to a different date | Should |
| FR-1.6 | The user can link a task to a weekly, monthly, or yearly goal | Must |
| FR-1.7 | Incomplete tasks from previous days are visibly distinguished from the current day's tasks so they are not silently lost | Should |

### 3.2 Goals

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | The user can create goals at week, month, and year scope, each with a title, optional description, and target period | Must |
| FR-2.2 | The user can mark a goal complete, and edit or delete it | Must |
| FR-2.3 | A goal displays its linked tasks and a derived progress indication based on linked task completion | Should |
| FR-2.4 | Goals can be nested upward — a weekly goal can be associated with a monthly goal, a monthly goal with a yearly goal | Should |
| FR-2.5 | Goal progress is derived, never manually entered, so it cannot drift from the underlying task data | Must |

### 3.3 Views and Navigation

| ID | Requirement | Priority |
|---|---|---|
| FR-3.1 | **Today view** — the day's tasks, the day's blog entries, the day's reflection, and the goals in scope for the current week | Must |
| FR-3.2 | **Week view** — the seven days with their task counts and completion state, the week's goals, and the week's reflection | Must |
| FR-3.3 | **Month view** — a month calendar with per-day completion and mood indication, the month's goals, and the month's reflection | Must |
| FR-3.4 | **Year view** — the year's goals, monthly roll-up, and the year's reflection | Must |
| FR-3.5 | The user can navigate to any past or future period in each view | Must |
| FR-3.6 | The user can search blog entries by text content and filter by tag | Should |

### 3.4 Blog Entries

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | The user can create multiple blog entries per day, each timestamped | Must |
| FR-4.2 | Entry body supports markdown, rendered on display | Must |
| FR-4.3 | The user can assign free-form tags to an entry, and reuse existing tags | Must |
| FR-4.4 | The user can set an explicit mood rating on an entry | Must |
| FR-4.5 | The mood rating scale is a fixed ordinal scale, defined at design time, so values remain comparable across time for pattern analysis | Must |
| FR-4.6 | The user can edit and delete entries | Must |
| FR-4.7 | Rendered markdown is sanitised before display to prevent script injection from stored content | Must |

### 3.5 Attachments

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | The user can attach files to a blog entry | Must |
| FR-5.2 | Any file type is accepted, up to **25MB per file** (per CQ6:B) | Must |
| FR-5.3 | Image attachments display as inline previews; other types display as download links | Should |
| FR-5.4 | The user can delete an attachment | Must |
| FR-5.5 | Attachment binaries are stored outside the primary database; the database holds metadata and a storage reference | Must |
| FR-5.6 | Attachments are served with `Content-Disposition: attachment` and are never executed or interpreted by the server | Must |

### 3.6 AI Reflections

| ID | Requirement | Priority |
|---|---|---|
| FR-6.1 | The user can trigger reflection generation on demand for a day, week, month, or year | Must |
| FR-6.2 | Reflection input includes planner data (tasks, completion state, goals) **and** blog entries **and** mood ratings for the period (per CQ3:A) | Must |
| FR-6.3 | Reflection output contains three named sections: a **summary** of the period, **observed patterns**, and **suggested adjustments** for the next period (per Q5:C) | Must |
| FR-6.4 | Pattern analysis explicitly considers the relationship between mood and workload or completion rate — this is the primary insight the feature exists to produce | Must |
| FR-6.5 | Reflections are persisted against the period they describe | Must |
| FR-6.6 | The user can regenerate, edit, and delete a saved reflection (per Q6:C) | Must |
| FR-6.7 | A reflection records which model produced it and when, so an edited or regenerated reflection is distinguishable from the original | Should |
| FR-6.8 | User-edited reflections are marked as edited and are never silently overwritten by regeneration | Must |
| FR-6.9 | Generation shows progress and remains responsive; a failed generation surfaces a clear error and leaves any existing reflection intact | Must |
| FR-6.10 | Generating a reflection for a period with no data returns a clear "nothing to reflect on" state rather than inventing content | Must |

### 3.7 Authentication

| ID | Requirement | Priority |
|---|---|---|
| FR-7.1 | The application requires login before any content is accessible (per Q9:B) | Must |
| FR-7.2 | Single user account; no registration flow, no password reset via email | Must |
| FR-7.3 | Passwords are stored using a modern password hashing algorithm, never plaintext or a bare hash | Must |
| FR-7.4 | Sessions expire after a period of inactivity, and the user can log out | Must |

### 3.8 Data Ownership

| ID | Requirement | Priority |
|---|---|---|
| FR-8.1 | The user can export all data — tasks, goals, entries, reflections, attachments — in a documented, machine-readable format (per Q13:D) | Must |
| FR-8.2 | The user can permanently delete all data, with a confirmation step | Must |
| FR-8.3 | Deletion is genuine removal, not a soft-delete flag | Must |

---

## 4. Non-Functional Requirements

### 4.1 Technology Stack

**Q14 answered Python; CQ5 superseded it with "Ignore python. Maybe NodeJS. or whatever fits."** Treating that as delegation, here is the proposal, with reasoning, for your approval.

| Concern | Decision | Rationale |
|---|---|---|
| **Language** | TypeScript end to end | One language across UI, server, and data access. Type safety matters here because the same domain objects (tasks, goals, entries, moods) move between four views and into AI prompts |
| **Framework** | Next.js (App Router) | Single deployable, no separate API service to run or version. Server components render the data-heavy calendar views; client components handle the interactive editing. Directly addresses CQ5 without the two-process overhead |
| **Database (local)** | SQLite | Zero-setup, single file, trivially backed up and exported. Correct choice for one user on one machine |
| **ORM** | Prisma | The schema and query layer stay unchanged when SQLite is swapped for PostgreSQL on AWS. This is the specific mechanism that makes the migration cheap |
| **Database (AWS phase)** | PostgreSQL | Same Prisma schema, different provider |
| **AI** | Amazon Bedrock via `@aws-sdk/client-bedrock-runtime` (per Q12:A, CQ4:A) | As chosen. Credentials from the local AWS profile or environment; model identifier configurable |
| **Attachments (local)** | Local filesystem, metadata in database | Keeps 25MB binaries out of SQLite |
| **Attachments (AWS phase)** | Private S3 bucket with presigned URLs | Same storage interface, swapped implementation |
| **Auth** | Session-based credential login | No third-party identity provider for a single-user local app |
| **Styling** | Tailwind CSS | Consistent, low-ceremony |
| **Testing** | Vitest for unit and integration | Property-based testing is off (PBT:C) |

**NFR-1.1** All external dependencies pinned to exact versions.
**NFR-1.2** Storage, AI provider, and attachment access sit behind narrow internal interfaces so the AWS swap changes implementations, not call sites.

### 4.2 Portability to AWS

The current build is local. The target state is AWS-hosted, integrated with the user's own website, private to the user only (per Q11:X).

| ID | Requirement |
|---|---|
| NFR-2.1 | No local-only assumption may be embedded in business logic. Filesystem paths, database connection details, model identifiers, and credentials come from configuration |
| NFR-2.2 | Data access goes through the ORM layer, never raw SQLite-specific SQL |
| NFR-2.3 | Attachment storage is accessed through a storage interface with a local filesystem implementation, so an S3 implementation can be added without touching callers |
| NFR-2.4 | The application runs as a single process with no dependency on host-specific state, so it can be containerised without restructuring |
| NFR-2.5 | Database schema changes are applied through committed migration files, not ad-hoc alterations |

### 4.3 Security and Privacy

**Posture per CQ1:C** — the Security extension is OFF, and protection is deliberately lighter than Q13:D originally indicated. Local authentication plus export and delete are in scope now. **Encryption at rest is explicitly deferred to the AWS phase.**

| ID | Requirement |
|---|---|
| NFR-3.1 | Authentication required for all content routes (FR-7.1) |
| NFR-3.2 | Passwords hashed with a modern algorithm (FR-7.3) |
| NFR-3.3 | Bedrock calls use HTTPS — this is the SDK default and requires no additional work |
| NFR-3.4 | No secrets committed to the repository. Credentials and model configuration via environment variables, with a committed `.env.example` and a git-ignored `.env` |
| NFR-3.5 | Stored markdown is sanitised at render time (FR-4.7) |
| NFR-3.6 | Attachments are served as downloads, never inline-executed (FR-5.6) |
| NFR-3.7 | Database queries are parameterised via the ORM |
| NFR-3.8 | Encryption at rest — **deferred**, to be reconsidered before the AWS move |
| NFR-3.9 | Amazon Bedrock does not use customer prompts to train its base models, which is what satisfies the "never used for model training" element of Q13:D. This should be re-verified against current AWS documentation at design time rather than taken on trust from this document |

### 4.4 Performance

Single user, so throughput is a non-issue. Targets are about responsiveness, not scale.

| ID | Requirement |
|---|---|
| NFR-4.1 | Today and Week views render within 500ms locally under normal data volumes |
| NFR-4.2 | Month and Year views render within 1s locally |
| NFR-4.3 | Reflection generation is bounded by Bedrock latency. The UI must indicate progress and must not block other interaction. Expect several seconds to roughly 30 |
| NFR-4.4 | Reflection generation has a configurable timeout and fails cleanly (FR-6.9) |
| NFR-4.5 | Search across blog entries returns within 1s for several years of entries |

### 4.5 Usability

| ID | Requirement |
|---|---|
| NFR-5.1 | Desktop browser is the primary target (Q10:A). Layout should not break on a phone, but mobile optimisation is not a requirement |
| NFR-5.2 | Semantic HTML, keyboard-navigable interactive elements, labelled form controls, and visible focus indicators. Full WCAG conformance is not claimed — that requires manual testing with assistive technology and expert review |
| NFR-5.3 | Task creation and completion are reachable in the fewest possible interactions from the Today view. This is the action performed most often |
| NFR-5.4 | Destructive actions (delete all data, delete reflection, delete entry) require confirmation |

### 4.6 Maintainability

| ID | Requirement |
|---|---|
| NFR-6.1 | Domain logic separated from framework and presentation code |
| NFR-6.2 | Reflection prompt templates live in dedicated, version-controlled files, not inline string literals, since they will be iterated on frequently |
| NFR-6.3 | Unit tests cover domain logic: goal progress derivation, period boundary calculation, reflection input assembly |
| NFR-6.4 | Integration tests cover reflection generation with the Bedrock client mocked. No test makes a live paid API call |
| NFR-6.5 | A README documents local setup, AWS credential configuration, and how to run tests |

---

## 5. Key Decisions and Rationale

| Decision | Source | Rationale |
|---|---|---|
| Task list only, no time-blocked scheduling | Q1 | Explicitly chosen. Keeps the daily surface simple |
| Four views: Today, Week, Month, Year | CQ2:A | Resolved the contradiction between wanting yearly goals and only having week views |
| Reflections read planner data, blog text, and mood | CQ3:A | Resolved the contradiction between planner-only input and wanting mood-versus-workload patterns. This is what makes the feature worth building |
| On-demand generation only | Q3:X | No scheduler, no background jobs, materially less infrastructure |
| Bedrock from the start, local credentials | CQ4:A | Accepted that reflection data leaves the machine during the local phase |
| TypeScript and Next.js | CQ5:X | Node.js requested; single deployable chosen over separate SPA and API |
| SQLite now, PostgreSQL later, via Prisma | NFR-2.2 | Migration path is a schema provider change, not a rewrite |
| Encryption at rest deferred | CQ1:C | Consciously deferred to the AWS phase |
| Any file type up to 25MB | CQ6:B | Flexibility chosen over inspection, with the risk accepted below |
| All three extensions off | Q-ext, CQ1:C | Security, Resiliency, and Property-Based Testing not enforced as blocking constraints |

---

## 6. Assumptions

| ID | Assumption |
|---|---|
| A-1 | The user has, or will configure, AWS credentials with Bedrock invoke permission, and has requested access to the intended model in their AWS region |
| A-2 | Bedrock usage is billed per token to the user's AWS account. Reflection generation costs real money per invocation |
| A-3 | Reflection generation requires internet connectivity. The application is otherwise fully functional offline |
| A-4 | A modern evergreen browser is used; no legacy browser support required |
| A-5 | Data volume stays small — one user, a handful of records per day |
| A-6 | The workspace folder name `ideation-portal` does not reflect this application. Renaming is the user's call and does not affect the build |
| A-7 | The mood scale will be defined during Functional Design. FR-4.5 requires it be fixed and ordinal |

---

## 7. Accepted Risks

Recorded because the Security extension is off, so these are not gated by any compliance check.

| ID | Risk | Status |
|---|---|---|
| R-1 | **Unrestricted file upload.** Any file type up to 25MB is stored without inspection. Local-only, single-user, and files are served as downloads rather than executed, which contains it for now. This becomes a materially larger concern when the app is exposed on the internet and integrated with a public website — revisit before the AWS move | Accepted (CQ6:B) |
| R-2 | **No encryption at rest.** Emotionally sensitive journal content sits unencrypted in a local SQLite file and on the local filesystem. Exposure equals local machine access. Full-disk encryption on the host is the practical mitigation | Accepted (CQ1:C) |
| R-3 | **Journal content sent to a third-party service.** Per CQ3:A and CQ4:A, blog text goes to Amazon Bedrock. Base-model training is not a concern (NFR-3.9), but the data does leave the machine | Accepted (CQ4:A) |
| R-4 | **No resiliency baseline.** No backup strategy, no recovery objectives. A lost or corrupted SQLite file means lost data. The export capability (FR-8.1) is the informal mitigation and should be used periodically | Accepted (Resiliency:B) |
| R-5 | **AI output quality is unverifiable.** Reflections are generated text about the user's own life. There is no correctness oracle. Patterns may be plausible-sounding and wrong. FR-6.6 editability is the mitigation | Accepted, inherent to the feature |

---

## 8. Deferred to Later Stages

| Item | Stage |
|---|---|
| Data model, entity relationships, mood scale definition, period boundary rules | Functional Design |
| Reflection prompt design and output structure enforcement | Functional Design |
| Component structure, route layout, storage and AI interface definitions | Application Design |
| Bedrock model selection and token budget per horizon | NFR Requirements |
| AWS target architecture (compute, database, S3, website integration) | Infrastructure Design, at the point the cloud move happens |
| Whether the build is one unit or several | Units Generation |

---

## 9. Traceability

| Requirement area | Source answers |
|---|---|
| Tasks, goals | Q1:X, FR-1, FR-2 |
| Four views | Q2:B superseded by CQ2:A |
| Reflection triggers | Q3:X |
| Reflection inputs | Q4 superseded by CQ3:A |
| Reflection output | Q5:C |
| Reflection lifecycle | Q6:C |
| Blog entries | Q7:D |
| Attachments | Q8:C, CQ6:B |
| Authentication | Q9:B |
| Platform | Q10:A |
| Deployment | Q11:X |
| AI provider | Q12:A, CQ4:A |
| Data protection | Q13:D moderated by CQ1:C |
| Stack | Q14:B superseded by CQ5:X |
| Rigour | Q15:B |
| Extensions | Security:B, Resiliency:B, PBT:C |
