# REVIEW profile-weighting-261223
> st:converted@261223 | scope:scripts/perf/profile.mjs | at:e3f12c9 | base:ARCH@57

## summary

- The CPU profile tables count samples instead of elapsed time, so a burst of closely spaced samples can put a cheap function at the top and send optimization to the wrong place.

## findings

- F1 [o] P2 `scripts/perf/profile.mjs:113-139`: bug: every sample is worth `run.ms / counted`, although V8 records an uneven `timeDeltas` interval for each. On the `day` workload it printed `recentClubResults` first at 11.3% and 509 ms; direct instrumentation of the same workload measured 16.8 ms over 3,196 calls, and weighting its samples by interval gives about 19 ms. →T1238

## notes

- Owner approval 261223: the performance scope only, three candidates, at most ten assignments and three hours in total.
- Measured on a two-core Linux host with Node 24.24.0, seed perf-261027, load below 1.
- Outcome 261223, T1238, reviewed at f3028bf14 by a separate session: the coordinator's own run after the change puts `recentClubResults` at 22 ms (509 ms before), near the 16.8 ms measured directly, with the same workload digest 4d49aa65646f7225. Seven tests under scripts/perf pass. `verify:batch` was not run.
