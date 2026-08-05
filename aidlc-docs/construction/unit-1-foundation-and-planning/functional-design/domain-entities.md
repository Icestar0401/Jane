# Domain Entities — Unit 1: Foundation and Planning

**Phase**: 🟢 CONSTRUCTION
**Unit**: Unit 1 — Foundation and Planning
**Stage**: Functional Design
**Date**: 2026-08-05T17:26:10Z

Technology-agnostic entity definitions. **The complete schema for every entity is defined here**, including Unit 2 and Unit 3 entities, because Q2:B established that the whole schema is created in Unit 1 rather than through incremental migrations.

Entities are marked by when their *behaviour* arrives. All tables exist from the end of Unit 1.

---

## Entity Overview

| Entity | Behaviour arrives | Purpose |
|---|---|---|
| `Account` | **Unit 1** | The single user account |
| `Session` | **Unit 1** | Active login sessions |
| `Task` | **Unit 1** | A daily task |
| `Goal` | **Unit 1** | A goal at week, month, or year scope |
| `Entry` | Unit 2 | A journal entry |
| `Tag` | Unit 2 | A reusable tag |
| `EntryTag` | Unit 2 | Entry-to-tag association |
| `Attachment` | Unit 2 | Attachment metadata |
| `Reflection` | Unit 3 | A generated reflection |

Five entities are created in Unit 1 but stay empty until later units: `Entry`, `Tag`, `EntryTag`, `Attachment`, `Reflection`. `PeriodSnapshotReader` reads `Entry` and its mood column from Unit 1 onward, per Q2:B, so those read paths are live from the start even with no rows.

---

## Account

The single account. No registration flow exists (FR-7.2).

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `username` | text | No | Unique |
| `passwordHash` | text | No | Argon2id, per Q9:A |
| `createdAt` | timestamp | No | |

**Constraints**
- Exactly one row is expected. Enforced operationally by provisioning rather than by a database constraint, since a single-row table constraint adds nothing here
- `username` unique

---

## Session

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `token` | text | No | Unique. Opaque, cryptographically random |
| `accountId` | identifier | No | References `Account` |
| `createdAt` | timestamp | No | |
| `lastActiveAt` | timestamp | No | Updated on each authenticated request |
| `expiresAt` | timestamp | No | Sliding: `lastActiveAt` + 30 days, per Q9:A |

**Relationships**: many `Session` to one `Account`. Deleting the account deletes its sessions.

**Note on the sliding window**: expiry tracks inactivity, not absolute age, which is what S15's "expires after a period of inactivity" requires. A session used daily never expires; one untouched for 30 days does.

---

## Task

The core Unit 1 entity. Carries the dual-date model from Q1:C.

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `title` | text | No | 1 to 200 characters after trimming |
| `notes` | text | Yes | Up to 5000 characters |
| `plannedDate` | date | No | The day the task is *for*. No time component |
| `completedAt` | timestamp | Yes | **Null means incomplete.** Non-null is both the completion flag and the completion time |
| `position` | integer | No | Order within `plannedDate`. Zero-based, contiguous |
| `goalId` | identifier | Yes | References `Goal`. Null means unlinked |
| `createdAt` | timestamp | No | |
| `updatedAt` | timestamp | No | |

### The dual-date model, per Q1:C

`plannedDate` and `completedAt` are independent. This is the whole point of the Q1:C choice.

- A task planned for the 3rd and completed on the 3rd: `plannedDate` = 3rd, `completedAt` = 3rd
- A task planned for the 3rd and completed on the 6th: `plannedDate` stays the 3rd, `completedAt` = 6th. **The planned date is never rewritten by completion**
- The gap between them is meaningful data: it shows what you planned versus when you actually did it

**Why `completedAt` doubles as the completion flag**: a separate `isComplete` boolean plus a nullable timestamp allows the contradictory state `isComplete = true, completedAt = null`. One nullable timestamp makes that state unrepresentable.

**Deliberately not stored**: a "carried over" flag. Carry-over is derived — `completedAt IS NULL AND plannedDate < today` — so it cannot go stale. A stored flag would need recomputing every midnight.

### Position semantics

- Zero-based and contiguous within each `plannedDate`
- A new task appends: `position` = current count for that date
- A task moved to another date takes `position` 0 and shifts existing tasks up by one, per Q10:B
- Removing a task closes the gap left behind
- `(plannedDate, position)` is unique

