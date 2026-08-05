# Requirements Clarification Questions — Daily Planner Application

Thanks for the answers. Before I write `requirements.md` I need to resolve **4 contradictions** and **2 gaps**. Each one below would change the design materially, so I'd rather ask than assume.

Answer with the letter after each `[Answer]:` tag, same as before. **X) Other** is always available.

---

## Contradiction 1: Full data protection, but security rules switched off

You answered **Q13: D** — encryption at rest, encryption in transit, authentication, content never used for model training, plus full export and permanent delete. That is the strongest option on the list.

You also answered **Security Extensions: B** — skip all security rules as blocking constraints.

These pull against each other. Q13 is a set of security requirements; the extension answer tells me not to enforce security rules. You also said the app needs a login specifically because it holds private content (**Q9: B**), and that you want it built properly so it can grow later (**Q15: B**).

My read is that you want the protections themselves, but you don't want a heavyweight compliance checklist gating every stage. Confirm which it is.

### Clarification Question 1
How should security be handled?

A) Implement the Q13 protections as normal functional requirements, but leave the Security extension off — no formal compliance gate at each stage

B) Turn the Security extension ON — enforce the full security rule set as blocking constraints, since this holds sensitive personal writing

C) Keep the extension off AND drop back to lighter protection: local authentication plus export/delete, skip encryption work until the AWS move

D) Keep the extension off and skip all of it for now — it's local and only I use it, revisit before the cloud move

X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

## Contradiction 2: Monthly and yearly features, but no monthly or yearly views

You answered **Q1: X** — a daily task list plus **weekly, monthly, and yearly goals**.

You answered **Q3: X** — reflections on demand, plus **weekly, monthly, and yearly** reflections.

But you answered **Q2: B** — Today plus a week view only.

So the app would hold monthly and yearly goals and generate monthly and yearly reflections, with no screen to see either. Something has to give.

### Clarification Question 2
How should the longer horizons be surfaced?

A) Add month and year views — goals and reflections for each horizon live on their own screen (Today, Week, Month, Year)

B) Keep Today and Week as the only calendar views, and put all goals and long-range reflections together on a single separate "Goals & Reflections" screen

C) Keep Today and Week views, and show monthly/yearly goals as a persistent sidebar or header panel for context rather than a dedicated screen

D) Drop monthly and yearly goals and reflections entirely — weekly is the longest horizon

X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Contradiction 3: Reflections ignore the blog, but should spot patterns

You answered **Q4: "On my planner data"** — reflections are based on planner data only, not blog entries.

You answered **Q5: C** — reflections should give a summary, **observed patterns**, and suggested adjustments.

You answered **Q7: D** — blog entries carry tags and an explicit **mood rating**.

If reflections only see planner data, the AI can spot task-completion patterns but has no access to how you actually felt. The mood ratings you're capturing would never reach the reflection. That's the most interesting pattern in an app like this — mood against workload — and Q4 as answered rules it out.

### Clarification Question 3
What should reflections read?

A) Planner data plus blog entries plus mood ratings — full picture, so patterns can connect how the days went to how I felt

B) Planner data plus mood ratings only — the numeric mood score feeds in, but my written blog text stays private from the AI

C) Planner data only, exactly as answered — reflections comment on goals and task completion, nothing about feelings

D) Let me choose per reflection — a toggle for whether to include blog content in that run

X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Contradiction 4: Runs locally, but the AI is a cloud service

You answered **Q11: X** — local now, AWS and your own website later, private to you when in the cloud.

You answered **Q12: A** — Amazon Bedrock.

Bedrock is an AWS service, so even in the local phase your planner data leaves your machine and goes to AWS on every reflection. Local-first isn't private-by-default here. It also means the local app needs working AWS credentials and an internet connection to reflect at all.

Worth knowing: Bedrock doesn't use your prompts to train the base models, which satisfies the "never used for model training" part of Q13. So this is workable, I just want it to be a decision rather than a surprise.

### Clarification Question 4
How should the AI provider work across the local and cloud phases?

A) Bedrock from the start — I'm fine with reflection data going to AWS, I'll set up local credentials

B) Provider behind an interface, with a local model (Ollama) as the default now and Bedrock enabled after the AWS move — nothing leaves my machine in the local phase

C) Provider behind an interface, Bedrock as the default now, local model available as a fallback or offline option

D) Bedrock from the start, but reflections only ever send planner data, never blog text, to limit what leaves the machine

X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Gap 1: No frontend decision

You answered **Q14: B** (Python backend) and **Q10: A** (web application in the browser). That leaves the frontend open, and it's a fork that's expensive to reverse later.

For a single-user personal app, server-rendered templates are considerably less machinery than a separate JavaScript app: one process, one deploy, no API contract to maintain, no build pipeline. A React frontend buys richer interactivity and a cleaner path to a native mobile app later, at the cost of running and deploying two things.

### Clarification Question 5
What should the frontend be?

A) Server-rendered Python templates (FastAPI or Flask with Jinja2) plus HTMX for interactivity — simplest thing that works well, single deployable

B) React or similar single-page app talking to a Python REST API — more moving parts, richer UI, easier to add a mobile app later

C) Server-rendered now, with the API structured so a JavaScript frontend can be added later without a rewrite

D) No preference — pick what fits and explain the reasoning

X) Other (please describe after [Answer]: tag below)

[Answer]: X Ignore python. Maybe NodeJS. or whatever fits

---

## Gap 2: Attachment handling is unbounded

You answered **Q8: C** — images and arbitrary file attachments on blog entries. "Arbitrary" needs a boundary before I design storage, because it determines whether local files sit on disk or in a database, and what the AWS move looks like.

### Clarification Question 6
What limits should attachments have?

A) Images and documents only (jpg, png, gif, webp, pdf, txt, md), max 10MB per file — safe and predictable

B) Any file type, max 25MB per file — maximum flexibility, and I accept that unknown file types are stored without inspection

C) Images and documents as in A, but with a higher 50MB cap for the occasional large file

D) Images only — simplest, and I'll link to anything else

X) Other (please describe after [Answer]: tag below)

[Answer]: B

---

## For the record: answers accepted without question

These were clear and consistent, no clarification needed:

| Question | Answer |
|---|---|
| Q2 (partially superseded by CQ2) | Today plus week view |
| Q5 | Summary, patterns, suggested adjustments |
| Q6 | Reflections saved, regenerable, editable, deletable |
| Q7 | Markdown, multiple entries per day, tags, mood rating |
| Q9 | Single user with login |
| Q10 | Web application in browser |
| Q14 | Python backend |
| Q15 | Personal use, built properly to grow later |
| Resiliency extension | Off — reasonable for a single-user personal app |
| Property-based testing | Off — mostly CRUD, limited algorithmic complexity |
