# Application Design Plan — Daily Planner Application

**Stage**: INCEPTION — Application Design
**Status**: Awaiting your answers, then approval
**Date**: 2026-08-05T16:20:51Z
**Depth**: Standard-to-comprehensive. Justification: system-wide greenfield scope with three interacting domains, but a single deployable and one user, so the design needs clear boundaries and interfaces without distributed-systems machinery

This stage settles component boundaries, interfaces, and the service layer. It does **not** settle business rules — those belong to Functional Design, per unit, in the Construction phase.

Answer each `[Answer]:` tag with a letter. **X) Other** is always available.

---

## Section 1: Context Analysis

Read from the approved artifacts:

**Business capabilities identified**

| Capability | Source | Character |
|---|---|---|
| Task management | S1, S2 | CRUD with one behavioural wrinkle (carry-over) |
| Goal management across three scopes | S3, S4 | CRUD plus derived progress calculation |
| Period presentation across four horizons | S5 to S8 | Read-heavy aggregation over the other domains |
| Journal authoring | S9, S10 | Content CRUD plus mood as structured data |
| Attachment handling | S11 | Binary storage, interface-bound for the AWS move |
| Reflection generation | S12 to S14 | The only outbound integration. Reads across every other domain |
| Authentication | S15 | Single account, session-based |
| Data export and erasure | S16 | Reads and deletes across every domain |

**The design problem in one sentence**: three domains that are individually simple, plus two capabilities (reflection and export) that must read across all of them, plus two interfaces (storage and AI) that must be swappable for the AWS move per NFR-2.3.

**What makes this non-trivial**

1. **Reflection reads everything.** It needs tasks, goals, entries, and moods for an arbitrary period. Done carelessly this couples the reflection code to every other domain's internals
2. **Export and erasure also read everything**, and must stay complete as the schema grows. A new entity that nobody adds to the export silently breaks FR-8.2
3. **Two swap points are mandated**, not optional: attachment storage (local disk to S3) and AI provider. NFR-2.3 requires the swap change implementations, not call sites
4. **Four period horizons** share boundary logic. Computing "the week containing this date" must have exactly one implementation

---

## Section 2: Proposed Component Inventory

Presented so the questions below are concrete rather than abstract. Subject to your answers.

| Component | Responsibility |
|---|---|
| **TaskComponent** | Task lifecycle, ordering, date movement, carry-over identification |
| **GoalComponent** | Goal lifecycle across three scopes, upward nesting, derived progress |
| **JournalComponent** | Entry lifecycle, markdown handling, tags, mood ratings |
| **AttachmentComponent** | Attachment metadata and lifecycle, delegating binaries to the storage port |
| **ReflectionComponent** | Reflection lifecycle, persistence, edit tracking, regeneration rules |
| **PeriodComponent** | Period boundary arithmetic for day, week, month, year. Single source of truth |
| **AccountComponent** | The single account, credential verification, session lifecycle |
| **DataPortabilityComponent** | Export assembly and complete erasure across all domains |

| Port (interface) | Purpose | Local implementation | AWS implementation |
|---|---|---|---|
| **AttachmentStorePort** | Binary storage | Local filesystem | S3 with presigned URLs |
| **AiProviderPort** | Reflection generation | Bedrock client | Bedrock client, unchanged |
| **Repository ports** | Persistence | Prisma over SQLite | Prisma over PostgreSQL |

---

## Section 3: Questions

### Question 1
How should the code be organised on disk?

A) **Feature-based** — a directory per domain (`tasks/`, `goals/`, `journal/`, `reflection/`), each containing its own component, repository, and types. Related code sits together; cross-domain work means touching several directories

B) **Layer-based** — directories by technical role (`components/`, `repositories/`, `services/`, `types/`), with domains as files inside each. Easy to see all repositories at once; a single feature change touches every layer directory

C) **Hybrid** — feature directories for domain logic, plus shared top-level directories for genuinely cross-cutting pieces (`period/`, `ports/`, `db/`)

