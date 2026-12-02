# T1158 final match-day settlement

The source is `18a2ae56918365a428212e7088825c06c42f8dcd`, Git tree
`a6a634e7e0f235974e236e82eafaf0a6f272c7c0`. The engine and waits sources match the T1157
baseline `46c559efa034678ed5b9be530e5151e4296b4e2e`. Both checkpoints use seed
`perf-261027` and select `ENG:0:0:15`.

| Input | SHA-256 or Git tree |
| --- | --- |
| 1950 checkpoint | `b349a9b59b5e29cbfeed2d9849e5688073752a7cc8a79062078ab6c9ecb507a3` |
| 2000 checkpoint | `bfb2dbf95f27aabe23f556308f3ba1a5f865ff81617fe734aca2f9a3cba94874` |
| pnpm lock | `a87391a20ae0188dfd50786c13f3b1c4b097cc628eb04718aad1d2c0f38570c8` |
| Catalog data Git tree | `5d8cd84408b05ca6182e2fa2c0238cb7158fc12e` |
| `season.ts` | `dd649624910ee83d8cfae9d2bb0c1ac6dd56a4471d39fc729853e4bb378af7b6` |
| `round-jobs.ts`, baseline | `65fbf9e24211b97479c56fcce086b92f31f2bb3fc847e86d1c52f624025e0615` |
| `round-jobs.ts`, candidate | `f6a086bdd0abb085b933519227e3fa612f4d32a4b2cf6a9cd0a0bda2ba2949ec` |
| [Roster map patch](roster-map.diff) | `29a0bc68a69732c23babff740a7efc98ce34124994a65f5540ffb6175362559b` |
| `waits.ts`, pinned source | `a959cd34097954d57c8ba145aeb53591de92f37bf84fe91047a7980bd90f4bbd` |
| `waits-pair.ts`, pinned source | `4ff959f1751d3d9d04a8fddec76b7c1d5f823793e9604ea18abeef989a92d943` |
| [Phase instrumentation](instrument.py) | `833944e80115df0fda8fa7307810ffa0d973302f8a85a5a4b6fa1a20a8f126a7` |
| [Watch and fallback driver adapter](parity.py) | `c9d5c780df932d503e61c4844febefa74fd65073545342499910676dc6c32084` |

Use Node 24.22.1 and pnpm 10.34.6. Extract disposable copies of the pinned source using
`git archive`, with the same prepared `node_modules` linked into each. Name the copies
`base`, `candidate`, `trace` and `trace_candidate`. Apply [roster-map.diff](roster-map.diff)
to both candidate trees. The patch replaces the per-roster allocation of key-value pairs and
the array that holds them with direct inserts into the same ID map. It uses the same club and
roster lookup, preserves last-wins duplicate handling and does no work before helper dispatch.
The roster checks and fallback stay ahead of the ordered recording loop.

Use the T1157 [checkpoint recipe](../T1157/checkpoint.py) to generate the two checkpoints
once from the pinned source. Patch the `base` waits driver with that script. For the trace
trees apply [instrument.py](instrument.py) before patching their waits drivers for checkpoints.
Use distinct paths in a temporary receipts directory.

```sh
T1157_READ_CHECKPOINT="$checkpoint_1950" taskset -c 0-3 node --import tsx "$base/scripts/perf/waits-pair.ts" --base "$base" --candidate "$candidate" --decade 1950 --seed perf-261027 --helpers 2 --rounds 8 --steps 16 --out "$receipts/waits-1950"
T1157_READ_CHECKPOINT="$checkpoint_2000" taskset -c 6-11 node --import tsx "$base/scripts/perf/waits-pair.ts" --base "$base" --candidate "$candidate" --decade 2000 --seed perf-261027 --helpers 3 --rounds 8 --steps 16 --out "$receipts/waits-2000"
```

The primary interval is for warmed host requests with helper posts, including structured
cloning of the reply. Report requests dispatching the initial full snapshot separately. The
runner alternates which source runs first, computes the per-process median log-ratio and
bootstraps the trimmed mean as in ARCH-34. A serial control matches the canonical world,
every terminal reply and the reopened records against both helper paths.

## Phase and parity commands

For the normal traces, run the 1950 workload on `trace` and `trace_candidate` (26 steps),
and run the 2000 workload on `trace` (26 steps). The example shows the 1950 source run.
Run the 2000 trace on cores 6–11 with three helpers and its own checkpoint. The trace measures
delivery of the last usable remote answer and the pool boundary independently, so engine-share
time past the last remote delivery does not count as rejoin or recording.

