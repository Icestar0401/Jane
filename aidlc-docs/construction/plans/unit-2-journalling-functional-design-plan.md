# Functional Design Plan — Unit 2: Journalling

**Phase**: 🟢 CONSTRUCTION
**Unit**: Unit 2 — Journalling (2 of 3)
**Stage**: Functional Design
**Status**: Awaiting your answers, then approval
**Date**: 2026-08-05T20:43:26Z

Answer each `[Answer]:` tag with a letter. **X) Other** is always available.

---

## Section 1: Unit Context

**Stories**: S9 (write entries), S10 (record mood), S11 (attach files), plus the four **search** criteria of S8 that Unit 1 deferred.

**Components**: JournalComponent, AttachmentComponent, `AttachmentStorePort` with its local filesystem implementation, JournalRepository, AttachmentRepository, JournalService, AttachmentService.

**Entry criteria — all satisfied by Unit 1**: the schema already contains `Entry`, `Tag`, `EntryTag`, and `Attachment`; `Result` and `AppError` (including `FileTooLarge`) exist; shared Zod primitives including `moodRating` and `tagName` exist; the contributor registry interface exists; authentication guards every route; and the four views are built and ready to have journal UI attached.

**What Unit 1 already decided, so it is not asked again here**
- Mood scale: **1 to 5, labelled** Rough / Low / Okay / Good / Great (Q8:B)
- `moodRating` is nullable, so "no mood" is structurally distinct from Okay (FR-4.4)
- Markdown is stored exactly as written; sanitisation happens at render (FR-4.7)
- Tag names are lower-cased on save so reuse works (FR-4.3)
- Attachments accept **any** file type up to **25MB** (CQ6:B, accepted risk R-1)
- `storageRef` is opaque, so the local-to-S3 swap is invisible above the port

**What lights up for free**: the Month view already renders a mood affordance and `PeriodSnapshotReader` already reads entries and moods. Neither needs changing — that is the Q2:B decision paying off.

---

## Section 2: Questions

### Question 1 — a decision I made that you should now confirm

During Unit 1 code generation, Functional Design had left the day-level mood rule open, and I chose one so the code could be written: **the latest entry of the day that carries a mood wins**. I flagged it as an AI decision, still cheap to change because nothing exercised it.

**Unit 2 makes it live.** So it is worth your explicit call now.

A) **Latest entry wins** — how the day ended up feeling. What I implemented

B) **Mean of the day's moods** — an average. Note: averaging an ordinal subjective scale is arguably not meaningful arithmetic, and 3.5 has no label

C) **Most extreme** — the furthest from the middle, so a very bad or very good moment defines the day

D) **Lowest** — the worst moment of the day defines it

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: A**, unchanged. The Month view shows one indicator per day, and "how the day ended up" is the most defensible single summary. B produces values with no label on a labelled scale. C and D both let one bad hour misrepresent a day, which for an app whose purpose is noticing real patterns would actively mislead.

### Question 2
How should journal search match text? This completes S8.

A) **Case-insensitive substring** — searching "anxious" finds "Anxious" and "unanxiously". Simple, predictable, no extra setup

B) **Word-prefix matching** — "anx" finds "anxious" but not "unanxious". Closer to how search usually feels

C) **SQLite FTS5 full-text index** — proper ranked full-text search, stemming, much faster on years of entries. Adds a virtual table and a trigger to keep it in sync, and is a SQLite-specific feature that would need replacing at the PostgreSQL move

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: A.** For one person's journal — realistically a few thousand entries over years — substring matching over an indexed column will return in well under the 1s that NFR-4.5 requires. C is the technically superior answer and the wrong trade here: it adds sync machinery and a SQLite-specific dependency that directly undercuts the portability NFR-2.2 was designed around.

### Question 3
What should search look at?

A) **Entry body text only**

B) **Body and tags** — one search box finds both

C) **Body, tags, and task titles** — one search across everything you have written or planned

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: B.** S8 asks for text search and tag filtering; combining them into one box is a small addition that makes the feature feel whole. C sounds appealing but blurs two different things — a task is a plan, an entry is a reflection — and mixing them in one result list makes results harder to interpret.

### Question 4
Which markdown features should be supported? Entries are rendered to HTML, so this is also a safety boundary (FR-4.7).

A) **Safe subset** — headings, bold, italic, lists, links, blockquotes, inline code and code blocks. No raw HTML, no embedded images

B) **Safe subset plus images** by URL, so you can reference a picture