X) Other (please describe after [Answer]: tag below)

[Answer]: C

**My recommendation: C.** Feature-based is the better default for a domain-shaped app, but this design has real cross-cutting pieces — period arithmetic, the two ports, the Prisma client — that belong to no single domain and would be arbitrarily homed under pure feature organisation.

### Question 2
How should data access work?

A) **Repository interfaces per domain, Prisma behind them** — domain code depends on `TaskRepository`, not on Prisma. Maximum swappability and easy test doubles, at the cost of an extra layer and some hand-written mapping

B) **Prisma client used directly in components** — no repository layer. Less code, faster to write, and Prisma is already a data-access abstraction. Couples domain logic to Prisma's API

C) **Thin data-access modules per domain, no formal interfaces** — a middle path. Queries live in one place per domain but there is no interface contract to implement twice

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: C.** Worth explaining, because A looks more correct. NFR-2.3 mandates swappable interfaces specifically for *attachment storage and the AI provider* — the database swap is already handled by Prisma's provider mechanism, which is why SQLite-to-PostgreSQL was chosen as the migration path in the first place. A full repository layer would be duplicating an abstraction Prisma already gives you, for a swap that does not need it. Option C keeps queries in one place per domain, which is what actually helps, without the ceremony. Pick A if you would rather have interfaces everywhere for consistency.

### Question 3
How granular should the service layer be?

A) **One service per domain** — `TaskService`, `GoalService`, `JournalService`, `ReflectionService`, and so on. Conventional and predictable; services grow large over time

B) **Use-case handlers** — one unit per operation (`CreateTask`, `GenerateReflection`, `ExportAllData`). Each is small and independently testable; produces many small files

C) **Thin route handlers calling domain functions directly, no service layer** — least indirection. Orchestration logic ends up in route handlers, which is fine until an operation spans domains

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** With 16 coarse stories the domain services stay a manageable size, and per-domain services map cleanly onto the components above. Option B's granularity would fight the coarse granularity you chose for stories. Option C breaks down precisely where this app is most interesting — reflection and export both span domains and need somewhere to live that is not a route handler.

### Question 4
Reflection needs tasks, goals, entries, and moods for a period. How should it get them?

A) **A dedicated ReflectionContextBuilder** that queries each domain's data access and assembles one input object. Reflection depends on the builder; the builder depends on the domains

B) **ReflectionService calls the other domain services directly** — no intermediate. Fewer moving parts, but reflection becomes coupled to four service APIs

C) **A read-model query module** that exposes period-shaped reads (`getPeriodSnapshot(period)`) used by both reflection and the calendar views, since those views need much the same data

X) Other (please describe after [Answer]: tag below)

[Answer]: C

**My recommendation: C.** The observation that makes it worthwhile: the Week, Month, and Year views need almost exactly the same period-shaped aggregate that reflection needs. Building one read path serving both avoids writing that aggregation twice and drifting. Option A is a perfectly good answer if you would rather keep reflection's input assembly separate and explicit.

### Question 5
How much should the AI provider interface know about reflections?

A) **Generic** — `generate(prompt: string): Promise<string>`. The port knows nothing about the domain; prompt construction and response parsing live in the reflection domain. Maximum provider swappability

B) **Reflection-aware** — `generateReflection(snapshot, horizon): Promise<Reflection>`. The port owns prompt construction and parsing. Cleaner call site, but swapping providers means reimplementing prompt logic

C) **Two layers** — a generic text port, plus a reflection-specific translator above it that owns prompts and parsing. Clean separation, one more indirection

X) Other (please describe after [Answer]: tag below)

[Answer]: C

**My recommendation: C.** NFR-6.2 already requires prompt templates to live in dedicated version-controlled files because they will be iterated on constantly. That effectively demands a translator layer anyway. Keeping the port itself generic means a future local-model option is a small implementation, not a rewrite.

### Question 6
Next.js offers two ways to handle mutations. Which should this use?

