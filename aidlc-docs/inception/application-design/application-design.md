# Application Design — Daily Planner Application

**Stage**: INCEPTION — Application Design
**Status**: Awaiting approval
**Date**: 2026-08-05T16:41:50Z
**Depth**: Standard-to-comprehensive

Consolidated view of the design. Detail lives in the companion documents:

| Document | Contents |
|---|---|
| [`components.md`](components.md) | Component definitions, responsibilities, interfaces, organisation |
| [`component-methods.md`](component-methods.md) | Method signatures, types, input/output contracts |
| [`services.md`](services.md) | Service definitions, orchestration, transaction boundaries |
| [`component-dependency.md`](component-dependency.md) | Dependency matrix, communication patterns, data flows, AWS migration impact |

**Business rules are not in scope for this stage.** They belong to Functional Design, per unit, in Construction. Items needing a rule are marked `[FD]` throughout and collected at the end of `component-methods.md`.

---

## 1. The Design Problem

Three domains — planning, journalling, reflection — that are individually ordinary, plus two capabilities that must read across all of them, plus two interfaces that must be swappable.

Four things drove every decision that follows:

1. **Reflection reads everything.** It needs tasks, goals, entries, and moods for an arbitrary period. Done carelessly, it couples to four domains' internals
2. **Export and erasure also read everything**, and must stay complete as the schema grows, or FR-8.2 silently breaks
3. **Two swap points are mandated** by NFR-2.3, not optional: attachment storage and AI provider
4. **Four period horizons share boundary arithmetic.** Two implementations of "the week containing this date" that disagree would make a reflection cover a different range than the view that triggered it

---

## 2. Design Decisions

| # | Decision | Source |
|---|---|---|
| 1 | Hybrid layout — feature directories plus shared top-level directories for cross-cutting pieces | Q1:C, user |
| 2 | Explicit repository interfaces per domain, Prisma behind them | Q2:A, user (revised from C) |
| 3 | One service per domain | Q3:A, user |
| 4 | Shared `PeriodSnapshotReader` serving both reflection and the calendar views | Q4:C, user |
| 5 | Generic `AiProviderPort` plus a `ReflectionTranslator` above it | **Q5:C, AI decision on "continue"** |
| 6 | Server Actions for the UI, small external API for export | Q6:C, user |
| 7 | Hybrid errors — `Result` for expected failures, exceptions for bugs | Q7:C, user |
| 8 | Shared Zod schemas validating on both client and server | Q8:A, user |

**Decision 5 was made by me, not by you.** Follow-up 5a was left blank and the instruction was "continue", so rather than blocking a third time I chose the generic-port-plus-translator shape and recorded the reasoning in the design plan Section 7. It is reversible at no cost until Code Generation. The two alternatives I deliberately rejected: a runtime provider registry, because requirements Q12:A picked Bedrock and explicitly declined the pluggable option, so widening that is not mine to do; and streaming output, because it adds complexity and interacts awkwardly with S14's no-partial-save rule. **If you want streaming, now is the cheap moment to say so — it changes the port's signature.**

**Decision 2 reversed my recommendation**, which is fine. I had argued a repository layer duplicates what Prisma's provider mechanism already gives you. The counter-argument I under-weighted: the interfaces give clean test doubles without a test database, which serves NFR-6.4, and with two ports already mandated, data access being the one thing without an interface is arguably the odd choice.

---

## 3. Architecture

Nine components, six repository interfaces, two ports, seven services, one translator.

```
Presentation      Pages, Server Actions, small external API
      |
Services          Task, Goal, Journal, Attachment, Reflection, Account, DataPortability
      |
Domain            TaskComponent, GoalComponent, JournalComponent, AttachmentComponent,
                  ReflectionComponent, AccountComponent, DataPortabilityComponent
      |
Shared            PeriodComponent, PeriodSnapshotReader, ReflectionTranslator
      |
Ports             AttachmentStorePort, AiProviderPort
      |
Persistence       Repository implementations -> Prisma -> SQLite
      |
External          Amazon Bedrock, local filesystem
```

