# Execution Plan — Daily Planner Application

**Stage**: INCEPTION — Workflow Planning
**Status**: Awaiting approval
**Date**: 2026-08-05T16:05:45Z
**Project Type**: Greenfield

---

## Detailed Analysis Summary

### Transformation Scope

**Not applicable — greenfield.** No existing system, no transformation, no related components to update, no cross-package impact. Sections of the Workflow Planning rules covering brownfield transformation scope, component relationship mapping, and multi-module coordination are N/A and were not executed.

### Change Impact Assessment

| Impact area | Applies | Detail |
|---|---|---|
| **User-facing changes** | Yes | The entire deliverable is user-facing. All 16 stories describe behaviour the single user perceives directly |
| **Structural changes** | Yes | Full application architecture created from nothing: routing, data access, AI integration, authentication |
| **Data model changes** | Yes | New schema covering tasks, goals with three scopes and upward nesting, journal entries, tags, mood ratings, attachments, reflections across four horizons, and one user account |
| **API changes** | Yes | All internal routes are new. No external contract, no consumers other than this application's own frontend |
| **NFR impact** | Yes, modest | Performance targets are responsiveness rather than scale (single user). Security posture is deliberately light per CQ1:C. No scalability requirement at all |

### Risk Assessment

| Dimension | Level | Reasoning |
|---|---|---|
| **Risk Level** | **Low** | Greenfield with nothing to break, one user, no production system, no business impact, no data to migrate. Q15:B confirms personal use |
| **Rollback Complexity** | **Easy** | Version control is the whole rollback story. No deployed state, no consumers, no data migration to reverse |
| **Testing Complexity** | **Moderate** | Ordinary CRUD is straightforward. Two areas are not: Bedrock integration must be tested with the client mocked so no test makes a paid call (NFR-6.4), and reflection *quality* is untestable in principle per R-5, so tests assert structure, inputs, persistence, and failure behaviour only |

**The one genuine unknown**: reflection output quality. Prompt design will need iteration against real data, and no test can tell you when it is good enough. Only you can. This is inherent to the feature, recorded as R-5, and not something the plan can remove.

---

## Workflow Visualization

```mermaid
flowchart TD
    Start(["User Request"])

    subgraph INCEPTION["INCEPTION PHASE"]
        WD["Workspace Detection<br/><b>COMPLETED</b>"]
        RE["Reverse Engineering<br/><b>SKIPPED</b>"]
        RA["Requirements Analysis<br/><b>COMPLETED</b>"]
        US["User Stories<br/><b>COMPLETED</b>"]
        WP["Workflow Planning<br/><b>IN PROGRESS</b>"]
        AD["Application Design<br/><b>EXECUTE</b>"]
        UG["Units Generation<br/><b>EXECUTE</b>"]
    end

    subgraph CONSTRUCTION["CONSTRUCTION PHASE"]
        FD["Functional Design<br/>per unit<br/><b>EXECUTE</b>"]
        NFRA["NFR Requirements<br/><b>SKIP</b>"]
        NFRD["NFR Design<br/><b>SKIP</b>"]
        ID["Infrastructure Design<br/><b>SKIP</b>"]
        CG["Code Generation<br/>per unit<br/><b>EXECUTE</b>"]
        BT["Build and Test<br/><b>EXECUTE</b>"]
    end

    subgraph OPERATIONS["OPERATIONS PHASE"]
        OPS["Operations<br/><b>PLACEHOLDER</b>"]
    end

    Start --> WD
    WD --> RE
    RE --> RA
    RA --> US
    US --> WP
    WP --> AD
    AD --> UG
    UG --> FD
    FD --> CG
    CG -->|Next Unit| FD
    CG --> BT
    BT -.-> OPS
    BT --> End(["Complete"])

    style WD fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RA fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style US fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style CG fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style BT fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style AD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style UG fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style FD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style RE fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style NFRA fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style NFRD fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style ID fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style OPS fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style INCEPTION fill:#BBDEFB,stroke:#1565C0,stroke-width:3px,color:#000
    style CONSTRUCTION fill:#C8E6C9,stroke:#2E7D32,stroke-width:3px,color:#000
    style OPERATIONS fill:#FFF59D,stroke:#F57F17,stroke-width:3px,color:#000
    style Start fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style End fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000

    linkStyle default stroke:#333,stroke-width:2px
```

### Text alternative

