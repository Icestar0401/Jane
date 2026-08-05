# Services — Daily Planner Application

**Stage**: INCEPTION — Application Design
**Date**: 2026-08-05T16:41:50Z

Service definitions, responsibilities, and orchestration patterns. One service per domain, per Q3:A.

---

## What a Service Is Here

A service is the domain's public face. It is the only thing the route and Server Action layer is allowed to call.

| Layer | Role |
|---|---|
| Route / Server Action | Authenticate, validate input against a Zod schema, call one service method, translate the `Result` into a response |
| **Service** | Orchestrate: coordinate components, sequence multi-step operations, own transaction boundaries |
| Component | Own one entity and its invariants |
| Repository | Persist. Interface in the feature directory, Prisma implementation behind it |

Services do not contain business rules. They sequence operations and decide what happens when one step fails. Rules live in components, and the rules themselves are Functional Design's work.

---

## The Read/Write Asymmetry

This design has two paths to data, deliberately. It is the direct consequence of Q4:C combined with Q3:A, and it is documented here rather than left to be discovered.

```
WRITES                              READS (period-shaped)

Server Action                       Page / Reflection
     |                                    |
     v                                    v
DomainService                       PeriodSnapshotReader
     |                                    |
     v                                    +--> TaskRepository
DomainComponent                           +--> GoalRepository
     |                                    +--> JournalRepository
     v
DomainRepository
```

**Writes** always go through the owning domain's service, so invariants are enforced in one place.

**Period-shaped reads** bypass services and go through `PeriodSnapshotReader` straight to repositories. This is intentional: a Week view calling four services and stitching their results would duplicate exactly the aggregation reflection needs, and the two would drift.

**Single-entity reads** go through the owning service, like writes.

The rule, stated so it is testable: *if you need one entity, ask its service. If you need everything that happened in a period, ask the snapshot reader.*

Why this is safe: `PeriodSnapshotReader` has no write method on its interface, so read-side access cannot mutate anything.

---

## Domain Services

### TaskService

**Responsibilities**: task operations, and the carry-over query for the Today view.

| Operation | Orchestration |
|---|---|
| Create, update, delete | Single component call, wrapped in a `Result` |
| Toggle completion | Component call. If the task is linked to a goal, no extra work is needed — goal progress is derived on read, never cached, so nothing to invalidate |
| Reorder within a day | Component call with the full ordered set |
| Move to another date | Component call |
| List carried-over tasks | Uses `PeriodComponent` to establish "before today", then the component's `listIncompleteBefore` |

**Depends on**: TaskComponent, PeriodComponent

**Design note**: derived-on-read goal progress is why completion needs no cross-domain coordination. Caching progress would have introduced an invalidation problem for no benefit at this data volume.

---

### GoalService

**Responsibilities**: goal operations, nesting, and progress reads.

| Operation | Orchestration |
|---|---|
| Create, update, delete | Delete is the interesting one: it asks the component for a deletion summary first, so the UI can warn about affected children and tasks before the user confirms |
| Set complete | Component call. Independent of derived progress — a goal with no linked tasks can still be completed |
| Set parent | Component call. Legality and cycle checks are the component's, and the rules are Functional Design's |
| Read progress | Component call returning the `derived` or `noLinkedTasks` union |

**Depends on**: GoalComponent, and TaskRepository indirectly through it

---

### JournalService

**Responsibilities**: entry lifecycle, tags, moods, search.

| Operation | Orchestration |
|---|---|
| Create, update | Component call |
| Delete | Two steps in sequence: `AttachmentComponent.deleteAllForEntry` then delete the entry. Ordering matters — binaries go first so a failure cannot leave the entry gone and its files stranded |
| Set mood, set tags | Component call |
| Search | Component call |

**Depends on**: JournalComponent, AttachmentComponent

**Design note**: this is the one cross-domain write coupling in the app, and it exists because S11 requires that deleting an entry leaves nothing orphaned. Direction matters: journal depends on attachments, never the reverse.

---

### AttachmentService

**Responsibilities**: attachment lifecycle over the storage port.

| Operation | Orchestration |
|---|---|
| Attach | Validate size, write the binary through the port, then record metadata. If metadata recording fails after the binary is written, the orphaned binary is deleted before returning the error |
| Delete | Delete metadata, then the binary |
| Open for download | Read metadata, then open a stream through the port |

**Depends on**: AttachmentComponent, AttachmentStorePort

