# Component Dependencies — Daily Planner Application

**Stage**: INCEPTION — Application Design
**Date**: 2026-08-05T16:41:50Z

Dependency matrix, communication patterns, and data flow.

---

## Dependency Matrix

Rows depend on columns. `W` = write path, `R` = read path, `P` = through a port.

| ↓ depends on → | Task | Goal | Journal | Attach | Reflect | Period | Snapshot | Account | Portability | AttachPort | AiPort | Translator |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **TaskService** | W | | | | | R | | | | | | |
| **GoalService** | R | W | | | | R | | | | | | |
| **JournalService** | | | W | W | | R | | | | | | |
| **AttachmentService** | | | | W | | | | | | P | | |
| **ReflectionService** | | | | | W | R | R | | | | P | R |
| **AccountService** | | | | | | | | W | | | | |
| **DataPortabilityService** | | | | | | | | | W | P | | |
| **PeriodSnapshotReader** | R | R | R | | | R | | | | | | |
| **ReflectionTranslator** | | | | | | | R | | | P | | |
| **GoalComponent** | R | | | | | | | | | | | |
| **PeriodComponent** | | | | | | | | | | | | |

**Reading the matrix**

- `PeriodComponent` has an entirely empty row. It depends on nothing, which is what makes it safe as the shared source of period arithmetic
- `PeriodSnapshotReader` reads three domains and writes none
- `GoalComponent` reads Task, for progress derivation. The only component-to-component read dependency
- `JournalService` writes Attachment, for cascade deletion. The only cross-domain write coupling
- No cell below the diagonal mirrors one above it — there are no cycles

---

## Communication Patterns

| Pattern | Where used | Why |
|---|---|---|
| **Direct in-process call** | Everywhere | Single deployable, one process. No message bus, no queue, no HTTP between internal components. Anything else would be architecture for its own sake |
| **Port indirection** | AttachmentStorePort, AiProviderPort | Mandated by NFR-2.3 for the AWS move |
| **Registry iteration** | DataPortability to domains | Lets export and erasure stay complete without naming domains |
| **Read model** | PeriodSnapshotReader | One aggregation path shared by views and reflection |
| **Result returns** | All service and component methods | Q7:C. Expected failures are values |

**Explicitly not used**: events, pub/sub, background jobs, queues. Reflections are generated on demand (Q3:X), so there is no scheduler. Goal progress is derived on read, so there is nothing to invalidate. Adding any of these would be unjustified.

---

## Layered View

```mermaid
flowchart TD
    subgraph L1["Presentation"]
        Pages["Pages and Components"]
        Actions["Server Actions"]
        Api["External API - export only"]
    end

    subgraph L2["Services"]
        TS["TaskService"]
        GS["GoalService"]
        JS["JournalService"]
        AS["AttachmentService"]
        RS["ReflectionService"]
        AcS["AccountService"]
        DPS["DataPortabilityService"]
    end

    subgraph L3["Domain"]
        TC["TaskComponent"]
        GC["GoalComponent"]
        JC["JournalComponent"]
        AC["AttachmentComponent"]
        RC["ReflectionComponent"]
        AcC["AccountComponent"]
        DPC["DataPortabilityComponent"]
    end

    subgraph L4["Shared"]
        PC["PeriodComponent"]
        PSR["PeriodSnapshotReader"]
        RT["ReflectionTranslator"]
    end

    subgraph L5["Ports"]
        ASP["AttachmentStorePort"]
        AIP["AiProviderPort"]
    end

    subgraph L6["Persistence"]
        Repos["Repository implementations"]
        Prisma["Prisma Client"]
        DB[("SQLite")]
    end

    subgraph L7["External"]
        Bedrock["Amazon Bedrock"]
        Disk[("Local filesystem")]
    end

    Pages --> Actions
    Pages --> PSR
    Actions --> TS
    Actions --> GS
    Actions --> JS
    Actions --> AS
    Actions --> RS
    Actions --> AcS
    Api --> DPS

    TS --> TC
    GS --> GC
    JS --> JC
    JS --> AC
    AS --> AC
    RS --> RC
    RS --> PSR
    RS --> RT
    RS --> AIP
    AcS --> AcC
    DPS --> DPC

    TS --> PC
    GS --> PC
    RS --> PC
    PSR --> PC

    RT --> AIP
    AC --> ASP
    DPC --> ASP

    TC --> Repos
    GC --> Repos
    JC --> Repos
    AC --> Repos
    RC --> Repos
    AcC --> Repos
    DPC --> Repos
    PSR --> Repos

    Repos --> Prisma
    Prisma --> DB
    AIP --> Bedrock
    ASP --> Disk

    style L1 fill:#BBDEFB,stroke:#1565C0,stroke-width:2px,color:#000
    style L2 fill:#C8E6C9,stroke:#2E7D32,stroke-width:2px,color:#000
    style L3 fill:#FFF59D,stroke:#F57F17,stroke-width:2px,color:#000
    style L4 fill:#FFE0B2,stroke:#E65100,stroke-width:2px,color:#000
    style L5 fill:#F8BBD0,stroke:#AD1457,stroke-width:2px,color:#000
    style L6 fill:#D1C4E9,stroke:#4527A0,stroke-width:2px,color:#000
    style L7 fill:#CFD8DC,stroke:#37474F,stroke-width:2px,color:#000

    linkStyle default stroke:#333,stroke-width:1px
```