```
INCEPTION PHASE
  Workspace Detection ........ COMPLETED
  Reverse Engineering ........ SKIPPED   (greenfield, no code to analyse)
  Requirements Analysis ...... COMPLETED (48 functional requirements, approved)
  User Stories ............... COMPLETED (16 stories, 5 epics, 1 persona, approved)
  Workflow Planning .......... IN PROGRESS
  Application Design ......... EXECUTE
  Units Generation ........... EXECUTE

CONSTRUCTION PHASE (per-unit loop for each unit)
  Functional Design .......... EXECUTE   (per unit)
  NFR Requirements ........... SKIP
  NFR Design ................. SKIP
  Infrastructure Design ...... SKIP
  Code Generation ............ EXECUTE   (per unit, loops back for next unit)
  Build and Test ............. EXECUTE   (once, after all units)

OPERATIONS PHASE
  Operations ................. PLACEHOLDER
```

---

## Phases to Execute

### 🔵 INCEPTION PHASE

- [x] **Workspace Detection** (COMPLETED) — greenfield confirmed
- [x] **Reverse Engineering** (SKIPPED) — no existing code
- [x] **Requirements Analysis** (COMPLETED) — approved 2026-08-05T15:42:57Z
- [x] **User Stories** (COMPLETED) — approved 2026-08-05T16:02:36Z
- [x] **Workflow Planning** (IN PROGRESS) — this document

- [x] **Application Design** — **EXECUTE**
  - **Rationale**: Every criterion for execution is met and none of the skip criteria apply. This is greenfield, so all components and services are new by definition, there are no existing component boundaries to stay within, and the service layer does not exist yet. Specifically needed: the boundary between planning, journalling, and reflection; the storage and AI provider interfaces that NFR-2.3 requires for the AWS move; and where reflection input assembly lives, since it reads across all three domains

- [x] **Units Generation** — **EXECUTE**
  - **Rationale**: The stage criteria are met — new data models, new endpoints, complex business logic in reflection generation, and state management for reflection lifecycle. The stronger argument is sequencing: the three domains have a natural dependency order, and reflection cannot be built or meaningfully tested until tasks, goals, and journal entries exist to reflect on. Generating 16 stories' worth of code in one pass would also be unwieldy to review. A proposed decomposition is below, but Units Generation owns the final call
  - **Counterpoint, recorded honestly**: this is one deployable application, not a distributed system, so a case exists for treating it as a single unit. That case loses on reviewability and on the dependency ordering, not on architecture

### 🟢 CONSTRUCTION PHASE

Per-unit stages run once for each unit. Each unit is completed fully, design through code, before the next begins.

- [x] **Functional Design** (per unit) — **EXECUTE**
  - **Rationale**: New data models and genuinely non-obvious business logic. Concretely: goal progress derivation across three scopes with the no-linked-tasks case, period boundary rules for four reflection horizons, reflection input assembly across three domains, and the three behavioural questions that story writing raised and deliberately left for this stage — carried-over task date handling, the no-linked-tasks display, and the rule for deriving one day-level mood from several entries

- [x] **NFR Requirements** (per unit) — **SKIP**
  - **Rationale**: Both skip conditions hold. The tech stack is already determined and approved in requirements section 4.1 — TypeScript, Next.js, Prisma, SQLite to PostgreSQL, Bedrock. The NFRs themselves are already documented at sufficient depth in requirements sections 4.1 through 4.6: performance targets in NFR-4.1 to NFR-4.5, security posture settled by CQ1:C, portability constraints in NFR-2.1 to NFR-2.5. Re-deriving them per unit would restate approved decisions
  - **What this costs you**: no formal per-unit NFR pass. If you would rather have Bedrock model selection and token budgeting treated formally rather than decided during Functional Design, say so and I will include this stage

- [x] **NFR Design** (per unit) — **SKIP**
  - **Rationale**: The stage's own execution condition is that NFR Requirements ran. It did not, so this skips by rule rather than by judgement. NFR patterns are already embedded in the requirements as constraints on the design

- [x] **Infrastructure Design** (per unit) — **SKIP**
  - **Rationale**: This build has no infrastructure to design. It runs locally: one process, a SQLite file, a local directory for attachments. There are no cloud resources to provision or map. Amazon Bedrock is consumed as a client API call, not infrastructure this build stands up
  - **Deferred, not dismissed**: infrastructure design becomes genuinely required at the AWS move — compute, PostgreSQL, private S3, the website integration, and the private-access model in Q11:X. That is a separate future workflow, not this one. Bedrock credential and model-access setup will be documented in Build and Test instead of being skipped entirely
  - **Note**: accepted risk R-1, unrestricted file upload, is contained while local but becomes materially more serious once internet-facing. It is flagged in the requirements for revisit before that move