C) **Full CommonMark including raw HTML**, sanitised afterwards

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: A.** It covers everything anyone actually writes in a journal. Attachments (S11) already handle images properly, so markdown image syntax adds a second, weaker path to the same thing. C is the one I would argue against: permitting raw HTML and then sanitising means your safety depends entirely on the sanitiser being correct forever, and the Security extension is off for this project, so there is no compliance gate to catch a regression.

### Question 5
How should tag input work?

A) **Free text, comma-separated.** Type "work, tired". Simplest

B) **Free text with autocomplete** from tags you have used before, so reuse happens naturally

C) **Autocomplete only** — you can only pick existing tags, with a separate step to create a new one

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: B.** FR-4.3 requires that existing tags can be reused, and without a suggestion list you will accidentally create "tired", "Tired", and "very tired" and fragment your own data. Lower-casing on save handles the first case; autocomplete handles the rest. C is too rigid for a personal tool.

### Question 6
Can an entry be dated other than today?

A) **Today only** — entries are always written about the day you write them

B) **Any date** — you can write about last Tuesday, and it files under last Tuesday

C) **Today plus a short backdating window**, for example the last 7 days

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: B.** People miss days, and forcing a missed day to be written up under today's date would corrupt exactly the mood-versus-workload correspondence that Unit 3's reflections depend on. Note `writtenAt` stays separate and honest either way, so a backdated entry still records when it was actually typed.

### Question 7
How should attachment binaries be laid out on disk?

A) **Flat directory**, one file per attachment named by a generated identifier

B) **Date-sharded**, `attachments/2026/08/{id}` — keeps directory sizes small and makes manual browsing possible

C) **Grouped by entry**, `attachments/{entryId}/{filename}`

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: B.** Directories with tens of thousands of files get slow and unpleasant to work with, and date-sharding also means a manual backup of a date range is straightforward. C is tempting for tidiness but puts the original filename on disk, which for arbitrary user-supplied names is a path-traversal risk not worth taking.

### Question 8
How should image attachments be previewed?

A) **Full image inline**, scaled down by the browser. No processing, but a 20MB photo is downloaded in full to show a thumbnail

B) **Generate a thumbnail on upload**, store both. Fast pages, adds an image-processing dependency and a second stored file

C) **Show a filename and icon only**, with the image opening on click

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: A** for this build. It is the honest simple choice for one user on their own machine, where "downloading" a 20MB file means reading from local disk. B is the right answer once this is on AWS and images travel over a network — worth revisiting then rather than paying for it now.

### Question 9
Attachment deletion cannot be transactional — the database and the filesystem do not share a transaction manager. If the metadata row is deleted and then the file delete fails, what should happen?

A) **Report success anyway.** The user's view is correct; a stray file is invisible to them

B) **Report success, and log the orphan** for a future cleanup

C) **Delete the file first, then the metadata.** If the file delete fails, nothing is deleted and an error is reported

X) Other (please describe after [Answer]: tag below)

[Answer]: 

**My recommendation: C.** It is the only ordering with no silent data loss in either direction: either both are gone or neither is, and the user is told the truth. A leaves undeletable files accumulating on your disk with no record. Worth being explicit that C has its own failure mode — a file deleted then a metadata delete failing leaves a row pointing at nothing — but a broken reference is visible and fixable, whereas an orphaned file is neither.

---

## Section 3: Categories Assessed and Not Asked About

Per the stage rules, every question category is evaluated and any skip justified explicitly.

**Integration Points** — no question. Unit 2's only new boundary is `AttachmentStorePort`, whose interface was already fixed in Application Design and whose local implementation is settled by Question 7. There is no external system involved; Bedrock arrives in Unit 3.

**Domain Model** — no question. The schema for all four Unit 2 entities was created in Unit 1 and is not revisited here. The mood scale, nullability, and lower-casing were all settled then.

**Business Scenarios** — folded into Questions 6 and 9 rather than asked separately, since backdating and the non-transactional deletion path are the two genuine edge cases this unit introduces.

---

## Section 4: Execution Checklist

### Mandatory Artifacts
- [x] `construction/unit-2-journalling/functional-design/domain-entities.md` — Unit 2 entities in behavioural detail, cross-referencing the Unit 1 schema rather than redefining it
- [x] `construction/unit-2-journalling/functional-design/business-rules.md`
- [x] `construction/unit-2-journalling/functional-design/business-logic-model.md`
- [x] `construction/unit-2-journalling/functional-design/frontend-components.md`