| Layer | Responsibility |
|---|---|
| Presentation | Authenticate, validate with Zod, call one service method, translate `Result` to response |
| Service | Orchestrate, sequence multi-step operations, own transaction boundaries |
| Component | Own one entity and its invariants |
| Repository | Persist. Interface per domain, Prisma implementation behind it |
| Port | Abstract the two things that change at the AWS move |

---

## 4. The Read/Write Asymmetry

The one structural feature that will surprise a reader if it is not called out, so it is called out here and in `services.md`.

**Writes** go through the owning domain's service. **Period-shaped reads** bypass services entirely and go through `PeriodSnapshotReader` straight to repositories.

The rule: *need one entity, ask its service. Need everything that happened in a period, ask the snapshot reader.*

Why: a Week view calling four services and stitching the results would duplicate exactly the aggregation reflection needs, and the two would drift. A view disagreeing with a reflection about what happened in a week is a genuinely confusing bug. `PeriodSnapshotReader` has no write method on its interface, so the read path cannot mutate anything.

---

## 5. How Requirements Become Structure

The parts of this design that exist to make a requirement unbreakable rather than merely documented.

| Requirement | Structural mechanism |
|---|---|
| FR-2.5 goal progress is derived, never entered | `GoalComponent` has no `setProgress` method. The capability does not exist |
| S4 no-linked-tasks is not 0% | `GoalProgress` is a union with a distinct `noLinkedTasks` variant. Zero and "not applicable" cannot be conflated |
| S12 reflections have three sections | `ReflectionBody` requires all three fields. A one-blob response cannot be constructed, so it cannot be saved |
| S13 user edits never silently lost | `applyUserEdit` is separate from `save` and sets `isUserEdited`. Generation gates on that flag and needs explicit confirmation |
| S14 failure leaves data intact | Persistence is the last step of a 12-step sequence. All six failure paths exit before it. Nothing else in the flow writes |
| S14 empty period invents nothing | `isEmpty` is checked before the AI call, so no generation happens and nothing is spent |
| S15 login errors reveal nothing | `verifyCredentials` returns one undifferentiated failure |
| FR-7.2 single account | No `register` method exists |
| FR-8.2 export stays complete | Contributor registry. `DataPortabilityComponent` names no domain. A test asserts every persisted model has contributors |
| FR-8.3 genuine deletion | `eraseAll` requires an explicit confirmation object, not a boolean |
| NFR-2.3 swappable storage and AI | Both behind ports. `StorageRef` is opaque so callers cannot treat it as a path |
| NFR-6.2 prompts in version-controlled files | `ReflectionTranslator` owns template loading, separate from both service and port |
| FR-5.2 25MB limit | Shared Zod schema. Client-side for feedback, server-side for correctness |
| FR-4.7 markdown sanitised | Stored as written, sanitised at render. Safety boundary sits at the point of danger |

---

## 6. Reflection Generation

Twelve steps, six exit paths, exactly one write.

```
1.  Resolve the period                     PeriodComponent
2.  Existing reflection?                    ReflectionComponent
3.  Edited and unconfirmed?  -> EXIT        EditWouldBeLost, nothing touched
4.  Period empty?                           PeriodSnapshotReader.isEmpty
5.  Empty?  -> EXIT                         EmptyPeriod, no AI call, nothing spent
6.  Read snapshot                           PeriodSnapshotReader.read
7.  Build prompt                            ReflectionTranslator
8.  Generate                                AiProviderPort
9.  Unavailable or timeout?  -> EXIT        existing reflection intact
10. Parse three sections                    ReflectionTranslator
11. Unparseable?  -> EXIT                   MalformedAiResponse, nothing saved
12. Persist                                 ReflectionComponent.save   <-- only write
```