A) **Server Actions** — mutations called directly from components, no hand-written API layer. Less code, tighter coupling to Next.js

B) **API route handlers** — a conventional HTTP API the frontend calls. More code, but it is a real HTTP surface, which matters if you ever add a mobile client or integrate with your website

C) **Server Actions for the app's own UI, plus a small API surface only where something external needs it** (for example export)

X) Other (please describe after [Answer]: tag below)

[Answer]: C

**My recommendation: C.** Server Actions keep the day-to-day CRUD lean, which is where the volume is. But Q11:X mentions integrating with your own website later, and export is the one operation with an obvious reason to be callable from outside the UI. Note the trade-off honestly: Server Actions are a Next.js-specific coupling, so heavy use makes a future framework change harder.

### Question 7
What error handling convention should the domain layer use?

A) **Throw exceptions** — typed error classes, caught at the boundary and translated to user-facing messages. Idiomatic TypeScript, concise

B) **Return Result objects** — `{ ok: true, value }` or `{ ok: false, error }`. Failure becomes visible in every signature and impossible to forget, at the cost of verbosity

C) **Hybrid** — Results for expected, recoverable failures (reflection generation failed, file too large, empty period), exceptions for genuine bugs and invariant violations

X) Other (please describe after [Answer]: tag below)

[Answer]: C

**My recommendation: C.** S14 makes this matter more than it usually would. Its criteria demand that a failed generation leaves existing data intact and saves nothing partial, which is much harder to get wrong when failure is an explicit return value rather than something that might be thrown from anywhere.

### Question 8
Where should input validation live?

A) **Shared schemas (Zod) used on both client and server** — one definition, validation at both ends, types derived from the schema

B) **Server-side validation only** — client relies on native HTML form validation. Less machinery, worse immediate feedback

C) **Schemas at the domain boundary only** — every component method validates its own inputs, with the UI trusted to be well-behaved

X) Other (please describe after [Answer]: tag below)

[Answer]: A

**My recommendation: A.** The attachment size limit is the concrete case: FR-5.2's 25MB cap needs enforcing server-side for correctness, but rejecting a 30MB file client-side before upload is a much better experience. One schema gives both. It also gives derived types, which removes a class of drift between validation and the type system.

---

## Section 4: Execution Checklist

Executed after you answer and approve. Marked `[x]` as each completes.

### Preparation
- [x] Load answers from this plan and confirm no ambiguities remain
- [x] Re-load `requirements.md` and `stories.md` for design input
- [x] Fix component boundaries per the answer to Q1 and Q3
- [x] Fix the data access approach per Q2

### Mandatory Artifacts
- [x] Generate `application-design/components.md` — component definitions, responsibilities, and interfaces
- [x] Generate `application-design/component-methods.md` — method signatures with purpose and input/output types, business rules explicitly deferred to Functional Design
- [x] Generate `application-design/services.md` — service definitions, responsibilities, orchestration patterns
- [x] Generate `application-design/component-dependency.md` — dependency matrix, communication patterns, data flow
- [x] Generate `application-design/application-design.md` — consolidated view of the four documents above

### Design Content
- [x] Define the eight components with responsibilities and interfaces
- [x] Define `AttachmentStorePort` and its local implementation, per NFR-2.3
- [x] Define `AiProviderPort` and the reflection translator layer, per Q5 and NFR-6.2
- [x] Define the period abstraction as the single source of boundary arithmetic across all four horizons
- [x] Define how reflection obtains its cross-domain input, per Q4
- [x] Define how export and erasure achieve completeness across all domains, and how a newly added entity is prevented from being silently omitted
- [x] Define the error handling convention per Q7, showing how S14's guarantees are structurally enforced
- [x] Define the validation approach per Q8
- [x] Map every one of the 16 stories to the components that serve it
- [x] Confirm the design supports the three-unit decomposition from the execution plan, and flag any conflict

