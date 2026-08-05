# Unit of Work Plan — Daily Planner Application

**Stage**: INCEPTION — Units Generation, Part 1 (Planning)
**Status**: Awaiting your answers, then approval
**Date**: 2026-08-05T16:56:36Z

This stage decides how the system is broken into development units. A unit of work is a logical grouping of stories built and completed together. This application is a **single deployable**, so units are **modules within one application**, not independently deployable services.

Answer each `[Answer]:` tag with a letter. **X) Other** is always available.

---

## Section 1: Starting Point

The execution plan already proposed three units, and Application Design confirmed the design supports that split while finding two conflicts. Nothing is settled — that is what this stage is for.

**Proposed decomposition, carried forward for you to accept or change**

| Unit | Scope | Stories | Components |
|---|---|---|---|
| **Unit 1** Foundation and Planning | Setup, schema, auth, tasks, goals, four views, navigation, search | S1-S8, S15 | Task, Goal, Account, Period, PeriodSnapshotReader |
| **Unit 2** Journalling | Entries, tags, moods, attachments, mood indication in Month view | S9-S11 | Journal, Attachment, AttachmentStorePort |
| **Unit 3** Reflection and Data Ownership | Bedrock, generation at four horizons, lifecycle, failure handling, export, erasure | S12-S14, S16 | Reflection, ReflectionTranslator, AiProviderPort, DataPortability |

**Why this order**: dependency, not priority. Reflection reads both planner and journal data, so it cannot be built or meaningfully tested until both exist.

### The two conflicts Application Design found

Both are real and need a decision, which is why they are questions below rather than assumptions.

**Conflict A — `PeriodSnapshotReader` spans Units 1 and 2.** It belongs in Unit 1 because the Week, Month, and Year views need it. But it reads journal entries and moods, which Unit 2 builds. So either it ships incomplete in Unit 1 and gets extended in Unit 2, or something else gives. This means Unit 1 files get edited during Unit 2 rather than each unit being purely additive.

**Conflict B — `DataPortabilityComponent` can only be finished last.** Export must cover every entity, so the component belongs in Unit 3. But the contributor registry it iterates needs to exist earlier, because Units 1 and 2 must register their contributors as they are built. Either the registry interface is defined in Unit 1 before its consumer exists, or contributors get retrofitted in Unit 3.

---

## Section 2: Questions

### Question 1
How should the system be decomposed?

A) **Three units as proposed** — Foundation and Planning, Journalling, Reflection and Data Ownership. Follows domain boundaries and dependency order

B) **Two units** — combine planning and journalling into one foundation unit, then reflection and data ownership. Fewer handoffs, but a large first unit covering 12 stories

C) **Four units** — split the four calendar views out of Unit 1 into their own unit, leaving Unit 1 as setup, schema, auth, tasks, and goals. Smaller units, one more boundary to coordinate

D) **One single unit** — build everything in one pass. No inter-unit coordination at all, but a 16-story code generation to review in one go

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** Three units keeps each one reviewable while following the dependency order that the design already has. D is genuinely tempting for a personal project — no coordination overhead — but reviewing 16 stories of generated code in a single pass is where mistakes hide. C's extra boundary buys little, because the views and the data they read are tightly related.

### Question 2
How should Conflict A, `PeriodSnapshotReader` spanning two units, be resolved?

A) **Build it partially in Unit 1** covering tasks and goals, then extend it in Unit 2 to add entries and moods. Honest incremental growth; means editing a Unit 1 file during Unit 2

B) **Build it fully in Unit 1**, including the journal read paths, against schema that exists from the start even though the journal UI arrives in Unit 2. Unit 1 does slightly more; Unit 2 adds no reader changes

C) **Move it to Unit 2 entirely.** Unit 1's views query the task and goal services directly, then switch to the reader in Unit 2. Cleanest unit boundaries, but Unit 1's view code gets rewritten in Unit 2

X) Other (please describe after [Answer]: tag below)

[Answer]: B

**My recommendation: B.** The whole database schema is created in Unit 1 anyway — a single Prisma schema covering every entity is far simpler than three migrations that each add tables. Given the journal tables exist from the start, having the reader read them from the start costs almost nothing, and Unit 2 then adds only UI and journal-specific logic. Option A works but guarantees churn; C is the worst of the three because it writes view code twice.

