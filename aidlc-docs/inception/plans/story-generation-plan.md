# Story Generation Plan — Daily Planner Application

**Stage**: INCEPTION — User Stories, Part 1 (Planning)
**Status**: Awaiting your answers, then approval
**Role**: Product Owner
**Date**: 2026-08-05

This plan sets out *how* stories will be written before any are written. It has three parts: the breakdown options with a recommendation, eight questions for you, and the execution checklist that Part 2 will follow.

Answer each `[Answer]:` tag with a letter. **X) Other** is always available.

---

## Section 1: Story Breakdown Approaches

Five standard approaches, assessed against this specific project.

### Option 1 — User Journey-Based
Stories follow the paths you take through the app: "plan my day", "record how today went", "look back on the week".

**Good here because** the app is genuinely journey-shaped. Your morning use (planning) and evening use (journalling, reflecting) are distinct sessions with different intents.
**Weak here because** journeys overlap heavily. Tasks appear in all four views, so the same functionality gets touched by several journeys and stories start duplicating.

### Option 2 — Feature-Based
Stories organised around system capabilities: tasks, goals, entries, attachments, reflections, auth, data export.

**Good here because** it maps almost one-to-one onto the requirements document's structure, making traceability trivial and coverage easy to verify.
**Weak here because** it describes the system rather than your experience of it, and can drift into a feature checklist that loses the reason each thing exists.

### Option 3 — Persona-Based
Stories grouped by user type.

**Not viable here.** There is one user with one role (Q9:B). This would produce a single group containing every story, which is no organisation at all.

### Option 4 — Domain-Based
Stories grouped by business domain: Planning, Journalling, Reflection, Account.

**Good here because** these three domains are real and have genuinely different characteristics — Planning is CRUD, Journalling is content authoring, Reflection is AI integration. They are also the most likely seams if Units Generation splits the build.
**Weak here because** the interesting behaviour sits *across* the seams, specifically reflection reading planner and journal data.

### Option 5 — Epic-Based
Hierarchical: epics per capability area, stories beneath each.

**Good here because** it keeps the domain grouping while allowing the reflection epic to hold considerably more detail than the task epic, which reflects where the real complexity is. Epics also give Units Generation a ready-made decomposition.
**Weak here because** it adds a layer of structure that a project this size may not need.

### Recommendation

**Epic-Based, with epics aligned to domains and acceptance criteria written from a journey perspective.**

The reasoning: your three capability areas differ enormously in difficulty. Tasks and goals are well-understood CRUD. Reflection is the novel part, with edge cases around regeneration, edits, empty periods, and failure. A flat structure would give a trivial task story the same visual weight as a reflection story that needs six acceptance criteria. Epics let the structure show where the difficulty actually is.

Domain-Based is the runner-up and would work fine. Feature-Based would also work but reads as a checklist. Persona-Based is not viable.

---

## Section 2: Questions

### Question 1
Which story breakdown approach should be used?

A) Epic-Based, epics aligned to domains — recommended above

B) Domain-Based — flat stories grouped under Planning, Journalling, Reflection, Account

C) Feature-Based — flat stories grouped by capability, closest match to the requirements structure

D) User Journey-Based — stories follow your sessions through the app

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 2
How granular should stories be? This is the single biggest driver of how the story set reads and how long Part 2 takes.

A) Coarse — roughly 12 to 15 stories, each a whole capability ("I can manage my daily tasks"). Fast to read, but acceptance criteria carry all the detail and get long

B) Medium — roughly 20 to 30 stories, each a meaningful user-visible outcome ("I can mark a task complete", "I can generate a reflection for a week"). Balanced

C) Fine — 40 or more stories, each a single interaction. Maximum precision, considerable repetition, slow to review

D) Mixed by domain — coarse for the CRUD areas (tasks, goals, entries), fine for reflection where the edge cases live

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 3
What story format should be used?

A) Classic Agile — "As a [persona], I want [capability], so that [benefit]"

B) Job story — "When [situation], I want to [motivation], so I can [expected outcome]". Emphasises context over role, which suits a single-user app where "as a user" adds nothing