Steps 3 and 5 both halt before step 8 deliberately. Every early exit either protects the user's own writing or avoids a pointless charge to their AWS account.

---

## 7. AWS Migration Readiness

The practical test of NFR-2.3.

| Changes at the AWS move | Does not change |
|---|---|
| One new `AttachmentStorePort` implementation for S3 | All 9 components |
| One Prisma provider line, sqlite to postgresql | All 7 services |
| Configuration: connection string, bucket, credentials | All 6 repository interfaces and their queries |
| | Both port interfaces |
| | The Bedrock provider, already correct |
| | Presentation layer |

**Not solved here**: accepted risk R-1. Unrestricted file upload is contained while local and single-user. The design keeps binaries out of the web root and forces download-only serving, which helps, but accepting any file type is a policy decision recorded in the requirements, flagged for revisit before the app is internet-facing.

---

## 8. Unit Decomposition Compatibility

The execution plan proposed three units. This design supports that split cleanly.

| Unit | Components |
|---|---|
| **Unit 1** Foundation and Planning | TaskComponent, GoalComponent, AccountComponent, PeriodComponent, PeriodSnapshotReader, their services and repositories |
| **Unit 2** Journalling | JournalComponent, AttachmentComponent, AttachmentStorePort with local implementation, their services and repositories |
| **Unit 3** Reflection and Data Ownership | ReflectionComponent, ReflectionTranslator, AiProviderPort, DataPortabilityComponent, contributor registry, their services |

**Two conflicts found, both manageable, flagged for Units Generation rather than papered over:**

1. **`PeriodSnapshotReader` reads Journal, which Unit 2 builds.** It lands in Unit 1 because the calendar views need it. Resolution: build it in Unit 1 against tasks and goals only, and extend it in Unit 2 to include entries and moods. That is an honest incremental extension, but it does mean a Unit 1 file is edited again in Unit 2 rather than each unit being purely additive.

2. **`DataPortabilityComponent` must cover every entity, so it can only be completed last.** Placing it in Unit 3 is correct. The consequence: domains in Units 1 and 2 must register export and erasure contributors as they are built, before the component that consumes them exists. The registry interface therefore needs defining in Unit 1 even though its consumer arrives in Unit 3.

Neither is a design flaw. Both are the normal cost of incremental delivery, and naming them now is cheaper than discovering them mid-unit.

---

## 9. Quality Gates

| Gate | Result |
|---|---|
| No component depends on another's internals | **Pass.** Only two component-to-component dependencies, both through public interfaces: GoalComponent reads Task for progress, JournalService writes Attachment for cascade |
| Swap points genuinely swappable | **Pass.** No path, bucket, Bedrock type, or AWS SDK type crosses either port. `StorageRef` is opaque |
| No business rules crept in | **Pass.** 11 items marked `[FD]` and collected in `component-methods.md` |
| Every component traces to a story | **Pass.** Coverage table in `components.md`. All 16 stories covered, all 9 components used |
| Dependency graph acyclic | **Pass.** Verified in `component-dependency.md` |
| Diagrams validated | **Pass.** Both Mermaid blocks structurally checked: balanced delimiters, quoted labels, all styled identifiers defined. Text alternatives provided |
| Contradicts nothing approved | **Pass.** No requirement contradicted. All five accepted risks preserved, R-1 explicitly re-flagged |

---

## 10. Deferred to Functional Design

Eleven items, listed in full at the end of `component-methods.md`. The three inherited from story writing:

1. Whether completing a carried-over task preserves its original date (S2)
2. Goal progress formula, and the display when no tasks are linked (S4)
3. The rule deriving one day-level mood from several entries (S10)

The design supports any reasonable answer to each. Also deferred: mood scale values, week start day, prompt content, retry policy, token budgeting, password hash algorithm, session duration, export format, goal nesting legality, and search matching strategy.
