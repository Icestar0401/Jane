# Frontend Components — Unit 2: Journalling

**Phase**: 🟢 CONSTRUCTION · **Unit**: 2 of 3 · **Date**: 2026-08-05

---

## Component hierarchy

```
TodayView                                    (existing — placeholder replaced)
└── DayEntriesPanel                          ← replaces the Unit 1 placeholder
    ├── EntryComposer
    │   ├── MarkdownTextarea
    │   ├── MoodSelector
    │   ├── TagInput  (autocomplete)
    │   └── AttachmentPicker
    └── EntryCard[]
        ├── RenderedMarkdown
        ├── MoodBadge
        ├── TagList
        ├── AttachmentList
        │   ├── ImagePreview[]               (inline, full size — Q8:A)
        │   └── FileDownloadLink[]
        └── EntryActions  (edit, delete)

SearchPage                                   ← new route /search, completes S8
├── SearchBar
├── TagFilterChips
└── SearchResultCard[]
```

## Specifications

### DayEntriesPanel
| | |
|---|---|
| Props | `date`, `entries: EntryWithDetail[]` |
| State | `editingId \| null` |
| Behaviour | Entries oldest first (ER-6). Composer at the bottom |
| Empty state | "Nothing written for this day yet" plus the composer, not a bare panel |
| `data-testid` | `day-entries-panel`, `day-entries-list` |

### EntryComposer
| | |
|---|---|
| Props | `date`, `entry?` for editing |
| State | `body`, `mood \| null`, `tags: string[]`, `files: File[]`, `pending`, `error` |
| Actions | `createEntryAction`, `updateEntryAction` |
| Validation | Body 1 to 50,000. Submit disabled while empty |
| Note | The date is editable, defaulting to the current view's date (Q6:B backdating) |
| `data-testid` | `entry-composer`, `entry-composer-body-input`, `entry-composer-date-input`, `entry-composer-submit-button`, `entry-composer-error` |

### MoodSelector
| | |
|---|---|
| Props | `value: 1..5 \| null`, `onChange` |
| Behaviour | Five labelled buttons — Rough, Low, Okay, Good, Great — plus an explicit **Clear** |
| Critical | "No mood" is a real, selectable state, visually distinct from Okay. MO-2 requires null never read as 3, and a control with no clear option would force a value |
| Accessibility | A radiogroup. Each option carries its **label as text**, never colour alone |
| `data-testid` | `mood-selector`, `mood-selector-option-{1..5}`, `mood-selector-clear` |

### TagInput
| | |
|---|---|
| Props | `value: string[]`, `suggestions: TagSummary[]`, `onChange` |
| State | `draft`, `suggestionsOpen` |
| Behaviour | Type to filter existing tags (TG-5); Enter or comma commits; committed tags show as removable chips |
| Why autocomplete | Without it you create "tired", "Tired", and "very tired" and fragment your own vocabulary. Lower-casing fixes the first; suggestions fix the rest |
| Limit | 20 tags, with the cap stated in the UI before it is hit |
| `data-testid` | `tag-input`, `tag-input-field`, `tag-input-suggestion-{name}`, `tag-input-chip-{name}`, `tag-input-remove-{name}` |

### AttachmentPicker
| | |
|---|---|
| Props | `entryId`, `onAttached` |
| State | `pending`, `error` |
| Behaviour | Any file type accepted (AT-1). Client-side size check rejects over 25MB **before** upload, naming the limit |
| Note | The client check is a courtesy; AT-2's server check is authoritative |
| `data-testid` | `attachment-picker`, `attachment-picker-input`, `attachment-picker-error` |

### AttachmentList
| | |
|---|---|
| Props | `attachments: AttachmentRecord[]`, `onDelete` |
| Behaviour | Images render inline at full size (AT-7, Q8:A). Everything else is a download link showing the original filename |
| Security | Every attachment is fetched from a route that sets `Content-Disposition: attachment` (AT-6). Images are displayed via `<img>` pointing at that route, so the browser renders them but the server never serves anything inline as HTML |
| `data-testid` | `attachment-list`, `attachment-item-{id}`, `attachment-item-{id}-delete-button`, `attachment-image-{id}` |

