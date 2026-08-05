# Requirements Clarification Questions — Daily Planner Application

**Your request**: "Create a daily planner application. Need to be able to create reflection generated through AI, and allow me to write short blogs to document my feelings."

**What I understood**: three core capability areas —

1. **Daily planning** — organising your day (tasks, schedule, or both)
2. **AI-generated reflections** — the system produces a reflection for you, presumably based on your plan, completions, and writing
3. **Short blogs** — free-form entries where you document how you feel

Please answer each question by filling in the letter choice after the `[Answer]:` tag. If none of the options fit, choose **X) Other** and describe what you want. Answer as many as you can; tell me when you're done and I'll flag anything still unresolved.

---

## Question 1
What should the daily planning side actually manage?

A) A task list per day (to-dos with done/not-done state)

B) A time-blocked schedule (entries with start and end times)

C) Both — a time-blocked schedule plus untimed to-dos for the day

D) Both, plus recurring items and habit tracking

X) Other (please describe after [Answer]: tag below)

[Answer]: A task list per day. I also want to have weekly, monthly, and yearly goal. 

## Question 2
Beyond the current day, what views do you need?

A) Today only — keep it deliberately simple

B) Today plus a week view

C) Today, week, and month views

D) Today, week, month, plus a searchable archive of past days

X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question 3
When should the AI reflection be generated?

A) On demand — I press a "Reflect" button when I want one

B) Automatically at end of day, summarising the day just completed

C) Both on demand and an automatic end-of-day reflection

D) On demand, plus weekly and monthly roll-up reflections

X) Other (please describe after [Answer]: tag below)

[Answer]: X, mostly on demand, but I also want it to be able to generate weekly, and monthly, and yearly.

## Question 4
What should the AI reflection be based on?

A) Only my blog entries (what I wrote about my feelings)

B) Only my planner data (what I planned, what I completed)

C) Both blog entries and planner data for that day

D) Both, plus trends from previous days and weeks

X) Other (please describe after [Answer]: tag below)

[Answer]: On my planner data

## Question 5
What kind of output do you want the reflection to be?

A) A short narrative summary of the day

B) Summary plus observed patterns (e.g. mood versus workload)

C) Summary, patterns, and suggested adjustments for tomorrow

D) A set of reflective prompts and questions for me to answer myself

X) Other (please describe after [Answer]: tag below)

[Answer]: C

## Question 6
Should AI reflections be editable and permanent?

A) Read-only, saved permanently alongside the day

B) Saved, and I can edit or annotate them

C) Saved, and I can regenerate, edit, or delete them

D) Ephemeral — shown once, not stored

X) Other (please describe after [Answer]: tag below)

[Answer]: C

## Question 7
What do the short blog entries need to support?

A) Plain text only, one entry per day

B) Plain text, multiple entries per day, with timestamps

C) Markdown formatting, multiple entries per day, with tags

D) Markdown, multiple entries per day, with tags plus an explicit mood or feeling rating

X) Other (please describe after [Answer]: tag below)

[Answer]: D

## Question 8
Do you want image or file attachments on blog entries?

A) No attachments — text only

B) Images only

C) Images and arbitrary file attachments

X) Other (please describe after [Answer]: tag below)

[Answer]: C

## Question 9
Who will use this application?

A) Just me — single user, no accounts or login needed

B) Just me, but with a login because it holds private content

C) Me plus a small number of other people, each with their own private space

D) A public multi-user product with sign-up

X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question 10
What platform should it run on?

A) Web application in the browser

B) Web application that also works well on a phone browser (responsive)

C) Native mobile app

D) Desktop application

E) Command-line tool

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 11
Where should it run and where should data live?

A) Entirely local on my machine — local storage or a local database, no cloud

B) Local app, but AI calls go out to a hosted model API

C) Deployed to AWS with data stored in the cloud

D) Deployed to another cloud provider

X) Other (please describe after [Answer]: tag below)

[Answer]: X Locally now, but target state in future is to be hosted in AWS, integrate it with my own website, but private view only to me when it is in Cloud

## Question 12
Which AI provider should generate the reflections?

A) Amazon Bedrock

B) OpenAI API

C) Anthropic API directly

D) A locally running model (e.g. Ollama) so nothing leaves my machine

E) Pluggable — abstract the provider behind an interface so it can be swapped

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 13
This application will hold personal, emotionally sensitive writing. How should that be protected?

A) No special measures — it is local and only I use it

B) Encrypted at rest, plus authentication to open the app

C) Encrypted at rest and in transit, authentication, and my content is never used for model training

D) All of the above plus the ability to export and permanently delete all my data

X) Other (please describe after [Answer]: tag below)

[Answer]: D

## Question 14
Do you have a technology preference for the implementation?

A) No preference — recommend a sensible stack and explain the choice

B) Python backend

C) TypeScript / Node.js across the stack

D) Java backend

X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question 15
What is this build for? This sets how much rigour I apply.

A) Personal use — working software matters more than production hardening

B) Personal use, but built properly so I could grow it later

C) Production-grade from the start — I may put other users on it

X) Other (please describe after [Answer]: tag below)

[Answer]: B

---

# Extension Opt-In Questions

These three questions decide which AI-DLC extension rule sets are enforced as hard constraints for this project.

## Question: Security Extensions
Should security extension rules be enforced for this project?

A) Yes — enforce all SECURITY rules as blocking constraints (recommended for production-grade applications)

B) No — skip all SECURITY rules (suitable for PoCs, prototypes, and experimental projects)

X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question: Resiliency Extensions
Should the resiliency baseline be applied to this project?

**What this extension is.** Enabling it applies a set of **directional, design-time best practices** for building resilient systems, derived from the **AWS Well-Architected Framework (Reliability Pillar)** and resilience-review guidance. It steers requirements, design, and code toward fault tolerance, high availability, observability, and recoverability — covering 15 practice areas across business goals, change management, observability, high availability, disaster recovery, and continuous improvement.

**What this extension is NOT.** Enabling it does **not** make your workload production-ready, nor does it certify or guarantee any availability, RTO, or RPO target. It is a **starting point** that scaffolds good resiliency decisions early — it is not a substitute for a formal **AWS Well-Architected Review** of the built system.

Treat the output as a well-grounded **first draft of your resiliency posture** to build on and validate — not a finished, production-certified result.

A) Yes — apply the resiliency baseline as directional best practices and design-time guidance (recommended for business-critical workloads, as an informed starting point that you can validate and harden before go-live)

B) No — skip the resiliency baseline (suitable for PoCs, prototypes, and experimental projects where rapid iteration matters more than reliability)

X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question: Property-Based Testing Extension
Should property-based testing (PBT) rules be enforced for this project?

A) Yes — enforce all PBT rules as blocking constraints (recommended for projects with business logic, data transformations, serialization, or stateful components)

B) Partial — enforce PBT rules only for pure functions and serialization round-trips (suitable for projects with limited algorithmic complexity)

C) No — skip all PBT rules (suitable for simple CRUD applications, UI-only projects, or thin integration layers with no significant business logic)

X) Other (please describe after [Answer]: tag below)

[Answer]: C
