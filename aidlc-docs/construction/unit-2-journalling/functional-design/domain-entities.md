# Domain Entities — Unit 2: Journalling

**Phase**: 🟢 CONSTRUCTION · **Unit**: 2 of 3 · **Date**: 2026-08-05

**Entity definitions are not repeated here.** The complete schema for `Entry`, `Tag`, `EntryTag`, and `Attachment` was created in Unit 1 per decision Q2:B, and is defined in `../../unit-1-foundation-and-planning/functional-design/domain-entities.md`. Duplicating it would create two sources of truth that drift.

This document records what Unit 2 adds on top: the domain-facing shapes and the storage layout.

---

## Schema: no changes

Unit 2 requires **no migration**. All four tables, their indexes, and their constraints already exist:

| Table | Already has |
|---|---|
| `Entry` | `entryDate`, `writtenAt`, `bodyMarkdown`, nullable `moodRating`, indexes on `entryDate` and `moodRating` |
| `Tag` | unique lower-cased `name` |
| `EntryTag` | composite key `(entryId, tagId)`, index on `tagId` |
| `Attachment` | `filename`, `contentType`, `sizeBytes`, unique opaque `storageRef`, index on `entryId`, cascade from `Entry` |

That the schema needed no change is the payoff from Q2:B, and it is worth noting as evidence the decision was correct rather than merely convenient.

## Domain shapes Unit 2 introduces

```
EntryRecord        id, entryDate, writtenAt, bodyMarkdown, moodRating | null
EntryWithDetail    EntryRecord + tags: string[] + attachments: AttachmentRecord[]
AttachmentRecord   id, entryId, filename, contentType, sizeBytes, storageRef, createdAt
TagSummary         name, usageCount
SearchResult       entry: EntryRecord, excerpt: string, matchedTags: string[]
IncomingFile       filename, contentType, sizeBytes, stream
```

`EntryWithDetail` exists because the entry editor and the day panel both need an entry together with its tags and attachments, and assembling that in two places would drift.

## Mood scale

Fixed and labelled (Q8:B, Unit 1). The labels are part of the definition, not presentation: an unlabelled 1-to-10 scale drifts over years, and FR-4.5 requires moods stay comparable across periods.

| Value | Label |
|---|---|
| 1 | Rough |
| 2 | Low |
| 3 | Okay |
| 4 | Good |
| 5 | Great |

`null` means **no mood recorded**, and is structurally distinct from 3 (FR-4.4).

## Attachment storage layout (Q7:B)

```
{ATTACHMENT_DIR}/
  2026/
    08/
      k3f9x2a7q1... (generated id, no extension)
```

| Property | Decision | Why |
|---|---|---|
| Path shape | `{year}/{month}/{generatedId}` | Directories with tens of thousands of files become slow and unpleasant; date sharding also makes backing up a date range straightforward |
| Filename on disk | Generated identifier only | **The user-supplied filename never reaches the filesystem.** This removes path traversal as a concern rather than mitigating it |
| Extension on disk | None | An extension on disk invites a server or OS to infer a type. Type lives in the database |
| Original filename | Database only | Used for the `Content-Disposition` download header (AT-5) |
| `storageRef` | The relative path, treated as **opaque** by every caller | Callers cannot interpret it as a path, which is what makes the S3 swap invisible (NFR-2.3) |

**At the AWS move** this becomes an S3 key with the same shape, and `storageRef` keeps working unchanged because nothing above the port interprets it.

## Validation constraints

| Field | Rule |
|---|---|
| `bodyMarkdown` | Trimmed, 1 to 50,000 characters |
| `entryDate` | Valid date, any value (Q6:B) |
| `moodRating` | Optional integer 1 to 5 |
| Tag name | Trimmed, lower-cased, 1 to 30 characters |
| Tag set per entry | Maximum 20 tags, deduplicated after lower-casing |
| `sizeBytes` | 1 to 26,214,400 |
| `filename` | 1 to 255 characters. Stored, never used as a path |
| Search query | 0 to 200 characters |

The 20-tag cap is new here and not from a requirement — it is a guard against a pathological paste. Recorded as an implementation judgement rather than presented as derived.
