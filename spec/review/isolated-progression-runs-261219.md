# REVIEW isolated-progression-runs-261219
> st:converted@261219 | scope:apps/web/src/runtime/progression.runahead.test.ts | at:526b430 | base:ARCH@57

## summary
- Keep each simulated calendar run on its own prepared view and release its subscription even on early exit.

## findings
- F1 [o] P2 apps/web/src/runtime/progression.runahead.test.ts:599,628 publishes a fresh same-ID career through the generic sharing path even though client.ts:291-296 already shares its view. After a 30 s timeout at line 687 the listener at line 631 survived teardown and broke the following x10 case. ← Independent T1198 batch and T1200 task logs both recorded this failure sequence. →T1201

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 5 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 179 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- First failure observations at the fixed code baseline were 30299 ms and 30281 ms in the MAX test, both followed by stale state. The duplicate view comparison is a suspected contributor. The correctness invariant is that each new run starts with its own client view and never observes the preceding run. Preserve the full original exercise.
- Use the existing four progression timing scenarios plus control with a real client, the same quiet world, fake timers and both render orders. Demonstrate a deterministic cross-run regression before and after. Compare unchanged MAX and x10 results including 100 versus 75. No claim for simulation speed or long-term flake rates.
- Keep every assertion, project, timeout and day count. Reject any reduced coverage, weaker comparison, retry or production change. Verify the full file plus store and client, task gates and batch, with independent review. Roll back independently.
- T1201 result. Two regression tests failed on the old fixture. A successive same-ID run took a mixed view, and an abandoned run left a subscription active through reset. With the app's shared-view publisher and guaranteed teardown, both pass. 125 focused tests and 55 affected tests passed. MAX remained [100,75] and x10 showed identical days.
- Independent review by codex-yr05 of codex-yw05's submission 71be4115c251dde2046e93a25d3cdecbeda39c77. Approved in review 0e5c1964-4dd1-44d9-a3ea-92686c232356. Timing cases, delays, assertions, coverage and timeouts remain intact. Client integration passed in batch.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4862 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 924.941 s.
- Remaining limits. Only the test fixture changed. The focused MAX and x10 cases took 187 and 162 ms in one observed run. Timing varies with load. This does not establish game speed or a future timeout rate. No browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: c72bbe9ab055116f0eb39c39cacf014f3be2624e. No executable input changed after verification.