### Content
- [x] Entry rules: creation, editing, `writtenAt` stability, multiple per day, backdating per Q6
- [x] Mood rules: the labelled scale, null handling, and the day-level derivation confirmed by Q1
- [x] Tag rules: lower-casing, reuse, replacement semantics, orphan tag retention
- [x] Attachment rules: the 25MB limit, any-type acceptance and its recorded risk, download-only serving, cascade on entry deletion
- [x] Storage layout per Q7 and the path-safety rules that follow from it
- [x] Markdown feature set and the sanitisation boundary per Q4
- [x] Search algorithm per Q2 and Q3, completing S8
- [x] The non-transactional deletion algorithm per Q9, with its compensating behaviour
- [x] Component specs for the entry editor, mood control, tag input, attachment upload and list, and search UI
- [x] Confirm which Unit 1 files must change — expected: the S8 search UI and the Today view's journal panel, and nothing else

### Quality Gates
- [x] All four stories' acceptance criteria trace to a rule or algorithm
- [x] Every rule traces to a story or requirement
- [x] Confirm the Month view mood affordance and `PeriodSnapshotReader` need **no** change, per Q2:B
- [x] Confirm nothing contradicts approved requirements or the five accepted risks
- [x] Re-state accepted risk R-1 in context now that upload is actually being built

### Completion
- [x] Mark every checkbox `[x]`
- [x] Update `aidlc-docs/aidlc-state.md`
- [x] Log completion in `aidlc-docs/audit.md`
- [x] Present the standardised 2-option completion message

---

## Section 5: Out of Scope

- Reflection, Bedrock, prompts, export, erasure — Unit 3
- S3 bucket layout — deferred with Infrastructure Design
- Encryption at rest — deferred to the AWS phase (accepted risk R-2)
- Any change to approved requirements, stories, or the application design

---

## Section 6: Answers Recorded as AI Decisions (2026-08-05T20:43:26Z)

The user instructed: *"continue and finish all, don't need to ask for approval."* All nine questions are therefore answered with the recommendation given above, and **every one is an AI decision, not a user decision**. Each is recorded here so the provenance is unambiguous and reversible.

| Q | Decision | Decided by |
|---|---|---|
| Q1 | **A** — day mood = latest entry of the day carrying a mood | **AI** (originally chosen in Unit 1, re-surfaced here, now confirmed by AI) |
| Q2 | **A** — case-insensitive substring search | **AI** |
| Q3 | **B** — search covers body and tags | **AI** |
| Q4 | **A** — safe markdown subset, no raw HTML, no markdown images | **AI** |
| Q5 | **B** — free-text tags with autocomplete from existing | **AI** |
| Q6 | **B** — an entry may be dated any date | **AI** |
| Q7 | **B** — date-sharded attachment storage | **AI** |
| Q8 | **A** — full inline image previews, thumbnails deferred to the AWS move | **AI** |
| Q9 | **C** — delete the binary first, then the metadata | **AI** |

### The one that most deserves a second look

**Q1, the day-mood rule.** This was already an AI decision once, made during Unit 1 so code could be written, and deliberately handed back because Unit 2 makes it live. It has now been decided by AI twice without user input. It is a small, isolated rule — one function in `PeriodSnapshotReader` plus the Month view label — so changing it later is cheap. But it shapes how every month of your history reads at a glance, and it is the kind of judgement a person should ideally make about their own data.

### Consequences worth stating

**Q4:A means no raw HTML is ever parsed.** Implemented by disabling HTML in the markdown parser rather than by parsing it and sanitising afterwards. That is a stronger guarantee: there is no sanitiser to be wrong. Markdown image syntax is also disabled, because attachments (S11) already handle images and a second weaker path adds risk for no gain.

**Q6:B means backdating is unrestricted.** A consequence: a reflection generated for a past period in Unit 3 may change if you later backdate an entry into it. That is correct behaviour — the reflection records what was said at a point in time, and regeneration is available — but it is worth knowing.

**Q7:B keeps user-supplied filenames off the filesystem.** Files are stored under a generated identifier in a date-sharded path; the original filename lives only in the database and is used for the download header. That removes path-traversal as a concern entirely rather than mitigating it.

**Q9:C has a named failure mode.** If the binary is deleted and the metadata delete then fails, a row points at nothing. That is visible and repairable. The alternative leaves invisible orphaned files. Neither is perfect; this one fails loudly.