```sh
T1157_READ_CHECKPOINT="$checkpoint_1950" taskset -c 0-3 node --import tsx "$trace/scripts/perf/waits.ts" --tree "$trace" --decade 1950 --seed perf-261027 --helpers 2 --steps 26 --out "$receipts/base-1950.json"
```

The synthetic catch-up workload defers the due midweek competition calls on days 32–34, so
the existing league-round path catches up on day 35. Run it on `trace` with two helpers and
again with zero helpers for 16 steps. It measures the actual catch-up branch under deliberate
schedule debt. The normal runs sample competition days separately.

```sh
T1158_DEFER_TIES_FROM_DAY=32 T1157_READ_CHECKPOINT="$checkpoint_1950" taskset -c 0-3 node --import tsx "$trace/scripts/perf/waits.ts" --tree "$trace" --decade 1950 --seed perf-261027 --helpers 2 --steps 16 --out "$receipts/catch-up.json"
```

Apply [parity.py](parity.py) to the `trace` tree after the checkpoint adapter. That writes
`scripts/perf/waits-parity.ts` beside the timing driver. It watches the first own league
match, compares the emitted script and verifies the shot map and tactical report after reopening.
With fault injection on, it drops one job, gives a second job an unknown roster ID and gives
a third job a mismatched fixture ID on day 14. On day 21 it drops the entire result batch.
The unchanged fallback computes those fixtures before recording. Run the driver for eight
steps in this order: serial baseline, healthy candidate, faulty baseline, faulty candidate.
Use cores 0–3 throughout. The example shows the faulty candidate.

```sh
T1158_FALLBACK=1 T1157_READ_CHECKPOINT="$checkpoint_1950" taskset -c 0-3 node --import tsx "$trace/scripts/perf/waits-parity.ts" --tree "$trace_candidate" --decade 1950 --seed perf-261027 --helpers 2 --steps 8 --out "$receipts/parity-candidate-faulty.json"
```

Pass all nine files in the order below to [summarize.mjs](summarize.mjs). It checks the
calendar and fixture write order against the serial paths, validates job order in healthy
traces, and checks how many rosters rejoined in the fault probes. It also compares all
terminal replies, canonical engine state and reopened facts. Keep the compact output in
`phases.json` and the larger traced payloads in the temporary receipt directory.

```sh
node --import tsx artifacts/benchmarks/T1158/summarize.mjs "$receipts/base-1950.json" "$receipts/base-2000.json" "$receipts/catch-up.json" "$receipts/catch-up-serial.json" "$receipts/candidate-1950.json" "$receipts/parity-serial.json" "$receipts/parity-candidate-healthy.json" "$receipts/parity-base-faulty.json" "$receipts/parity-candidate-faulty.json"
python3 artifacts/benchmarks/T1158/seal-waits.py "$receipts/waits-1950"
python3 artifacts/benchmarks/T1158/seal-waits.py "$receipts/waits-2000"
```

The bundled direct engine comparison uses the T1155 [label patch](../T1155/label-helper-pair.py)
on the disposable `base` runner's `helper-pair.mjs`. It measures main-thread CPU and elapsed
time on a seeded 1950 career. The host's visible-reply wait remains the primary decision measure.

```sh
taskset -c 4-7 node --import tsx "$base/scripts/perf/helpers.mjs" --base "$base" --cand "$candidate" --procs 4 --days 35 --warm 0 --seed perf-261027 --json "$receipts/engine-1950.json"
node --import tsx artifacts/benchmarks/T1155/summarize-helpers.mjs "$receipts/engine-1950.json"
```

## Player-facing wait comparison

All timings came from the 12-vCPU Intel Xeon Silver 4214 host. The 1950 pairs used two
helpers on cores 0–3 at a one-minute load of 0.81–2.76. The 2000 pairs used three helpers
on cores 6–11 at 1.69–2.40. Eight process pairs completed for each era. The synthetic
catch-up trace overlapped the end of the 2000 serial parity control on separate cores,
after the paired timing runs had finished.

| Workload | Matched requests | Candidate/baseline, 95% interval | Raw reply median, ms | First helper post median, ms |
| --- | ---: | --- | --- | --- |
| 1950 cold | 8 | 1.0208 [0.9795, 1.0653] | 1,699 → 1,750 | 312 → 306 |
| 1950 warm | 56 | 1.0382 [0.9976, 1.0715] | 720 → 763 | 115 → 123 |
| 2000 cold | 8 | 1.0777 [0.9161, 1.2036] | 1,947 → 2,073 | 341 → 352 |
| 2000 warm | 48 | 0.9817 [0.9452, 1.0281] | 1,123 → 1,074 | 131 → 139 |