**Relationships**: many `Task` to zero-or-one `Goal`. Deleting a goal sets `goalId` to null rather than deleting tasks (S3).

---

## Goal

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `title` | text | No | 1 to 200 characters after trimming |
| `description` | text | Yes | Up to 2000 characters |
| `scope` | enum | No | `week`, `month`, or `year` |
| `periodStart` | date | No | Canonical first day of the goal's period |
| `parentGoalId` | identifier | Yes | References `Goal`. Null means no parent, per Q7:C |
| `completedAt` | timestamp | Yes | Null means open. Independent of derived progress |
| `createdAt` | timestamp | No | |
| `updatedAt` | timestamp | No | |

### Why `periodStart` rather than a period label

A goal belongs to exactly one period at exactly one scope (S3). Storing the canonical first day of that period, normalised by scope, makes period matching a simple equality test and avoids parsing labels like "2026-W32".

Normalisation by scope, using Q5:A's Monday-start ISO weeks:
- `week` — the Monday of that ISO week
- `month` — the 1st of that month
- `year` — 1 January of that year

`(scope, periodStart, title)` need not be unique; duplicate titles in the same period are permitted, because forbidding them serves no purpose.

### Progress is not stored

There is no progress column. Progress is derived on read from linked tasks, per FR-2.5 and Q3:A. Storing it would create an invalidation problem for no benefit at this data volume.

### `completedAt` is independent of progress

A goal with no linked tasks can still be completed manually (S4), so completion cannot be a function of task state.

**Relationships**
- Self-referencing parent, constrained to strict upward hierarchy by business rule: `week` → `month` → `year`
- One `Goal` to many `Task`

---

## Entry

**Behaviour arrives in Unit 2.** Table created in Unit 1. Read by `PeriodSnapshotReader` from Unit 1.

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `entryDate` | date | No | The day the entry is about |
| `writtenAt` | timestamp | No | When written. Stable across later edits |
| `bodyMarkdown` | text | No | Up to 50000 characters. Stored raw, sanitised at render (FR-4.7) |
| `moodRating` | integer | Yes | 1 to 5, per Q8:B. **Null means no mood** |
| `createdAt` | timestamp | No | |
| `updatedAt` | timestamp | No | |

### The mood scale, per Q8:B

Five labelled points. Labels are part of the definition, not decoration — they are what keeps the scale stable over time, which FR-4.5 requires for cross-period comparison.

| Value | Label |
|---|---|
| 1 | Rough |
| 2 | Low |
| 3 | Okay |
| 4 | Good |
| 5 | Great |

**Null is not 3.** FR-4.4 requires that declining to rate a mood is distinct from rating it neutral. A nullable integer makes this structural: "no mood" and "Okay" cannot be confused, and null moods are excluded from averages rather than dragging them toward the middle.

Multiple entries per day are permitted, each with its own `writtenAt` and its own mood (FR-4.1).

---

## Tag and EntryTag

**Behaviour arrives in Unit 2.**

### Tag

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `name` | text | No | Unique, 1 to 30 characters, lower-cased on save |
| `createdAt` | timestamp | No | |

Lower-casing on save is what makes tag reuse work (FR-4.3) — "Work" and "work" must not become two tags.

### EntryTag

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `entryId` | identifier | No | References `Entry` |
| `tagId` | identifier | No | References `Tag` |

Composite primary key `(entryId, tagId)`, which makes duplicate tagging unrepresentable. Deleting an entry deletes its associations. A tag with no remaining associations is left in place rather than garbage-collected, so previously used tags stay available for reuse.

---

## Attachment

**Behaviour arrives in Unit 2.**

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `entryId` | identifier | No | References `Entry` |
| `filename` | text | No | Original filename as supplied |
| `contentType` | text | No | As supplied. **Not validated against a whitelist** — accepted risk R-1 |
| `sizeBytes` | integer | No | Maximum 26214400, being 25MB (FR-5.2) |
| `storageRef` | text | No | Unique. Opaque handle from `AttachmentStorePort` |
| `createdAt` | timestamp | No | |

`storageRef` is deliberately opaque — no path, no bucket, no key structure. This is what makes the local-to-S3 swap invisible above the port (NFR-2.3).

Deleting an entry deletes its attachment rows and their binaries (S11).

---

## Reflection

**Behaviour arrives in Unit 3.**

