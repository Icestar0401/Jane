# Unit Dependencies — Daily Planner Application

**Stage**: INCEPTION — Units Generation, Part 2
**Date**: 2026-08-05T17:04:36Z

---

## Unit Dependency Matrix

Rows depend on columns.

| ↓ depends on → | Unit 1 | Unit 2 | Unit 3 |
|---|---|---|---|
| **Unit 1** Foundation and Planning | — | No | No |
| **Unit 2** Journalling | **Yes** | — | No |
| **Unit 3** Reflection and Data Ownership | **Yes** | **Yes** | — |

Strictly triangular. No cycles, and none possible given the ordering.

---

## What Each Dependency Actually Consists Of

### Unit 2 depends on Unit 1

| Needs | For |
|---|---|
| Prisma schema with journal, tag, mood, and attachment tables | All journal persistence. Tables are created in Unit 1 |
| `Result` type and `AppError` union | Service return values, including `FileTooLarge` |
| Shared Zod primitives | Entry and attachment validation on both client and server |
| `ContributorRegistry` interface | Registering journal and attachment contributors as they are built |
| Authentication and session handling | Guarding journal routes |
| The four calendar views | Attaching journal UI to Today, and mood indication to Month |
| `PeriodComponent` | Grouping entries by period |

**Not needed**: `PeriodSnapshotReader` changes. Per Q2:B it already reads journal data.

### Unit 3 depends on Unit 1

| Needs | For |
|---|---|
| `PeriodComponent` | Resolving the four reflection horizons |
| `PeriodSnapshotReader` | The entire reflection input, including `isEmpty` for the empty-period check |
| `Result` and `AppError` | `EmptyPeriod`, `AiUnavailable`, `AiTimeout`, `MalformedAiResponse`, `EditWouldBeLost` |
| Reflection table in the schema | Reflection persistence |
| Task and goal contributors | Export completeness |
| Authentication | Guarding reflection and export routes |
| All four views | Attaching Reflect controls and reflection display |

### Unit 3 depends on Unit 2

| Needs | For |
|---|---|
| Journal entries and mood ratings as real data | Reflection input. Without them, S12's mood-versus-workload pattern requirement has nothing to work with |
| `AttachmentStorePort` and its local implementation | Export must include attachment binaries; erasure must delete them |
| Journal and attachment contributors | Export completeness |

**The substantive one**: Unit 3's dependency on Unit 2 is not merely structural, it is about data. Reflection could compile against an empty journal, but FR-6.4's requirement that patterns address mood against workload cannot be *validated* without real entries carrying real moods. This is the reason the ordering is what it is.

---

## Dependency Graph

```mermaid
flowchart LR
    U1["Unit 1<br/>Foundation and Planning<br/>S1-S8, S15"]
    U2["Unit 2<br/>Journalling<br/>S9-S11"]
    U3["Unit 3<br/>Reflection and Data Ownership<br/>S12-S14, S16"]

    U1 -->|"schema, Result, Zod, registry,<br/>auth, views, Period"| U2
    U1 -->|"PeriodSnapshotReader, Period,<br/>AppError kinds, auth, views"| U3
    U2 -->|"journal and mood DATA,<br/>AttachmentStorePort, contributors"| U3

    style U1 fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style U2 fill:#FFA726,stroke:#E65100,stroke-width:3px,color:#000
    style U3 fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000

    linkStyle default stroke:#333,stroke-width:2px
```

### Text alternative

```
Unit 1  ──[schema, Result type, Zod primitives, contributor registry,
            auth, four views, PeriodComponent]──>  Unit 2

Unit 1  ──[PeriodSnapshotReader, PeriodComponent, AppError kinds,
            auth, four views]──>  Unit 3

Unit 2  ──[journal and mood DATA, AttachmentStorePort, contributors]──>  Unit 3

Build order: Unit 1, then Unit 2, then Unit 3. Strictly sequential.
```

---

## Cross-Unit Coupling Points

Places where a later unit touches something an earlier unit built. Listed because these are where incremental delivery actually costs something.

| Coupling | Units | Nature | Assessment |
|---|---|---|---|
| Month view mood indication | 1 → 2 | Unit 1 renders it; Unit 2 supplies the data | **No edit needed.** Data path exists from Unit 1 per Q2:B |
| S8 journal search | 1 → 2 | Unit 1 owns the story; Unit 2 completes two criteria | **Edit needed.** Unit 1's search UI gains journal results in Unit 2. This is Conflict C |
| Contributor registration | 1, 2 → 3 | Both register; Unit 3 consumes | **No edit needed.** Interface is stable from Unit 1 per Q3:A |
| `AppError` union | 1 → 3 | Unit 3's error kinds defined in Unit 1 | **No edit needed**, because they are defined upfront deliberately |
| Reflect controls on views | 1 → 3 | Unit 3 adds controls to Unit 1's four views | **Edit needed.** Unavoidable — the views exist before reflection does |

**Two edits to Unit 1 files are unavoidable**: S8's search results, and adding Reflect controls to the views. Both are additive rather than restructuring. Every other coupling was designed out by the Q2:B and Q3:A decisions.

---

## Risk of the Sequential Ordering

Stated honestly, since sequential builds have a known failure mode.

| Risk | Assessment |
|---|---|
| An interface defined in Unit 1 proves wrong by Unit 3 | **Real but low.** `PeriodSnapshotReader` and `ContributorRegistry` are the exposed surfaces. Both were designed against the full requirement set, not just Unit 1's needs, which is what makes Q2:B and Q3:A worth their cost |
| Reflection quality problems surface only at Unit 3 | **Real and unavoidable.** Prompt quality cannot be assessed before there is data to prompt with. Accepted as R-5. No decomposition removes it |
| Unit 1 being large makes its review long | **Real.** Nine of sixteen stories plus foundations. Its Code Generation plan is the one to read carefully |
| Schema defined in Unit 1 proves wrong later | **Moderate.** Mitigated by the schema being derived from the complete design rather than Unit 1's needs. Prisma migrations handle change if needed |

---

## Content Validation

Per `common/content-validation.md`: node IDs alphanumeric; all labels and edge labels quoted; brackets, parentheses, and quotes balanced; every styled identifier defined; text alternative provided.