The roster-map change was declined. Both warm intervals include 1. First-post measurements
varied between the sides even though this patch starts after dispatch. The timing includes
the host reply and its structured clone, with in-memory SQLite on the host. Chromium
transport, rendering and OPFS timing are outside the measurement.

Every run's 59 terminal reply hashes and its live, canonical memory and reopened fact
hashes matched the corresponding serial control. The common world hashes were
`27d68d751de48dc1` in [1950](waits-1950.json) and `e03d6102f6ddfcc5` in
[2000](waits-2000.json). The receipts contain every measured helper request pair, process
load, first-post sample and raw report digest.

## Serial tail measurements

Phase medians below use one traced pass per workload. Round settlement includes the
market refresh and competition columns. Ordered recording includes full-record validation,
and the last-reply clock includes the completion microtask and any remaining engine share.
Individual phase medians may come from different days.

| Workload | Helper days | Roster rejoin | Ordered recording (validation) | Round settlement (market refresh) | `clubDay` | Last reply through `clubDay` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1950 warm, ordinary | 9 | 4.65 ms | 36.72 (11.27) ms | 15.99 ms | 1.38 ms | 53.37 ms |
| 1950 market refresh | 2 | 2.75 ms | 19.55 (6.35) ms | 138.86 (133.02) ms | 5.26 ms | 166.56 ms |
| 2000 warm, ordinary | 7 | 5.96 ms | 46.55 (17.41) ms | 11.10 ms | 100.39 ms | 161.60 ms |
| 2000 market refresh | 2 | 3.90 ms | 28.41 (10.56) ms | 338.61 (318.74) ms | 123.78 ms | 494.87 ms |
| 1950 synthetic catch-up | 1 | 5.17 ms | 32.47 (10.48) ms | 343.92 ms | 1.03 ms | 382.83 ms |

The 2000 market-refresh phase spent 133 ms in coaching-market progression and manager
qualification, 88 ms refreshing other market pools, 68 ms in NPC growth and 30 ms drawing
the shortlist. The 1950 phase spent 25, 40, 48 and 20 ms in the same respective parts.
`dailyStaff` cost 99–117 ms on the early warmed 2000 league days sampled between days 14
and 56, then about 0.03 ms on days 63–77. Day 21 also had 130 ms in `dailyMarket`.

The ordinary traces produced no league-day cup or European matches. A normal domestic cup
day settled 64 or 131 ties in 339–682 ms across the two workloads. Two modern midweek
European days settled 48 fixtures apiece in 251–254 ms. The synthetic league-day catch-up
settled its 64 overdue cup matches after the 225 league fixtures, spending 335.91 ms in
domestic cup processing. Its ordered fixture writes, calendar and reopened facts agreed
with serial play (`f84d8c9fa14950a7`).

The candidate's 1950 trace gave 5.34 ms median rejoin and 59.83 ms from the last reply
through the ordinary warm day, compared with 4.65 and 53.37 ms for the baseline. Run-end
loads were 4.50 and 3.35, respectively. The phase trace describes the tail and the paired
waits determine the verdict. The direct engine comparison also stayed inconclusive. On four
alternating processes at load 4.16–4.48, warmed main-thread CPU was ×0.9941 [0.9361, 1.0558]
and elapsed was ×0.9996 [0.9623, 1.0243]. The matching full engine hash and bundle digests
are in [engine-1950.json](engine-1950.json).

## Fallback and watched match parity

The serial baseline, healthy candidate and both fault-injected runs matched all 31
terminal replies, fixture write order, clock order and the complete canonical and reopened
world hash `8198254590c06eb2`. In both fault-injected runs the engine recomputed exactly
three fixtures on day 14 and all 217 other fixtures on day 21. The watched
fixture was `1950:ENG:0:0:0:3` on day 7. Its script SHA-256 was
`5683895dc4f2fef16e3525d9dae21285df21eef82d60750999975324499ea9da` and its material
SHA-256 was `491b6e43a39ec135147ec0ec025969ae331cd2b6606586791c106136e8fcdee5` both before
and after reopening. [The phase receipt](phases.json) records the exact rejected fixture IDs
and the per-run hashes.

Run-end load across the phase and parity processes was 2.35–4.50. The corrected 2000
trace and direct-engine diagnostic ran on separate cores from the 1950 diagnostics. The
first scratch deferral skipped day 32 only and the daily competition step caught up on
day 33. The retained catch-up receipt uses the three-day deferral above.
