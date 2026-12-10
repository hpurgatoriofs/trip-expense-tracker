# F99 — Practice: name helpers · Plan

_Status: Approved · Last updated: 2026-12-10 · Spec: [F99-practice.md](../specs/features/F99-practice.md) (Approved 2026-12-10)_

## Approach
Two pure functions in `app/src/practice/names.ts`, each with its own unit test file. No data, routes or screens. The feature exists only to run `/feature-loop` on a small plan: two tasks, a dependency between them, and a PR into `practice-base`.

## Data model changes
None.

## Files changed
- `app/src/practice/names.ts` (new)
- `app/tests/practice/initials.test.ts` (new)
- `app/tests/practice/list-names.test.ts` (new)

## Tasks

### F99.T1 — initials
- **Files:** `app/src/practice/names.ts`, `app/tests/practice/initials.test.ts`
- **Depends on:** none
- **Work:** Create `names.ts` and export `initials(name: string): string` as F99.R1 and F99.R2 describe. Pure function (F99.R4).
- **Tests:** `tests/practice/initials.test.ts`: `F99.AC1 Sam Lee gives SL`, `F99.AC2 extra spaces are ignored`, `F99.AC3 empty and blank names give an empty string`.
- **Done when:** `npm test` passes `initials.test.ts` and `npx tsc --noEmit` exits 0.

### F99.T2 — listNames
- **Files:** `app/src/practice/names.ts`, `app/tests/practice/list-names.test.ts`
- **Depends on:** F99.T1 (same file)
- **Work:** Add and export `listNames(names: readonly string[]): string` to `names.ts` as F99.R3 describes. It must not change its input (F99.R4).
- **Tests:** `tests/practice/list-names.test.ts`: `F99.AC4 no names and one name`, `F99.AC5 two names are joined with and`, `F99.AC6 three names use commas then and, and the input is unchanged`.
- **Done when:** `npm test` passes both practice test files and `npx tsc --noEmit` exits 0.

## Acceptance criteria map
Spec ACs: 6 · Mapped: 6

| AC | Mapped to | Task |
|---|---|---|
| F99.AC1 | `F99.AC1 Sam Lee gives SL` in `tests/practice/initials.test.ts` | T1 |
| F99.AC2 | `F99.AC2 extra spaces are ignored` in `tests/practice/initials.test.ts` | T1 |
| F99.AC3 | `F99.AC3 empty and blank names give an empty string` in `tests/practice/initials.test.ts` | T1 |
| F99.AC4 | `F99.AC4 no names and one name` in `tests/practice/list-names.test.ts` | T2 |
| F99.AC5 | `F99.AC5 two names are joined with and` in `tests/practice/list-names.test.ts` | T2 |
| F99.AC6 | `F99.AC6 three names use commas then and, and the input is unchanged` in `tests/practice/list-names.test.ts` | T2 |

## Decisions log
- 2026-12-10: Throwaway practice plan for Week 4 activity 2. Not merged.