### Question 3
How should Conflict B, the contributor registry needed before its consumer, be resolved?

A) **Define the registry interface in Unit 1**, have each domain register its contributors as it is built, and add the consuming `DataPortabilityComponent` in Unit 3. Nothing is retrofitted

B) **Defer the whole thing to Unit 3** and add contributors to all domains at that point. Units 1 and 2 stay leaner; Unit 3 touches every domain

C) **Skip the registry pattern** and have `DataPortabilityComponent` import each domain directly in Unit 3. Simpler, but loses the protection against a future entity being silently left out of the export

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** It is a small interface and registering a contributor is a few lines per domain. B means a Unit 3 pass that touches all seven domains, which is exactly the kind of sprawling change that misses one. C gives up the mechanism that stops FR-8.2 decaying silently — worth keeping given export is your stated guarantee against losing years of personal writing.

### Question 4
Should each unit leave you with something usable?

A) **Yes, strictly** — each unit ends with the app running and usable for what it covers. Unit 1 gives a working planner, Unit 2 adds a working journal, Unit 3 adds reflections. Occasionally means extra scaffolding to keep things runnable

B) **Best effort** — aim for it, but do not add throwaway scaffolding purely to make an intermediate state demoable

C) **No** — the app only needs to work once all three units are done. Least effort, but you cannot use anything until the end

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** With the proposed split each unit is naturally usable, so this costs almost nothing here. It also means if you lose interest after Unit 1 you still have a working planner, which is a real benefit on a personal project.

### Question 5
Should units map to the directory structure, or are they purely a planning device?

A) **Purely a planning device.** Directory layout follows the hybrid feature-based structure already settled in Application Design Q1:C. Units decide build order only

B) **Units become top-level directories**, with features nested inside them. Build order becomes visible in the tree, but it cuts across the feature organisation already agreed

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** Q1:C already settled the layout and it is organised by domain, which mostly matches the units anyway. Adding a unit layer on top would encode a temporary sequencing concern into a permanent structure, and units become meaningless once everything is built.

### Question 6
Are you happy with reflection arriving last?

A) **Yes** — dependency order is right, and a working planner and journal first is fine

B) **No — get reflection working sooner.** Thin Unit 1 down to tasks plus the Today view only, add a minimal journal in Unit 2, reflection in Unit 3, then a fourth unit for the remaining views, goals, and search. Reflections arrive earlier against less data

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** Reflection quality depends on having real data to reflect on. Reaching it earlier with a thinner app means the first reflections have less to work with, which makes prompt iteration harder to judge — and prompt iteration is already the least predictable part of the build.

---

## Section 3: Categories Assessed and Not Asked About

The stage rules require every question category be evaluated, and skipping one to be justified explicitly rather than silently. Two are not applicable here:

**Team Alignment** — not asked. There is one person on this project, who is also the sole user and sole reviewer (`personas.md`, requirements Q9:B). Ownership boundaries, team structure, and collaboration models have no content to decide. Asking would be filler.

**Technical Considerations, in the scalability and deployment sense** — not asked. This is one Next.js deployable running locally for one user. No unit has different scaling or deployment needs from any other because they all ship in the same process. The deployment-model question that would normally live here is settled: requirements Q11:X and section 4.1. The genuinely open technical questions about unit boundaries are Conflicts A and B, which are Questions 2 and 3.

**Business Domain** — folded into Question 1 rather than asked separately, because the bounded contexts here are the three domains and the grouping question is precisely a question about whether to respect them.

---

## Section 4: Execution Checklist (Part 2)

Runs after you answer and approve.

### Preparation
- [x] Load answers and confirm no ambiguities remain
- [x] Confirm unit count and boundaries per Q1
- [x] Record the Conflict A resolution per Q2 and the Conflict B resolution per Q3

### Mandatory Artifacts
- [x] Generate `application-design/unit-of-work.md` — unit definitions, responsibilities, and the greenfield code organisation strategy
- [x] Generate `application-design/unit-of-work-dependency.md` — dependency matrix between units
- [x] Generate `application-design/unit-of-work-story-map.md` — every story mapped to its unit