C) Plain statement — "The user can [capability]", with the benefit stated separately

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 4
What format should acceptance criteria take?

A) Given/When/Then (Gherkin style) — most precise, translates directly into tests, more verbose

B) Bullet checklist of verifiable conditions — quicker to read and write, slightly less rigorous

C) Hybrid — Given/When/Then for stories with real behavioural complexity (reflection generation, goal progress), bullet checklists for straightforward CRUD

X) Other (please describe after [Answer]: tag below)

[Answer]: C

### Question 5
How much persona work do you want? You are the only user, so this risks being filler.

A) Minimal — one persona describing you, kept short, because a single-user app does not need more

B) One persona plus explicit "future user" archetypes in case the app ever grows beyond you

C) One persona with detail on motivations, habits, and frustrations, to inform UX decisions later

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 6
Should technical enablers appear as stories? These are things with no directly visible user behaviour, such as the storage interface for the AWS move (NFR-2.3), the AI provider abstraction, and database migrations.

A) No — stories cover user-visible behaviour only. Enablers stay in the requirements NFRs and are handled at design time

B) Yes — include them as a separate "Technical Enablers" epic so nothing needed for the AWS move gets forgotten

C) Only where an enabler has user-visible consequences (for example, a reflection failing cleanly when Bedrock is unreachable)

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 7
Do you want stories prioritised or phased?

A) No prioritisation — all stories equal, sequencing decided later in Workflow Planning

B) Tag each story MVP or Later, so a first working version is identifiable

C) Three tiers — MVP, Enhancement, Future

D) Priority inherited from the requirements Must/Should markings, no separate judgement

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 8
Should each story cite the requirement IDs it satisfies?

A) Yes — every story lists its requirement IDs, plus a coverage table proving all 41 functional requirements are covered

B) Yes on stories, but no coverage table

C) No — keep stories clean and readable, traceability is unnecessary overhead on a personal project

X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

## Section 3: Execution Checklist (Part 2)

Executed only after you approve this plan. Each box is marked `[x]` as it completes.

### Preparation
- [x] Load approved answers from this plan
- [x] Load `aidlc-docs/inception/requirements/requirements.md` in full
- [x] Confirm the breakdown approach, granularity, formats, and options chosen above
- [x] Establish epic or group structure per the approved approach

### Personas
- [x] Generate `aidlc-docs/inception/user-stories/personas.md` at the approved depth
- [x] Define the primary persona: context, goals, habits, what they need from the app
- [~] Add future archetypes — **N/A**, Q5:A selected minimal personas

### Story Generation
- [x] Write Planning stories: daily tasks (FR-1.1 to FR-1.7)
- [x] Write Planning stories: goals at week, month, year scope (FR-2.1 to FR-2.5)
- [x] Write Views stories: Today, Week, Month, Year, navigation, search (FR-3.1 to FR-3.6)
- [x] Write Journalling stories: markdown entries, tags, mood ratings (FR-4.1 to FR-4.7)
- [x] Write Journalling stories: attachments (FR-5.1 to FR-5.6)
- [x] Write Reflection stories: on-demand generation at four horizons (FR-6.1, FR-6.2)
- [x] Write Reflection stories: output structure, summary, patterns, suggested adjustments (FR-6.3, FR-6.4)
- [x] Write Reflection stories: persistence, regeneration, editing, deletion, edit protection (FR-6.5 to FR-6.8)
- [x] Write Reflection stories: progress indication, failure handling, empty-period handling (FR-6.9, FR-6.10)
- [x] Write Account stories: authentication and session handling (FR-7.1 to FR-7.4)
- [x] Write Data Ownership stories: export and permanent deletion (FR-8.1 to FR-8.3)
- [~] Write Technical Enabler stories — **N/A**, Q6:A selected user-visible behaviour only

