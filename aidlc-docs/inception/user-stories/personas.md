# Personas — Daily Planner Application

**Depth**: Minimal, per story plan Q5:A. One persona, kept short. This application has exactly one user in one role (requirements Q9:B), so extensive persona work would be filler.

---

## Primary Persona: Jane — The Owner

**Role**: Sole user, owner, and operator of the application

Jane runs the app on her own machine. She is the only person who will ever see its contents, and she is also the person who deploys it, configures its AWS credentials, and pays the Bedrock bill.

**What she is trying to do**

Keep a daily task list that connects to goals she actually cares about, write honestly about how her days feel, and periodically get an outside read on the relationship between the two. The last part is the reason the app exists. She can already see her tasks and she already knows how she felt; what she cannot easily see is the pattern connecting them across weeks and months.

**How she uses it**

Two distinct sessions. In the morning she plans: adds tasks, checks what carried over, glances at the week's goals. In the evening she reflects: marks off what got done, writes an entry about how it went, sets a mood, and sometimes asks for a reflection. Longer-horizon reflections are occasional and deliberate — end of week, end of month, turn of the year.

**What matters to her**

- Speed on the daily path. Adding and completing tasks is the thing she does most, so friction there is felt disproportionately
- Honesty in the journal. She writes things she would not want read by anyone else, which is why the app has a login at all
- Reflections that say something real. A generic summary restating her own task list back to her is worthless. The value is in patterns she had not noticed
- Keeping her data. She wants to be able to take it out and to erase it completely, on her own terms

**What frustrates her**

- Planners that demand more upkeep than the planning they enable
- Being told what to do by software in a chipper tone
- Losing years of personal writing to a format she cannot export

**Technical context**

Comfortable in a terminal, has an AWS account, runs the app locally for now. Expects to move it to AWS behind her own website later, still private to her alone.

---

## Persona to Story Mapping

Every story in `stories.md` belongs to Jane. There is one persona and one role, so the mapping is total rather than selective — this is a consequence of the single-user design, not an omission.

| Epic | Stories | Persona |
|---|---|---|
| A — Planning | S1 to S4 | Jane |
| B — Views and Navigation | S5 to S8 | Jane |
| C — Journalling | S9 to S11 | Jane |
| D — Reflection | S12 to S14 | Jane |
| E — Account and Data | S15 to S16 | Jane |

---

## Future Archetypes

**Not applicable.** Story plan Q5:A selected minimal personas, and requirements Q9:B and Q11:X confirm the application stays private to one user even after the AWS move. No secondary or future archetypes are defined.
