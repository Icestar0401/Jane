# Period Component — Unit 1

**Steps 7–9 of the Unit 1 code generation plan.**

## Files created

| File | Purpose |
|---|---|
| `src/shared/period/period.ts` | `Horizon`, `GoalScope`, `Period` types |
| `src/shared/period/period-component.ts` | Algorithm 1 — all period arithmetic |
| `tests/unit/period-component.test.ts` | 30 tests, all passing |

## Why this component exists at all

PR-3 requires exactly one implementation of period arithmetic. Two implementations that disagreed about which week contains a date would make a reflection cover a different range than the view that triggered it — a bug that would be baffling to diagnose from the symptom.

Everything that needs a period boundary calls this module. Nothing else computes one.

## Design decisions

**Pure functions, no ambient clock.** No function reads the current date internally; callers pass it in. `todayIso()` is the single exception and is only for entry points. This makes every function testable without freezing time, and removes "what day is it" from the logic.

**All arithmetic in UTC internally.** Dates are date-only strings (XR-3), converted to UTC instants for arithmetic and back. Using local-time `Date` objects would let a host timezone offset shift a date across a day boundary — the classic off-by-one-day bug.

**`next` and `previous` derive from `resolve`.** Month lengths and leap years are handled in one place. The alternative, implementing each separately, guarantees they eventually disagree.

**Last day of a month is computed as day 0 of the following month.** Handles both month lengths and leap years without a lookup table.

**`weeksIn` returns *full* weeks.** Including days outside the month, which is exactly what PR-4's rectangular month grid needs. `isOutsideMonth` then tells the view which cells to de-emphasise.

**Horizon mismatches throw rather than guessing.** `weeksIn` on a week period is a programming error, not user input, so it throws per XR-1.

## Test coverage

30 tests. The ones that matter most:

- **Sunday belongs to the week that began the previous Monday.** The common Sunday-start assumption would fail this, and it is the specific bug PR-1 exists to prevent
- **A week spanning a year boundary** — 2027-01-01 resolves to a week starting 2026-12-28
- **February in both a leap and non-leap year**, and a year with 366 days
- **`weeksIn` produces only 7-day weeks and covers every day of the month**
- **`next` then `previous` round-trips** to the original period
- **`normalisePeriodStart` is idempotent** — important because GR-2 applies it on every save

## Deviation recorded

`vitest.config.ts` was renamed to `vitest.config.mts` and `__dirname` replaced with `import.meta.dirname`. Vite 4's native config loader warned about both. Renaming the single file was preferable to setting `"type": "module"` project-wide, which would have changed module resolution for `next.config.ts`, `prisma.config.ts`, and the seed script as a side effect.