### Quality Gates
- [x] Write acceptance criteria for every story in the approved format
- [x] Verify each story against INVEST: Independent, Negotiable, Valuable, Estimable, Small, Testable
- [x] Record any deliberate INVEST deviation with its justification rather than silently allowing it
- [x] Map personas to stories
- [~] Apply priority or phase tags — **N/A**, Q7:A selected no prioritisation
- [~] Add requirement ID references — **N/A**, Q8:C selected no traceability
- [x] Internally verify all 48 functional requirements are covered by some story, and report any that are not. Coverage is verified but not published as a table, per Q8:C — **all 48 covered**. Note: earlier drafts of this plan said 41; the correct count is 48, corrected during generation
- [x] Explicitly cover the edge cases the assessment identified: regeneration over an edited reflection, goal progress with no linked tasks, incomplete tasks carrying across days, reflection on an empty period, generation failure
- [x] Confirm no story silently contradicts a requirement or accepted risk

### Completion
- [x] Save `aidlc-docs/inception/user-stories/stories.md`
- [x] Save `aidlc-docs/inception/user-stories/personas.md`
- [~] Build the requirement coverage table — **N/A**, Q8:C selected no coverage table
- [x] Mark every checkbox in this plan `[x]`
- [x] Update `aidlc-docs/aidlc-state.md`
- [x] Log completion in `aidlc-docs/audit.md`
- [x] Present the completion message and wait for approval

---

## Section 4: Out of Scope for This Stage

Deliberately excluded, per the stage rules:

- Technical implementation detail, component design, data schemas
- Sprint planning, effort estimation, timelines
- Development task breakdown — that is Code Generation's Part 1
- Any change to the approved requirements. If story writing exposes a genuine requirements gap, it gets raised rather than quietly patched

---

## Section 5: Answer Analysis (Step 9, completed 2026-08-05T15:48:52Z)

### Answers recorded

| Question | Answer | Meaning |
|---|---|---|
| Q1 | A | Epic-Based, epics aligned to domains |
| Q2 | A | Coarse — roughly 12 to 15 stories, each a whole capability |
| Q3 | A | Classic Agile format: "As a [persona], I want [capability], so that [benefit]" |
| Q4 | C | Hybrid acceptance criteria: Given/When/Then for behavioural complexity, bullets for CRUD |
| Q5 | A | Minimal personas — one short persona |
| Q6 | A | No technical enabler stories; user-visible behaviour only |
| Q7 | A | No prioritisation; sequencing deferred to Workflow Planning |
| Q8 | C | No requirement ID references, no coverage table |

### Ambiguity check

All eight answers are unambiguous single-letter selections. No vague language ("mix of", "depends", "not sure", "probably"), no undefined terms, no answers combining options without a decision rule, and no contradictions between answers. **Step 10 follow-up clarification is not triggered.** Proceeding to approval.

### Consequences worth stating plainly

Three of these choices have knock-on effects. None is a contradiction, and none needs re-asking — each was chosen with the trade-off stated in the option text. They are recorded here so they are not a surprise when the stories arrive.

**1. Coarse granularity means several stories will deliberately fail the "Small" element of INVEST.**

A story like "I can manage my daily tasks" is not small — it covers create, edit, complete, reorder, move, and link-to-goal. That is inherent to Q2:A, not a mistake. Each such deviation will be recorded with its justification against the existing quality gate rather than passed over silently. The precision that a fine-grained story set would have carried in the story titles will instead live in the acceptance criteria, which is exactly what the Q2:A option text described.

**2. Coarse stories combined with no coverage table makes silent requirement loss more likely.**

With 12 to 15 stories standing in for 48 functional requirements (this section originally said 41 — an addition error, corrected during generation) and no published traceability, a dropped requirement would be hard to spot on review. Mitigation, added to the quality gates: coverage will be verified internally during generation and any uncovered requirement reported to you explicitly. The table itself is not published, per your answer — the verification still happens.

**3. Q3:A plus Q5:A produces a slightly hollow story preamble.**

Classic Agile format opens with "As a [persona]", and there is exactly one persona. Every story will therefore begin identically. This is harmless, just repetitive. The persona will be given a concrete name in `personas.md` so the phrasing reads as something rather than "as a user".

### Checklist adjustments applied

Four checklist items are now marked `[~]` **N/A** with the reason: future persona archetypes (Q5:A), technical enabler stories (Q6:A), priority tags (Q7:A), requirement ID references and the coverage table (Q8:C). One item was added: internal coverage verification without publication.