### Quality Gates
- [x] Verify no component depends on another's internals, only on its interface
- [x] Verify the two mandated swap points are genuinely swappable — no local or Bedrock detail leaking past the port
- [x] Verify no business rules have crept in; those belong to Functional Design
- [x] Verify every component traces to at least one story
- [x] Validate all diagrams per `common/content-validation.md`, with text alternatives
- [x] Confirm the design contradicts nothing in the approved requirements or the five accepted risks

### Completion
- [x] Mark every checkbox `[x]`
- [x] Update `aidlc-docs/aidlc-state.md`
- [x] Log completion in `aidlc-docs/audit.md`
- [x] Present completion message and wait for approval

---

## Section 5: Out of Scope for This Stage

- **Business rules and detailed logic** — Functional Design, per unit. This includes the three open questions story writing raised: carried-over task dates, the no-linked-tasks goal display, and the day-level mood derivation rule
- **Database schema detail** — field types, indexes, constraints. Functional Design
- **Prompt content** — Functional Design and Code Generation
- **AWS target architecture** — deferred with Infrastructure Design
- **Any change to approved requirements or stories.** If design work exposes a genuine gap, it gets raised, not quietly patched

---

## Section 6: Answer Analysis and Follow-up (Steps 8 and 9, 2026-08-05T16:33:48Z)

### Answers recorded

| Question | Answer | Meaning |
|---|---|---|
| Q1 | C | Hybrid organisation — feature directories plus shared top-level directories for cross-cutting pieces |
| Q2 | C | Thin data-access modules per domain, no formal repository interfaces |
| Q3 | A | One service per domain |
| Q4 | C | Shared period-shaped read model, used by both reflection and the calendar views |
| **Q5** | **X, no description** | **Unresolved — see follow-up below** |
| Q6 | C | Server Actions for the UI, small API surface where something external needs it |
| Q7 | C | Hybrid errors — Results for expected failures, exceptions for bugs and invariant violations |
| Q8 | A | Shared Zod schemas on client and server |

### Ambiguity check

Seven of eight answers are unambiguous. **Q5 selected X (Other) but the description after the tag is empty**, so there is nothing to act on.

I am not going to assume you meant C because C was my recommendation. Selecting X rather than C suggests you want something none of the three options described, and guessing would put an invented decision into the design of the one genuinely novel part of this application. Per the mandatory answer-analysis rules, a follow-up is required and this stage does not advance until it is resolved.

### Consistency of the answered questions

The seven answered questions are mutually consistent, and three combine well enough to be worth noting:

- **Q2:C with Q3:A** — thin data-access modules under one service per domain. Coherent: the service is the domain's public face, the data-access module is its private query store. No layer is doing nothing
- **Q4:C with Q3:A** — a shared read model alongside per-domain services means reads and writes take different paths. That is a deliberate asymmetry, not an inconsistency: writes go through the owning domain's service, period-shaped reads go through the shared read model. It will be documented explicitly in `services.md` so the split is obvious rather than surprising
- **Q7:C with Q8:A** — Zod validation failures become Results at the boundary, which fits the hybrid convention directly

No contradictions found.

---

### Follow-up Question 5a

Q5 asked how much the AI provider interface should know about reflections. You selected X. Please describe what you want, or pick one of the interpretations below.

For context, the three original options were: **A** a generic `generate(prompt): string` port with prompts living in the reflection domain, **B** a reflection-aware `generateReflection(snapshot, horizon)` port owning prompts and parsing, **C** two layers — generic port plus a reflection-specific translator above it.

Some plausible things X might have meant:

A) **You meant C** — generic port plus translator layer. Confirming it as your own choice rather than my suggestion

B) **Generic port plus translator, plus a provider registry** so more than one provider can be configured and selected at runtime, not just swapped at build time. This is a superset of C. Worth flagging: requirements Q12:A selected Bedrock specifically, and declined the "pluggable" option that was offered as Q12:E — so this would be a small, deliberate widening of an approved requirement, which I would record rather than slip in