### Text alternative

```
Presentation  ->  Services  ->  Domain Components  ->  Repositories  ->  Prisma  ->  SQLite
                                                   \
Presentation  ->  PeriodSnapshotReader  ------------>  Repositories        (read path only)

ReflectionService  ->  ReflectionTranslator  ->  AiProviderPort  ->  Amazon Bedrock
AttachmentComponent  ->  AttachmentStorePort  ->  Local filesystem
DataPortabilityComponent  ->  AttachmentStorePort  ->  Local filesystem

PeriodComponent is depended on by TaskService, GoalService, ReflectionService,
and PeriodSnapshotReader. It depends on nothing.
```

---

## Data Flow: Reflection Generation

The most complex flow in the application, and the one where the S14 guarantees live.

```mermaid
flowchart TD
    U["User asks for a reflection"] --> A["Server Action"]
    A --> V["Validate input - Zod"]
    V -->|invalid| E1["Return ValidationFailed"]
    V -->|valid| RS["ReflectionService.generate"]

    RS --> P["PeriodComponent.resolve"]
    P --> EX{"Reflection already saved?"}

    EX -->|"yes, user-edited, not confirmed"| E2["Return EditWouldBeLost - nothing touched"]
    EX -->|"no, or confirmed"| EM{"Period empty?"}

    EM -->|yes| E3["Return EmptyPeriod - no AI call, nothing spent"]
    EM -->|no| SNAP["PeriodSnapshotReader.read"]

    SNAP --> BP["ReflectionTranslator.buildPrompt"]
    BP --> GEN["AiProviderPort.generate"]

    GEN -->|"AiUnavailable"| E4["Return error - existing reflection intact"]
    GEN -->|"AiTimeout"| E5["Return error - existing reflection intact"]
    GEN -->|success| PARSE["ReflectionTranslator.parseResponse"]

    PARSE -->|"will not parse"| E6["Return MalformedAiResponse - nothing saved"]
    PARSE -->|"three sections"| SAVE["ReflectionComponent.save"]

    SAVE --> DONE["Reflection persisted with provenance"]

    style U fill:#CE93D8,stroke:#6A1B9A,stroke-width:2px,color:#000
    style DONE fill:#4CAF50,stroke:#1B5E20,stroke-width:2px,color:#fff
    style SAVE fill:#4CAF50,stroke:#1B5E20,stroke-width:2px,color:#fff
    style E1 fill:#EF9A9A,stroke:#B71C1C,stroke-width:2px,color:#000
    style E2 fill:#EF9A9A,stroke:#B71C1C,stroke-width:2px,color:#000
    style E3 fill:#FFE082,stroke:#F57F17,stroke-width:2px,color:#000
    style E4 fill:#EF9A9A,stroke:#B71C1C,stroke-width:2px,color:#000
    style E5 fill:#EF9A9A,stroke:#B71C1C,stroke-width:2px,color:#000
    style E6 fill:#EF9A9A,stroke:#B71C1C,stroke-width:2px,color:#000

    linkStyle default stroke:#333,stroke-width:1px
```

