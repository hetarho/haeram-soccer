# REVIEW attribution-weights-261212
> st:converted@261212 | scope:packages/engine/src/aggregate/players.ts | at:e20a866 | base:ARCH@56

## summary
- Keep placement and attribution arithmetic intact while reducing index and cache work for the same fixture. Measure only after the other attribution tasks have settled.

## findings

- F1 [o] P3 `packages/engine/src/aggregate/players.ts:458–501,830–841,923–938`: fitted results are keyed by the existing move index and some winner results are read twice. ← the move traversal already provides a direct index →T1166
- F2 [o] P3 `packages/engine/src/aggregate/players.ts:118–173,189–204,425–454`: every used role starts with a full pitch of cached weight slots per period, including roles already selected by band. ← unnecessary initialization can outweigh the useful work for sparsely used roles →T1167

## notes
- Follow-up from Codex scout_throughput at e20a8660b1596f8f0cb4b7ec9c9d2914ac56f6b0 for the same directly delegated tk12 engine optimization run through 23:00 KST. The coordinator checked the indicated lines and the exclusion list. No open PR or other claim. T1164 and T1165 own earlier work on this file and must finish first.
- T983 README line 30 in artifacts/benchmarks/night-perf-261119 records a historical 6.7% of attributeSide self samples at actorWeights lookup. T1064 candidate-fit-classes.diff:94–99 still stores a Map of results. Its rejected class change and earlier pin experiments remain excluded. T1064 profile-own-match-day.txt:9 gives weightsAt 2.8% self. Neither share establishes a remaining speed gain after T1130.
- The current pitch has five lanes and eight bands per match/pitch.ts:6–7,60–70. In aggregate/place.ts:29–32,98–99 a key distinguishes cell and possession. A role spanning only one band can require ten distinct keys rather than eighty. The existing role cache, normalization, class sequence, coordinate reflection, precision, random streams, UI, engine API, rules, storage and gate coverage must remain intact.
- Approval is conditional on present-day work counts followed by one measured variant per finding. Use the linked task touches, immediate pre-task baseline, Node 24.22.1 and scripts/perf/ab.mjs aggregate with perf-261027, 12 processes, 10 reps, 4 warm-ups. Require the same hashes and parity including RNG position. Retain only an ARCH-34 CPU ratio with 95% upper bound below one. Retire a variant on uncertainty or failure. The same task, review and final verification gates as review/engine-toolkit-261212 apply. Allow up to 60 minutes per variant and 15 minutes per command, serialized, with at least 90 minutes left for the host. No precision, public API or release-policy change.
