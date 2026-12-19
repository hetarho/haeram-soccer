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