### Text alternative

```
User request
  -> Server Action -> Zod validation        (fail: ValidationFailed)
  -> ReflectionService.generate
  -> PeriodComponent.resolve
  -> Existing reflection user-edited and not confirmed?   yes -> EditWouldBeLost, nothing touched
  -> Period empty?                                        yes -> EmptyPeriod, no AI call made
  -> PeriodSnapshotReader.read
  -> ReflectionTranslator.buildPrompt
  -> AiProviderPort.generate                              fail -> AiUnavailable or AiTimeout,
                                                                   existing reflection intact
  -> ReflectionTranslator.parseResponse                   fail -> MalformedAiResponse, nothing saved
  -> ReflectionComponent.save                             the ONLY write in the flow
  -> Done

Six exit paths. Exactly one writes. That is the S14 guarantee.
```

---

## Data Flow: Attach a File

Shows the compensating-action pattern where a transaction is impossible.

```
User selects file
  -> Client-side Zod check on size          (25MB, immediate feedback, FR-5.2)
  -> Server Action -> server-side Zod check (authoritative)
  -> AttachmentService.attach
       -> AttachmentStorePort.put           binary written to disk
       -> AttachmentComponent record        metadata written to database
            on failure: AttachmentStorePort.delete   compensating cleanup
  -> Attachment available
```

The same schema validates both ends, per Q8:A. Client-side rejection is a courtesy; the server-side check is the one that counts.

---

## AWS Migration Impact

Which components change when the app moves to AWS. This is the practical test of whether NFR-2.3 has been satisfied.

| Component | Changes at the AWS move? |
|---|---|
| All 9 domain and shared components | **No** |
| All 7 services | **No** |
| All 6 repository interfaces | **No** |
| Repository implementations | **No** — Prisma provider changes from sqlite to postgresql; queries are unchanged |
| `AttachmentStorePort` interface | **No** |
| Local filesystem implementation | **Replaced** by an S3 implementation |
| `AiProviderPort` and Bedrock implementation | **No** — already Bedrock |
| Presentation layer | **No** |
| Configuration | **Yes** — connection string, bucket name, credentials |

One new implementation class, one Prisma provider line, and configuration. Everything above the ports is untouched, which is what NFR-2.3 asked for.

**Not solved by this design**: accepted risk R-1. Unrestricted file upload is contained while local and single-user, but it becomes materially more serious once the app is internet-facing and attached to a public website. The design keeps binaries out of the web root and forces download-only serving, which helps, but the policy of accepting any file type is a decision recorded in the requirements and revisiting it is flagged for before the move.

---

## Cycle Check

Verified acyclic:

- Presentation depends on Services. Services do not depend on Presentation
- Services depend on Components. No component depends on a service
- `GoalComponent` reads Task. `TaskComponent` does not read Goal
- `JournalService` writes Attachment. Nothing in Attachment references Journal
- `PeriodComponent` depends on nothing
- `PeriodSnapshotReader` depends on repositories and Period. Nothing depends on it except ReflectionService, ReflectionTranslator, and Presentation
- `DataPortabilityComponent` depends on the registry, not on domains. Domains register themselves at startup, so the dependency points inward

The one direction worth being deliberate about is the last: domains depend on the registry interface, not the other way round. That is what keeps `DataPortabilityComponent` from importing all seven domains.

---

## Content Validation

Per `common/content-validation.md`:
- Node IDs alphanumeric only
- All labels quoted; no unescaped parentheses, quotes, or colons inside label text
- Bracket, parenthesis, and quote counts balanced in both diagrams
- Every styled identifier is defined
- Text alternatives provided for both diagrams