**Design note**: the compensating delete on the attach path is needed because a filesystem write and a database insert cannot share a transaction. A leaked binary with no metadata row is invisible and unreclaimable, so it gets cleaned up explicitly.

---

### ReflectionService

**Responsibilities**: the generation pipeline and reflection lifecycle. The most orchestration-heavy service, and the one where S14's guarantees are enforced.

**Generation sequence**

```
1. Resolve the period                      PeriodComponent
2. Is a reflection already saved?          ReflectionComponent
3. If saved AND user-edited AND caller
   has not confirmed  ->  stop, return EditWouldBeLost
4. Is the period empty?                    PeriodSnapshotReader.isEmpty
5. If empty  ->  stop, return EmptyPeriod   (no AI call, nothing spent)
6. Read the snapshot                       PeriodSnapshotReader.read
7. Build the prompt                        ReflectionTranslator.buildPrompt
8. Generate                                AiProviderPort.generate
9. If AiUnavailable or AiTimeout  ->  stop, return the error
10. Parse into three sections               ReflectionTranslator.parseResponse
11. If unparseable  ->  stop, return MalformedAiResponse
12. Persist                                 ReflectionComponent.save
```

**How S14 is enforced structurally, not by vigilance**

| S14 criterion | Mechanism |
|---|---|
| Empty period generates nothing | Step 4 halts before step 8. Also avoids a paid call for no reason |
| Failure leaves the existing reflection intact | Persistence is step 12. Every failure exits before it. Nothing else in the sequence writes |
| No partial reflection is ever saved | `ReflectionBody` requires all three sections, so an incomplete body is unconstructable |
| Clean timeout | The port owns the timeout and returns `AiTimeout` as a value |
| Edits never silently lost | Step 3 gates on `isUserEdited` and requires explicit confirmation, before any work is done |

**Other operations**: read a period's reflection, apply a user edit (which sets `isUserEdited`), delete.

**Depends on**: ReflectionComponent, ReflectionTranslator, AiProviderPort, PeriodSnapshotReader, PeriodComponent

**Note**: steps 3 and 5 both halt before step 8 deliberately. Every early exit is either protecting the user's writing or avoiding a pointless charge to their AWS account.

---

### AccountService

**Responsibilities**: login, logout, session validation.

| Operation | Orchestration |
|---|---|
| Log in | Verify credentials, then create a session. Failure is undifferentiated by design |
| Validate session | Component call. Used by the route layer on every protected request |
| Log out | End the session |

**Depends on**: AccountComponent

---

### DataPortabilityService

**Responsibilities**: complete export and complete erasure.

| Operation | Orchestration |
|---|---|
| Export | Iterate every registered `ExportContributor`, collect their output, stream attachment binaries through the port, assemble the bundle |
| Erase | Require an explicit confirmation object, then iterate every `ErasureContributor`, then delete attachment binaries through the port |

**Depends on**: ContributorRegistry, AttachmentStorePort

**Design note**: this service names no domain. Adding an entity means registering contributors, and a test asserts every persisted model has both. That is what keeps FR-8.2's completeness requirement from decaying silently as the schema grows — the failure surfaces as a failing test rather than a quietly short export.

---

## Transaction Boundaries

Owned by services, since services are where multi-step operations live.

| Operation | Boundary |
|---|---|
| Single-entity writes | One repository call, implicitly atomic |
| Reorder tasks within a day | One transaction across all affected rows |
| Delete a goal | One transaction: unlink tasks, reparent or delete children, delete the goal |
| Delete an entry | Not transactional across the boundary — binaries are filesystem, metadata is database. Sequenced binaries-first with compensating cleanup |
| Attach a file | Same. Compensating delete if metadata recording fails |
| Erase all data | Database work in one transaction, binaries deleted after it commits |

The honest limitation: attachments cannot be transactional with the database, because a filesystem and SQLite do not share a transaction manager. Compensating actions are the mitigation, and the residual risk is a leaked binary if the process dies mid-operation. At single-user volume this is acceptable, and a future orphan-sweep is a possible addition, not a requirement.

---

## Service Boundary Rules

Testable rules, worth stating as such:

1. A service never calls another service — cross-domain coordination goes through components, as in JournalService calling AttachmentComponent
2. A component never calls a service
3. A route or Server Action calls exactly one service method
4. Nothing above the service layer touches a repository directly
5. Nothing above the service layer imports Prisma
6. `PeriodSnapshotReader` is the sole exception to rule 4, and only for reads

Rule 1 is what keeps the dependency graph acyclic. Rules 4 and 5 are what keep the data access swap contained.