### Content
- [x] Define each unit: scope, components, stories, entry and exit criteria
- [x] Document code organisation strategy per Q5, cross-referenced to Application Design Q1:C
- [x] Document how each conflict is resolved, and what it costs
- [x] Record what is usable at the end of each unit, per Q4
- [x] Define build sequence and what each unit assumes already exists
- [x] Identify shared foundations built in Unit 1 and relied on later: Prisma schema, Result type, Zod primitives, PeriodComponent, contributor registry

### Quality Gates
- [x] Verify all 16 stories are assigned to exactly one unit, none dropped, none duplicated
- [x] Verify all 9 components are assigned
- [x] Verify unit dependencies form no cycle
- [x] Verify each unit's exit criteria are checkable rather than aspirational
- [x] Confirm the decomposition contradicts nothing in the approved requirements, stories, or design
- [x] Validate any diagrams per `common/content-validation.md` with text alternatives

### Completion
- [x] Mark every checkbox `[x]`
- [x] Update `aidlc-docs/aidlc-state.md`
- [x] Log completion in `aidlc-docs/audit.md`
- [x] Present completion message and wait for approval

---

## Section 5: Out of Scope

- Per-unit business rules and data model detail — Functional Design, per unit
- Implementation task breakdown — Code Generation Part 1, per unit
- Effort estimates and timelines
- Any change to approved requirements, stories, or the application design

---

## Section 6: Answer Analysis (Step 7, completed 2026-08-05T17:04:36Z)

### Answers recorded

| Question | Answer | Decision |
|---|---|---|
| Q1 | A | Three units — Foundation and Planning, Journalling, Reflection and Data Ownership |
| Q2 | B | Conflict A resolved: build `PeriodSnapshotReader` fully in Unit 1, including journal read paths |
| Q3 | A | Conflict B resolved: define the contributor registry interface in Unit 1, consumer in Unit 3 |
| Q4 | A | Each unit ends with the application running and usable for what it covers |
| Q5 | A | Units are purely a planning device; directory layout follows Application Design Q1:C |
| Q6 | A | Reflection arrives last; dependency order accepted |

### Ambiguity check

All six answers are unambiguous single-letter selections. No vague language, no undefined terms, no answers combining options without a decision rule, no contradictions between answers. **Step 8 follow-up is not triggered.**

### Consistency check

The six answers reinforce each other rather than pulling apart:

- **Q1:A with Q6:A** — three units in dependency order, and reflection last is accepted as the consequence. Coherent
- **Q2:B with Q1:A** — building the reader fully in Unit 1 depends on the whole schema existing in Unit 1, which the three-unit split already implies
- **Q3:A with Q4:A** — a registry interface with no consumer until Unit 3 does not affect whether Units 1 and 2 are usable, since nothing calls it yet
- **Q5:A with Application Design Q1:C** — no conflict. The hybrid feature layout stands; units add no directory structure

### Consequences worth stating plainly

**1. Unit 1 is now substantially the largest unit.**

Q2:B and Q3:A both push work into it. Unit 1 carries project setup, the complete Prisma schema for every entity, authentication, tasks, goals, all four calendar views, navigation, search, `PeriodComponent`, a fully-featured `PeriodSnapshotReader`, the contributor registry interface, and the shared `Result` type and Zod primitives. That is nine of sixteen stories plus most of the foundations.

This is the right trade, and it was chosen knowingly — both answers avoid rework later at the cost of a heavier first unit. But it means Unit 1's Code Generation stage will be the longest single stretch of the build, and its plan approval step is the one worth reading carefully.

**2. Unit 1 will contain code paths that nothing exercises yet.**

Per Q2:B, `PeriodSnapshotReader` reads journal entries and moods in Unit 1, but no UI creates entries until Unit 2. Those read paths will be live and untested by normal use.

Mitigation, to be recorded in the unit artifacts: Unit 1's tests must cover the reader's journal paths against seeded data rather than waiting for Unit 2. Untested code that appears to work because nothing calls it is a trap, and this is a known instance of it rather than an accident.

**3. The whole schema is created in Unit 1, including tables for features that do not exist yet.**

A direct consequence of Q2:B, and simpler than three incremental migrations. Worth being explicit that reflection and attachment tables will exist, empty and unused, from the end of Unit 1.

### Checklist status

No items become N/A from these answers. All Part 2 checklist items apply.
