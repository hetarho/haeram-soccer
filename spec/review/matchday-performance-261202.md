# REVIEW matchday-performance-261202
> st:converted@261202 | scope:apps/web/src/runtime/helperPool.ts apps/web/src/runtime/fixtureReplica.ts packages/engine/src/season.ts packages/engine/src/aggregate | at:7abbffb | base:ARCH@56

## summary

- Prioritize time to dispatch league fixtures to helpers. On the current build, the first post took a median 139 ms of a 702 ms warmed 1950 league match day and 104 ms of a 735 ms warmed 2000 match day. After local computation finished, settlement waited another 70 ms and 162 ms respectively for helper-dependent work.
- Match-day responsiveness also needs a path for devices with fewer than three cores, where the engine computes every fixture. The previous unobserved pairing experiment is the most concrete CPU lead there.

## findings

- F1 [o] P2 `packages/engine/src/fixture-copy.ts:65`, `apps/web/src/runtime/fixtureReplica.ts:82`, `apps/web/src/runtime/helperPool.ts:93`: the engine projects the fixture inputs and fingerprints all clubs, people and squads before posting the first helper job. People also contribute to a separate roster-context serialization. Start by testing reuse of information already traversed by the writer in the same round, with exact field and registry-order comparisons and the existing snapshot fallback. Profile copy preparation, row comparison, serialization and posting separately before introducing cross-round invalidation ← the first post consumed roughly 14–20% of the measured day, and every helper waits for it. →T1155
- F2 [o] P2 `apps/web/src/runtime/helperPool.ts:100`: contiguous shares contain nearly equal fixture counts, but kick-off work begins at different times and the engine can finish its own share well ahead of the last reply. First compare a slightly larger engine share with the current equal split and measure helper decode, fixture computation and reply delivery separately. Consider fixture-cost balancing if the per-worker timings still diverge. Collect results by original fixture index and preserve settlement order and the serial fallback ← the measured gap after local work was 70–162 ms, and the feasible saving depends on how much of the gap comes from workload imbalance. →T1157
- F3 [o] P3 `packages/engine/src/aggregate/players.ts:969`, `packages/engine/src/aggregate/timeline.ts:38`: unobserved turnover and recovery credit still builds event pairs even where the drawn counts admit a complete common-playing-time matching. Retest the earlier exact-count shortcut on the SIMD build. Preserve the existing algorithm for cases that require conditional draws and retain watched trace construction ← the prior experiment saved 3.9% of settlement CPU for 1950 and 4.4% for 2020 across a 280-fixture parity sample, which makes it a candidate for single-engine devices. A full-day benefit with SIMD remains unmeasured. →T1156
- F4 [o] P3 `packages/engine/src/season.ts:1031`: after helpers answer, the engine rejoins roster IDs, validates and records results in order, then runs the remaining round and club-day work. Profile that tail before choosing a narrow redundant-work cut, with round-market refreshes and cup ties identified in the sample ← this final serial phase took a median 88–123 ms and controls any remaining latency after helper work is complete. →T1158

## notes

- Exploratory diagnostics on Xeon Silver 4214, Node 24.22.1, Git 7abbffb, ENG seed `perf-261027`. Two synthetic funded careers per year advanced 70 consecutive unobserved days, alternating first side each day. Each pair ran the same bundled engine through `playDay` with real Node helper workers or serially. Node load averages started/ended at 13.7/13.3 in 1950 and 13.2/10.8 in 2000. This is a single-seed baseline trace with eight timed league days per year after dropping the first two helper rounds. It covers the engine and helper boundary. Host projection, browser rendering, OPFS saving and the first watched frame require separate measurement.
- World hashes matched on every sampled fixture day, ten league and one cup day per year, and at the final day: `578ba7935efc8dfe` and `489a6fa52da756ec`. The first helper round posted a full snapshot of about 8.2 million JavaScript string code units per helper and reached its first post at 308 ms in 1950 and 225 ms in 2000. Measure that cold round separately from established replicas.

| Warm median elapsed ms | 1950, two helpers | 2000, three helpers |
| --- | ---: | ---: |
| Engine day with helpers | 702 | 735 |
| Engine day, serial | 926 | 1,077 |
| Start of day to first helper post | 139 | 104 |
| Copy ready to first helper post | 110 | 90 |
| Local share done to start of final settlement | 70 | 162 |
| Final settlement through end of day | 88 | 123 |

- Each row is a separate median. The time after the local share can include transport and callback scheduling. Worker count and year changed together across columns, so compare phases within each column. The earlier paired T1130 measurement already established a 10.3% own-match-day gain from SIMD. Relevant prior evidence is in [pg01](../reports/261201-pg01.md) and [T998](../tasks/done/T998.helper-count-by-cores.md).
- Expanding helpers to bye rounds is already tracked in [progression-speed F3](progression-speed-261201.md). Cup and European fixtures currently settle in order in their own paths. Parallelizing independent ties would require proving knockout ordering and shared-club dependencies and revising ARCH-6. The two cup observations here establish no estimate for that work.
- Use the existing paired helper harness and the request-to-visible-reply harness under ARCH-34. Separate cold and warm league days, three or more cores with helpers, and two cores without helpers. Measure watched start through the first staged minute separately (→ARCH-31). Compare posted replies, full canonical worlds and reopened records while varying seed, era, helper failure, substitutions, dismissals, extra time, and watch mode where the candidate reaches them. Retain a candidate when its primary 95% interval clears 1 and the required outputs match.
- Checks: `pnpm run validate:i18n`, `pnpm run lint`, and 68 focused units covering the helper pool, fixture replica and place fit passed. Application changes require candidate measurements.

- The owner adopted F1–F3 as bounded experiments and F4 as profiling with a cut only if the profile supports it. Run F1 and F3 before F2 so allocation is tuned against the dispatch and fixture CPU that survive those experiments. Profile F4 after F2 to measure the remaining serial path. T1159 prepares the compatible patch only when production changes survive.
- The raw exploratory runner and traces are under `/tmp/haeram-matchday-review.4YqX20`. They are an engine-boundary screen at `7abbffb5f`. Record later paired intervals, canonical parity, and offsetting or negative evidence in each task result. Keep the helper count policy, bye rounds and knockout helper scope as they are.
