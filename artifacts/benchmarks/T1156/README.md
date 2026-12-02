# T1156 attribution pairing

The reference is `64546289dd190755c2ba1c67d7dbb613f2d0c5ca`, with the T1130 SIMD fit active on Node 24.22.1. Apply [line-order.diff](line-order.diff) to its source to reconstruct the candidate. The patch SHA-256 is `d19e2bc163e542c43ffd57bdf423642bda0725fb986e0cb39863fc042e06f1e6`. The lockfile SHA-256 is `a87391a20ae0188dfd50786c13f3b1c4b097cc628eb04718aad1d2c0f38570c8` and the SIMD JSON SHA-256 is `7a1da054d3c2a36df4d7d2d951504dab0c33c07266aa23b8d2da2282954fa8db`. The unmodified A/B runner, bundler, workloads, and estimator come from the reference commit.

The initial screen uses the first 150 non-owned fixtures from the 1950 English takeover for seed `perf-261027`. The comparison alternates reference and candidate in each Node process, with four warm-up reps and eight timed reps per side in each of eight paired processes. The primary metric is main-thread CPU. The runner hashes the canonical full records for these fixtures.

```sh
node scripts/perf/ab.mjs --base 64546289dd190755c2ba1c67d7dbb613f2d0c5ca --workload aggregate --procs 8 --reps 8 --warm 4 --seed perf-261027 --json "$t1156_scratch/aggregate.json"
```

The [first screen](aggregate-line-order.json) gave CPU ×0.9912 [0.9622, 1.0158] and equal canonical record hashes `27e39ab4b7599692`. The complete interval crossed 1.

The [second patch](line-order-no-empty-trace.diff) keeps the same certificate and saves the empty move trace allocations in unwatched games. Exact patch SHA-256 `5224588d456d15c827e28181edb3e19d857332dd7bd82615a4e510471d2808d8`. Use the same base, workload and seed with 12 paired processes, 10 measured and 4 warm-up reps to assess the smaller allocation cost. Run the A/B command from the reconstructed candidate.

```sh
node scripts/perf/ab.mjs --base 64546289dd190755c2ba1c67d7dbb613f2d0c5ca --workload aggregate --procs 12 --reps 10 --warm 4 --seed perf-261027 --json "$t1156_scratch/aggregate-no-empty-trace.json"
node scripts/perf/ab.mjs --base 64546289dd190755c2ba1c67d7dbb613f2d0c5ca --workload day --procs 12 --reps 36 --warm 0 --seed perf-261027 --json "$t1156_scratch/day-no-empty-trace.json"
pnpm exec tsx artifacts/benchmarks/T1156/league-days.ts "$t1156_scratch/day-no-empty-trace.json"
node artifacts/benchmarks/T1156/parity.mjs 64546289dd190755c2ba1c67d7dbb613f2d0c5ca artifacts/benchmarks/T1156/line-order-no-empty-trace.diff "$t1156_scratch/parity"
```

The day runner advances one engine without helper dispatch. It labels league and cup days `own` whenever the own club plays. [league-days.ts](league-days.ts) replays the schedule once, checks its labels against every pair, and reports the same ARCH-34 estimator separately for league and any cup days. Its SHA-256 is `05ed226c1af1bb4cce61d65824c79c40598829e0eb3a22261ed787b60d8948da`.

The parity command compiles separately from the timing harness. It counts conditional RNG draws and replays the original matching for every accepted certificate. Its chooser throws on invocation and its resulting positive time overlaps and two count marginals are checked. It also compares the full record, full watched response, sequence and next value of each used attribution stream, and canonically serialized worlds. The fixtures use two seeds each in 1950, 1996 and 2024 including regulation and knockout rules. The recipe has SHA-256 `f83f938ca40958be5ca0d5c754578d3ac69afd2d5e603c3d781fccef4945e54b` for the driver and `b7db5c90f0538b4d8c18769622f22586724848f730daad5ff650537a9fa48719` for its workload. The first parity launch stopped before compiling because the scratch import directory was missing. Creating it fixed resolution for both exported trees. The candidate source and timing workloads stayed fixed.

The [second aggregate screen](aggregate-no-empty-trace.json) gave CPU ×0.9840 [0.9729, 0.9966] and wall ×0.9824 [0.9713, 0.9950]. Its canonical record hash agreed with both sides of the first comparison. The two experiments ran under different load and their paired ratios are comparable within each run.

The [36-day comparison](day-no-empty-trace.json) ended with equal canonical world hashes `a44e05e66531e6d7`. The [league-only result](league-days.json) includes rounds 1–5 on days 7, 14, 21, 28 and 35. It leaves the cup fixture on day 32 in its own estimate. The load ranged from 1.26 to 2.13.

| Scope | Pairs | Median CPU (ms) | CPU ratio (95% interval) | Median wall (ms) | Wall ratio (95% interval) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Own league round day | 60 | 686.63 → 670.70 | 0.9810 [0.9682, 0.9912] | 689.04 → 673.29 | 0.9854 [0.9723, 0.9940] |
| Own cup day | 12 | 247.04 → 247.17 | 0.9966 [0.9655, 1.0259] | 248.73 → 247.67 | 0.9943 [0.9676, 1.0227] |
| Other day at the runner's 5 ms cutoff | 161 | 21.65 → 21.84 | 1.0024 [0.9783, 1.0148] | 21.31 → 20.99 | 0.9970 [0.9874, 1.0081] |

The [parity receipt](parity.json) covers 300 fixture records, 108 watched responses with scripts and six settled worlds per observation mode. The fixture sample has 1,596 substitutions, 1,134 yellows, 21 dismissals, 36 extra-time matches and 18 shootouts. Eight watched scripts include a dismissal and 13 include extra time. The original matcher confirmed both marginals and zero conditional choices for 183,394 certificate invocations including 69,203 with unequal playing spells. Across all parity calls, the paths still consumed the same 1,089 turnover and 97 recovery conditional RNG draws. All four canonical hashes agree.

Retain the second variant. The aggregate and no-helper league intervals both lie below 1. The cup and other day intervals cross 1, and neither shows a measured offsetting CPU regression on this sample.
