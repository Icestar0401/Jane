# Business Rules — Unit 2: Journalling

**Phase**: 🟢 CONSTRUCTION · **Unit**: 2 of 3 · **Date**: 2026-08-05

Entity definitions were settled in Unit 1 (`unit-1-.../domain-entities.md`) because the whole schema was created there. This document defines the **behaviour** Unit 2 adds.

---

## Entry Rules

| ID | Rule | Traces to |
|---|---|---|
| **ER-1** | An entry requires a non-empty body after trimming, maximum 50,000 characters | S9, FR-4.1 |
| **ER-2** | Multiple entries per day are permitted, each with its own `writtenAt` | S9, FR-4.1 |
| **ER-3** | `writtenAt` is set once on creation and is **never** changed by a later edit | S9 acceptance criteria |
| **ER-4** | An entry may be dated any date, past or future (Q6:B). `entryDate` and `writtenAt` are independent | S9, Q6:B |
| **ER-5** | Body markdown is stored exactly as written. No transformation on save | FR-4.7 |
| **ER-6** | Entries for a day are listed oldest first, matching how the day unfolded | S9 |
| **ER-7** | Deleting an entry removes its attachments and tag associations, leaving nothing orphaned | S11, FR-5.x |

## Markdown Rules

| ID | Rule | Traces to |
|---|---|---|
| **MR-1** | Supported: headings, bold, italic, strikethrough, ordered and unordered lists, links, blockquotes, inline code, code blocks, horizontal rules | Q4:A |
| **MR-2** | **Raw HTML is not parsed at all.** The parser has HTML disabled, so there is no HTML to sanitise | FR-4.7, Q4:A |
| **MR-3** | Markdown image syntax is disabled. Attachments are the image path (S11) | Q4:A |
| **MR-4** | Link URLs are restricted to `http`, `https`, and `mailto`. `javascript:` and `data:` are rejected | FR-4.7 |
| **MR-5** | Rendering happens at display time, never at save time | FR-4.7 |

**Why MR-2 is phrased as "not parsed" rather than "sanitised"**: disabling HTML in the parser means a malicious payload never becomes markup in the first place. Parsing it and then cleaning it up makes safety depend on a sanitiser being correct forever — and with the Security extension off there is no compliance gate to catch a regression in that sanitiser.

## Mood Rules

| ID | Rule | Traces to |
|---|---|---|
| **MO-1** | Mood is an integer 1 to 5 on the fixed labelled scale: 1 Rough, 2 Low, 3 Okay, 4 Good, 5 Great | FR-4.4, FR-4.5, Q8:B (Unit 1) |
| **MO-2** | Mood is optional. Null means **no mood recorded** and is never treated as 3 | FR-4.4 |
| **MO-3** | Mood can be set, changed, and cleared after creation | S10 |
| **MO-4** | A day's single mood indicator is the mood of the **latest entry that carries one**. Entries with no mood are skipped, not treated as clearing it | S10, Q1:A |
| **MO-5** | Null moods are excluded from any aggregation rather than contributing a middle value | FR-4.4 |

**MO-4 provenance**: decided by AI, twice — once during Unit 1 code generation so the reader could be written, then again here. See the Unit 2 plan Section 6. It is one function plus a label, so it stays cheap to change.

## Tag Rules

| ID | Rule | Traces to |
|---|---|---|
| **TG-1** | Tag names are trimmed, lower-cased on save, 1 to 30 characters | FR-4.3 |
| **TG-2** | A tag name is unique. Applying an existing name reuses the row rather than creating a duplicate | FR-4.3 |
| **TG-3** | Setting tags on an entry **replaces** the whole set, avoiding add/remove ordering ambiguity | FR-4.3 |
| **TG-4** | A tag with no remaining associations is **kept**, not garbage-collected, so previously used tags stay available for reuse | FR-4.3 |
| **TG-5** | Tag suggestions are drawn from tags already used, ordered by frequency then name (Q5:B) | Q5:B |

**TG-4 reasoning**: deleting unused tags would make the autocomplete list shrink as you tidy up, removing exactly the vocabulary you built. The cost of keeping them is a few rows.

## Attachment Rules

| ID | Rule | Traces to |
|---|---|---|
| **AT-1** | Any content type is accepted. There is no whitelist | CQ6:B, accepted risk **R-1** |
| **AT-2** | Maximum 25MB (26,214,400 bytes) per file, enforced server-side | FR-5.2 |
| **AT-3** | A file over the limit is rejected with `FileTooLarge` naming the actual limit | S11 |
| **AT-4** | Binaries are stored under a **generated** identifier in a date-sharded path. The user-supplied filename never touches the filesystem | Q7:B, FR-5.5 |
| **AT-5** | The original filename is stored in the database and used only for the download header | FR-5.3 |
| **AT-6** | Attachments are served with `Content-Disposition: attachment` and are never rendered or executed by the server | FR-5.6 |
| **AT-7** | Images are previewed inline at full size. No thumbnail generation in this build | Q8:A |
| **AT-8** | Deleting an attachment deletes the **binary first**, then the metadata row (Q9:C) | Q9:C |
| **AT-9** | Deleting an entry deletes all its attachments, binaries included | S11 |
| **AT-10** | If a binary write succeeds but the metadata insert fails, the binary is deleted before the error is returned | Application Design, compensating action |

**AT-1 is a live risk now.** Unit 2 is where unrestricted upload actually gets built. It is contained while this is local and single-user, and AT-4 plus AT-6 limit the blast radius — nothing lands on disk under a user-controlled name, and nothing is served inline. It becomes materially more serious the moment the app is internet-facing, and `requirements.md` flags it for revisit before the AWS move.

## Search Rules — completing S8

| ID | Rule | Traces to |
|---|---|---|
| **SR-1** | Search is case-insensitive substring matching over entry body text (Q2:A) | S8, Q2:A |
| **SR-2** | Search also matches tag names, so one box covers both (Q3:B) | S8, Q3:B |
| **SR-3** | A tag filter may be applied independently of a text query | S8, FR-3.6 |
| **SR-4** | Results are ordered newest first, with entry date and a body excerpt for context | S8 |
| **SR-5** | An empty query with no tag filter returns nothing and prompts for input, rather than dumping every entry | S8 |
| **SR-6** | A query with no matches returns a clear empty state, not a blank screen | S8 acceptance criteria |

**SR-1 reasoning**: SQLite FTS5 would be the better search engine and was rejected deliberately. It requires a virtual table plus triggers to stay in sync, and it is a SQLite-specific feature that would have to be rebuilt at the PostgreSQL move — undercutting the portability NFR-2.2 exists to protect. Substring matching over an indexed column meets NFR-4.5's one-second target comfortably at one person's data volume.

---

## Rule Coverage by Story

| Story | Rules |
|---|---|
| S8 (search criteria) | SR-1 to SR-6 |
| S9 Write about how my day went | ER-1 to ER-7, MR-1 to MR-5, TG-1 to TG-5 |
| S10 Record how I felt | MO-1 to MO-5 |
| S11 Attach files to an entry | AT-1 to AT-10 |

All four Unit 2 stories covered.

## What must not change

Confirmed as part of this design: the Month view's mood affordance and `PeriodSnapshotReader` require **no modification**. Unit 1 built both against the full schema per decision Q2:B, so supplying entries is sufficient to light them up. The only Unit 1 files Unit 2 touches are the Today view's journal panel and the search UI.
