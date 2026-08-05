# Business Logic Model — Unit 2: Journalling

**Phase**: 🟢 CONSTRUCTION · **Unit**: 2 of 3 · **Date**: 2026-08-05

---

## Algorithm 1: Create an entry with tags

```
create(entryDate, bodyMarkdown, moodRating?, tagNames[]):
    validate                                  # ER-1, MO-1
    normalised = unique(lowercase(trim(t)) for t in tagNames)   # TG-1, TG-2
    if count(normalised) > 20: return ValidationFailed

    transaction:
        entry = insert Entry { entryDate, writtenAt: now(), bodyMarkdown, moodRating }
        for name in normalised:
            tag = select Tag where name = name
                  ?? insert Tag { name }      # TG-2: reuse, never duplicate
            insert EntryTag { entry.id, tag.id }
    return entry
```

`writtenAt` is set here and never again (ER-3). A later edit changes the body, not when it was written.

## Algorithm 2: Replace an entry's tags

```
setTags(entryId, tagNames[]):
    normalised = unique(lowercase(trim(t)) for t in tagNames)
    transaction:
        delete all EntryTag where entryId = entryId       # TG-3: full replacement
        for name in normalised:
            tag = find or create Tag { name }
            insert EntryTag { entryId, tag.id }
    # TG-4: tags left with no associations are deliberately NOT deleted
```

Full replacement rather than add/remove, so there is no ordering ambiguity when a set changes.

## Algorithm 3: Render markdown safely

```
render(bodyMarkdown) -> html:
    parser configured with:
        html: false          # MR-2: raw HTML is NOT PARSED, not sanitised afterwards
        images: disabled     # MR-3: attachments are the image path
        linkify: false       # only explicit links become links
    html = parse(bodyMarkdown)
    for each link in html:
        if scheme not in {http, https, mailto}: strip the href   # MR-4
    return html
```

The distinction in MR-2 matters. Parsing HTML and cleaning it afterwards makes safety depend on a sanitiser being correct forever; not parsing it means there is nothing to clean. With the Security extension off, there is no compliance gate that would catch a sanitiser regression, so the stronger option is the right one.

## Algorithm 4: Day mood derivation (MO-4)

```
dayMood(date) -> rating | null:
    candidates = entries on date where moodRating is not null
                 ordered by writtenAt descending
    return candidates.first?.moodRating ?? null
```

Entries with no mood are **skipped**, not treated as clearing the day's mood. So an unrated entry written after a rated one does not blank the day out.

Already implemented in Unit 1's `PeriodSnapshotReader` and unchanged by Unit 2.

**Rejected alternatives**: the mean, because averaging an ordinal subjective scale produces values with no label on a labelled scale; most-extreme and lowest, because both let one bad hour define a whole day, which in an application built to surface real patterns would actively mislead.

## Algorithm 5: Search (SR-1 to SR-6, completing S8)

```
search(query, tagFilter?) -> SearchResult[]:
    if query is blank and tagFilter is absent:
        return []                             # SR-5: prompt, do not dump everything

    matches = entries where
        (query is blank or lower(bodyMarkdown) contains lower(query))   # SR-1
        and (tagFilter is absent or entry has that tag)                 # SR-3

    if query is not blank:
        # SR-2: one box covers body and tags
        tagMatches = entries having a tag whose name contains lower(query)
        matches = union(matches, tagMatches)

    order matches by entryDate desc, writtenAt desc                     # SR-4
    return [{ entry, excerpt: around(query, bodyMarkdown), matchedTags }]
```

```
around(query, body) -> excerpt:
    if query is blank: return first 160 characters
    i = index of lower(query) in lower(body)
    if i < 0: return first 160 characters
    return body[max(0, i - 60) .. i + 100] with ellipses where truncated
```

The excerpt exists because S8 requires results show enough context to identify the entry.

## Algorithm 6: Attach a file (AT-2, AT-4, AT-10)

```
attach(entryId, file):
    if file.sizeBytes > 26_214_400:
        return FileTooLarge(file.sizeBytes, 26_214_400)   # AT-2, AT-3

    ref = "{year}/{month}/{generatedId}"                  # AT-4, from entry date
    storePort.put(file.stream, ref)                       # binary first

    try:
        metadata = insert Attachment {
            entryId, filename: file.filename,             # AT-5: DB only, never a path
            contentType: file.contentType,                # AT-1: no whitelist
            sizeBytes, storageRef: ref
        }
    catch:
        storePort.delete(ref)                             # AT-10: compensating cleanup
        rethrow

    return metadata
```

The compensating delete exists because a filesystem write and a database insert cannot share a transaction. A binary with no metadata row is invisible and unreclaimable, so it is cleaned up explicitly.

## Algorithm 7: Delete an attachment (AT-8, Q9:C)

```
delete(attachmentId):
    metadata = find or return NotFound
    storePort.delete(metadata.storageRef)   # binary FIRST — if this fails, nothing is lost
    delete Attachment row
```

**Ordering rationale.** Metadata-first would mean a failed binary delete leaves an invisible orphaned file accumulating on disk with no record of it. Binary-first means a failed metadata delete leaves a row pointing at nothing — which is visible, diagnosable, and repairable. Neither ordering is transactional; this one fails loudly rather than silently.

## Algorithm 8: Delete an entry (ER-7, AT-9)

```
deleteEntry(entryId):
    attachments = list for entry
    for a in attachments:
        storePort.delete(a.storageRef)      # binaries first, same reasoning as Algorithm 7
    transaction:
        delete EntryTag where entryId       # cascade also covers this
        delete Attachment where entryId
        delete Entry
    # TG-4: tags themselves survive
```

## Error paths

| Scenario | `AppError` | Behaviour |
|---|---|---|
| Empty body | `ValidationFailed` | Rejected client and server side |
| Body over 50,000 characters | `ValidationFailed` | Limit named |
| Mood outside 1 to 5 | `ValidationFailed` | |
| More than 20 tags | `ValidationFailed` | |
| Entry not found | `NotFound` | |
| File over 25MB | `FileTooLarge` | Actual limit named (AT-3) |
| Binary write fails | `ValidationFailed` | No metadata row created |
| Metadata insert fails after binary write | rethrown | Binary already cleaned up (AT-10) |
| Binary delete fails | rethrown | Metadata left intact, so nothing is silently lost |
| Blank search with no tag filter | not an error | Empty result plus a prompt (SR-5) |

## Invariants

| Invariant | Enforced by |
|---|---|
| `writtenAt` never changes after creation | ER-3, no update path sets it |
| Null mood is never rendered or aggregated as 3 | MO-2, MO-5, nullable column |
| A tag name exists at most once | TG-2, unique constraint |
| No user-supplied filename ever appears in a filesystem path | AT-4, generated ids only |
| No attachment is served inline | AT-6, `Content-Disposition` on the route |
| An entry's deletion leaves no orphaned binaries or tag links | ER-7, AT-9 |
| Raw HTML never reaches rendered output | MR-2, parser configuration |

## Unit 1 files this unit changes

Exactly two, as predicted in `unit-of-work-dependency.md`:

1. **Today view journal panel** — the placeholder becomes the real entry list and editor
2. **Search UI** — gains journal results, completing S8

`PeriodSnapshotReader`, the Month view mood affordance, and the schema are all untouched.