### RenderedMarkdown
| | |
|---|---|
| Props | `html` — pre-rendered on the server |
| Behaviour | Renders the safe subset. No raw HTML exists in the input because the parser never produced any (MR-2) |
| `data-testid` | `rendered-markdown` |

### MoodBadge
| | |
|---|---|
| Props | `mood: 1..5 \| null` |
| Behaviour | Renders the **label**, not just a colour or number. Renders nothing at all when null — absence is not a value |
| `data-testid` | `mood-badge`, `mood-badge-{value}` |

### SearchPage, SearchBar, SearchResultCard
| | |
|---|---|
| Route | `/search` |
| State | `query`, `tagFilter` — both in the URL so a search is linkable |
| Behaviour | Blank query with no tag filter shows a prompt, not every entry (SR-5). No matches shows a clear empty state (SR-6) |
| Results | Newest first, with the date, a matching excerpt, and matched tags. Each links to its day |
| `data-testid` | `search-page`, `search-bar-input`, `search-tag-filter-{name}`, `search-results`, `search-result-{id}`, `search-empty-state`, `search-prompt` |

## Interaction flows

**Write an entry**
```
Type body → optionally pick a mood → optionally add tags → Save
  → client validation → createEntryAction → revalidate → appears in the day list
```

**Attach a file**
```
Choose file → client size check (rejects >25MB naming the limit)
  → attachAction → binary stored, then metadata (Algorithm 6)
  → on metadata failure the binary is cleaned up before the error surfaces
```

**Delete an attachment**
```
Click delete → confirm → deleteAttachmentAction
  → binary deleted first, then the row (Algorithm 7)
  → on binary failure nothing is deleted and an error is shown
```

**Search**
```
Type in the search bar → query goes into the URL → server searches body and tags
  → results newest first with excerpts, or an explicit empty state
```

## Server Action bindings

| Component | Action | Service method |
|---|---|---|
| EntryComposer (new) | `createEntryAction` | `JournalService.create` |
| EntryComposer (edit) | `updateEntryAction` | `JournalService.update` |
| MoodSelector | `setEntryMoodAction` | `JournalService.setMood` |
| TagInput | `setEntryTagsAction` | `JournalService.setTags` |
| EntryActions delete | `deleteEntryAction` | `JournalService.delete` |
| AttachmentPicker | `attachFileAction` | `AttachmentService.attach` |
| AttachmentList delete | `deleteAttachmentAction` | `AttachmentService.delete` |

Reads continue to go through `PeriodSnapshotReader` for period-shaped data, per the established read/write asymmetry. Search is a direct read through `JournalService` because it is not period-shaped.

## New route: attachment download

`GET /attachments/{id}` — authenticated, streams the binary through `AttachmentStorePort`, and always sets:

```
Content-Disposition: attachment; filename="{original filename}"
Content-Type: application/octet-stream
X-Content-Type-Options: nosniff
```

Forcing `application/octet-stream` rather than the stored content type is deliberate. AT-1 accepts any file type without inspection, so echoing an attacker-supplied content type back would be the mechanism by which a stored file becomes an executable page. The stored type is used for deciding whether to *attempt* an inline `<img>` preview, never for the response header.

## Accessibility

| Concern | Approach |
|---|---|
| Mood | A labelled radiogroup with a clear option. Never colour alone |
| Tags | Chips with accessible remove buttons naming the tag |
| Attachments | Links naming the file. Images carry alt text from the filename |
| Search | Results in a live region so the count is announced |
| Markdown | Rendered output uses semantic elements, headings included |

Conformance is **not claimed**, per NFR-5.2 — that needs manual assistive-technology testing and expert review.