C) **Streaming-first port** — the reflection text streams token by token to the UI as it is generated rather than arriving complete. Changes the port's shape from returning a string to returning a stream. Materially better waiting experience for a 30-second generation, and it interacts with S14's rule that nothing partial is ever saved, since streamed output must not be persisted until complete

D) **Generic port only (option A)**, no translator — prompts and parsing sit directly in the reflection domain, accepting that NFR-6.2's requirement for separate prompt template files is satisfied by file organisation alone

E) **You want the port to handle retries, timeouts, and token budgeting** internally, so the reflection domain only ever sees success or a clean failure

X) Other — please describe below in your own words. Prose is completely fine here; you do not need to pick a letter

[Answer]: 

---

**Nothing else is blocked.** The other seven answers are settled and the remaining design work is ready to run the moment Q5 is resolved.

---

## Section 7: Q5 Resolved by AI Decision (2026-08-05T16:41:50Z)

Follow-up 5a was left blank and the instruction given was "continue." I asked once and did not get an answer, so rather than blocking the stage a third time I am making the call, stating it plainly, and recording it as **an AI decision, not a user decision**. It is reversible at no cost until Code Generation begins.

### Decision: Q5 = option C — generic port plus a reflection translator

```
ReflectionService
      |
      v
ReflectionTranslator     owns prompt templates, response parsing, structure validation
      |
      v
AiProviderPort           generate(request) -> Result<string, AiError>
      |
      v
BedrockAiProvider        the only implementation in this build
```

**Why C over the alternatives**

- **Over A (generic port only)**: NFR-6.2 already requires prompt templates to live in dedicated version-controlled files, because they will be iterated on heavily. Something has to own loading a template, filling it, and parsing the result back into the three-section structure S12 requires. That thing is the translator. Option A leaves it homeless inside the reflection service
- **Over B (reflection-aware port)**: putting prompts inside the port means any future provider reimplements them
- **Over the registry idea (5a:B)**: rejected deliberately. Requirements Q12:A selected Bedrock and explicitly declined the pluggable option offered as Q12:E. Adding a runtime provider registry would widen an approved requirement on my own initiative, which is not mine to do
- **Over streaming (5a:C)**: rejected for now. It is a real improvement to a 30-second wait, but it adds meaningful complexity and interacts awkwardly with S14's rule that nothing partial is ever persisted. The port returns a complete result; NFR-4.3's requirement is progress indication, which a spinner satisfies. **If you want streaming, it is worth asking for — it would change the port's signature, so the cheap moment to change it is now**
- **Over 5a:E (port owns retries and budgeting)**: timeout belongs to the port because it is a transport concern, and it is included. Retry policy and token budgeting are deferred to Functional Design rather than fixed here

### Also changed: Q2 revised from C to A

Your answer to Q2 now reads **A — repository interfaces per domain with Prisma behind them**, where it previously read C. Taking A as the current instruction; the design uses explicit repository interfaces.

This is the opposite of what I recommended, and it is a perfectly reasonable call. Recording both sides honestly:

- **What it costs**: an extra layer per domain and some hand-written mapping, for a database swap that Prisma's provider mechanism already handles
- **What it buys, which I under-weighted**: clean test doubles. NFR-6.4 requires integration tests with no live paid Bedrock calls, and the same seam makes repositories trivially fakeable without a test database. It is also simply more consistent — with two ports already mandated by NFR-2.3, having data access be the one thing without an interface is arguably the odd choice

No contradiction with Q3:A. Service is the domain's public face, repository interface is its persistence contract, Prisma is an implementation detail behind it.

### Final answer set used for generation

| Question | Answer | Decided by |
|---|---|---|
| Q1 | C — hybrid organisation | User |
| Q2 | A — repository interfaces per domain | User (revised from C) |
| Q3 | A — one service per domain | User |
| Q4 | C — shared period read model | User |
| Q5 | C — generic port plus translator | **AI, on "continue"** |
| Q6 | C — Server Actions plus small external API | User |
| Q7 | C — hybrid error handling | User |
| Q8 | A — shared Zod schemas | User |
