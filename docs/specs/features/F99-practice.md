# F99 — Practice: name helpers

_Status: Approved · Last updated: 2026-12-10 · Source: Week 4 activity 2 (test /feature-loop on a practice plan). Throwaway practice feature: never merged into week-4 or main._

## Summary
Two small pure helpers for people's names, built only to test `/feature-loop` end to end before it builds real features. Nothing in the app uses them.

## Scope
- In: `initials(name)` and `listNames(names)` as pure functions, with unit tests.
- Out: any screen, route, database change or use in the app.

## Requirements
- **F99.R1** `initials(name)` returns the first letter of each word in `name`, upper-cased, with no spaces. Words are split on runs of spaces; leading and trailing spaces are ignored.
- **F99.R2** `initials("")` and `initials("   ")` return `""`.
- **F99.R3** `listNames(names)` joins names for a sentence: `[]` → `""`, `["Sam"]` → `"Sam"`, `["Sam", "Jo"]` → `"Sam and Jo"`, three or more → commas, then `" and "` before the last, with no Oxford comma: `"Sam, Alex and Jo"`.
- **F99.R4** Both functions are pure: no I/O, and they never change their input.

## Acceptance criteria
- **F99.AC1** `initials("Sam Lee")` returns `"SL"`.
- **F99.AC2** `initials("  jo   ann  smith ")` returns `"JAS"`.
- **F99.AC3** `initials("")` and `initials("   ")` return `""`.
- **F99.AC4** `listNames([])` is `""` and `listNames(["Sam"])` is `"Sam"`.
- **F99.AC5** `listNames(["Sam", "Jo"])` is `"Sam and Jo"`.
- **F99.AC6** `listNames(["Sam", "Alex", "Jo"])` is `"Sam, Alex and Jo"`, and the input array is unchanged.

## Test plan
Unit tests only, in `app/tests/practice/`. Test names start with the AC ID.

## Decisions log
- 2026-12-10: Practice feature for Week 4 activity 2. Its PR targets the throwaway branch `practice-base`, never `week-4`.