| Attribute | Type | Null | Notes |
|---|---|---|---|
| `id` | identifier | No | Primary key |
| `horizon` | enum | No | `day`, `week`, `month`, or `year` |
| `periodStart` | date | No | Canonical first day, normalised as for `Goal` |
| `periodEnd` | date | No | Inclusive last day. Denormalised for query convenience |
| `summary` | text | No | **Required** |
| `patterns` | text | No | **Required** |
| `suggestedAdjustments` | text | No | **Required** |
| `modelId` | text | No | Which model produced it (FR-6.7) |
| `generatedAt` | timestamp | No | |
| `isUserEdited` | boolean | No | Defaults false |
| `lastEditedAt` | timestamp | Yes | Null until first edited |

**All three body sections are non-nullable.** This is how S12's three-section requirement becomes structural — a reflection missing a section cannot be stored, so a malformed generation fails rather than persisting damaged.

`(horizon, periodStart)` is unique: at most one reflection per period per horizon.

`isUserEdited` is what S13's regeneration guard tests before overwriting anything.

---

## Relationship Diagram

```mermaid
erDiagram
    ACCOUNT ||--o{ SESSION : "has"
    GOAL ||--o{ TASK : "is linked by"
    GOAL ||--o{ GOAL : "parents"
    ENTRY ||--o{ ATTACHMENT : "has"
    ENTRY ||--o{ ENTRYTAG : "tagged by"
    TAG ||--o{ ENTRYTAG : "applied via"
```

### Text alternative

```
ACCOUNT  1 --- many  SESSION
GOAL     1 --- many  TASK              (task.goalId nullable)
GOAL     1 --- many  GOAL              (self-reference, parentGoalId nullable)
ENTRY    1 --- many  ATTACHMENT
ENTRY    1 --- many  ENTRYTAG  many --- 1  TAG

REFLECTION has no foreign keys. It is located by (horizon, periodStart),
not by reference to other entities.
```

**`Reflection` deliberately has no foreign keys.** It describes a *period*, not a set of records. Linking it to the specific tasks and entries that informed it would imply that deleting a task should invalidate a reflection, which is wrong — a reflection is a record of what was said about a period at a point in time.

---

## Indexes

Derived from the queries the business logic actually performs.

| Entity | Index | Serves |
|---|---|---|
| `Task` | `(plannedDate, position)` unique | Day ordering, S1 |
| `Task` | `(completedAt, plannedDate)` | Carry-over query, S2 |
| `Task` | `(goalId)` | Progress derivation, S4 |
| `Goal` | `(scope, periodStart)` | Period goal lookup, S5 to S7 |
| `Goal` | `(parentGoalId)` | Child lookup for the deletion block, S3 |
| `Session` | `(token)` unique | Session validation on every request |
| `Entry` | `(entryDate)` | Period reads |
| `Attachment` | `(entryId)` | Entry attachment lookup |
| `Reflection` | `(horizon, periodStart)` unique | Reflection lookup |

---

## Validation Constraints

Expressed as Zod-compatible rules, shared client and server per Q8:A.

| Field | Rule |
|---|---|
| `Task.title` | Trimmed, 1 to 200 characters. Empty rejected (FR-1.1) |
| `Task.notes` | Optional, up to 5000 characters |
| `Task.plannedDate` | Valid date, no time component |
| `Goal.title` | Trimmed, 1 to 200 characters |
| `Goal.description` | Optional, up to 2000 characters |
| `Goal.scope` | One of `week`, `month`, `year` |
| `Goal.periodStart` | Valid date, normalised for its scope |
| `Entry.bodyMarkdown` | 1 to 50000 characters |
| `Entry.moodRating` | Optional integer 1 to 5 |
| `Tag.name` | Trimmed, lower-cased, 1 to 30 characters |
| `Attachment.sizeBytes` | 1 to 26214400 |
| `Account.username` | Trimmed, 1 to 100 characters |
| Password (input only) | Minimum 12 characters. Never stored |

---

## Resolved `[FD]` Items

| Item | Resolution |
|---|---|
| Mood scale values | 1 to 5, labelled Rough / Low / Okay / Good / Great, per Q8:B |
| Task dual-date model | `plannedDate` plus nullable `completedAt`, per Q1:C |
| Task ordering representation | Contiguous zero-based `position` per date |
| Password hash algorithm | Argon2id, per Q9:A |
| Session duration | 30-day sliding inactivity window, per Q9:A |

Remaining `[FD]` items belong to Unit 2 (search matching strategy) and Unit 3 (prompt templates, retry policy, token budgeting, export format).