- [x] **Code Generation** (per unit) — **EXECUTE** (always)
  - **Rationale**: Mandatory stage. Runs in two parts per unit — a plan you approve, then generation against it

- [x] **Build and Test** — **EXECUTE** (always)
  - **Rationale**: Mandatory stage, runs once after all units. Produces build instructions, unit and integration test instructions, and local setup documentation including AWS credential configuration for Bedrock

### 🟡 OPERATIONS PHASE

- [x] **Operations** — **PLACEHOLDER**
  - **Rationale**: Placeholder in the workflow itself, not a decision made here. Deployment and monitoring are out of scope for a local build

---

## Proposed Unit Decomposition

Offered as input to Units Generation, which owns the final decision. Ordering is driven by dependency: each unit only needs what the units before it already built.

| Unit | Scope | Stories | Why here |
|---|---|---|---|
| **Unit 1 — Foundation and Planning** | Project setup, schema, authentication, tasks, goals, all four views, navigation and search | S1 to S8, S15 | Nothing else can be built or seen without the data model, auth, and views. Delivers a working planner on its own |
| **Unit 2 — Journalling** | Markdown entries, tags, mood ratings, attachments, mood indication in the Month view | S9 to S11 | Depends on Unit 1's views and schema. Adds the second data source reflections need |
| **Unit 3 — Reflection and Data Ownership** | Bedrock integration, generation at four horizons, reflection lifecycle, failure handling, export and permanent deletion | S12 to S14, S16 | Reflection needs both planner and journal data to exist, so it must come last. Export and deletion land here for the same reason — they must cover every entity, which is only possible once all entities exist |

**Deliberate consequence**: after Unit 1 you have a usable planner with no journal and no AI. After Unit 2 you have a planner and journal with no AI. Reflection, the feature that motivated the project, arrives last. That ordering is dictated by dependency, not by priority. If you would rather see reflection working sooner, the alternative is a thinner Unit 1 covering only tasks and the Today view, with the remaining views deferred — say so and Units Generation can be steered that way.

---

## Estimated Effort

Stated in stages and approval gates rather than elapsed time. I have no basis for a wall-clock estimate — it depends entirely on your review pace and how much iteration the reflection prompts need, and inventing a duration would be false precision.

| Measure | Count |
|---|---|
| Inception stages remaining | 2 (Application Design, Units Generation) |
| Construction stages per unit | 2 executing (Functional Design, Code Generation), 3 skipped |
| Units proposed | 3 |
| Construction stage executions | 6 (2 per unit × 3 units) |
| Final stage | 1 (Build and Test) |
| **Approval gates remaining** | **~12** — 2 inception, 3 Code Generation plan approvals, 6 per-unit stage completions, 1 build and test |

The single largest unknown is not stage count but prompt iteration in Unit 3. Reflection quality has no test that can pass, so that work ends when you judge the output useful.

---

## Success Criteria

**Primary goal**: A working, private daily planner running locally, where reflections generated from real planner and journal data tell the user something about the relationship between what they did and how they felt that they had not already noticed.

**Key deliverables**
- Running Next.js application, authenticated, on the user's machine
- Task and goal management across day, week, month, and year
- Markdown journal with tags, mood ratings, and attachments
- On-demand reflections at four horizons via Bedrock, saved, editable, regenerable
- Full data export and permanent deletion
- Tests covering domain logic and reflection integration with Bedrock mocked
- README covering local setup, AWS credential configuration, and running tests

**Quality gates**
- Every acceptance criterion in the 16 stories demonstrably satisfied
- All 48 functional requirements implemented
- No test makes a live paid Bedrock call (NFR-6.4)
- The five story-level edge cases behave as specified: regeneration over an edited reflection warns first, a goal with no linked tasks does not show 0%, carried-over tasks keep their original date, an empty period refuses generation rather than inventing content, and a failed generation leaves any existing reflection intact
- Storage and AI provider access sit behind interfaces, so the AWS move is an implementation swap (NFR-2.3)
- No secrets committed; `.env.example` present and `.env` git-ignored

**Explicitly not a success criterion**: reflection output quality. It cannot be asserted by any test (R-5). It is judged by the user.

---

## Content Validation

Performed per `common/content-validation.md` before writing this file:
- Mermaid node IDs are alphanumeric only, no special characters
- All node labels are quoted, making the `<br/>` and `<b>` markup safe
- No parentheses or quotation marks inside node labels
- Subgraph identifiers are alphanumeric with quoted display titles
- Styling applied per the Workflow Planning style guidelines: green for completed and always-execute, orange dashed for conditional execute, grey dashed for skip, purple for start and end
- A text alternative to the diagram is included above, per the fallback requirement
