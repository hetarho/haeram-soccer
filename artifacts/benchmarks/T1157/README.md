# T1157 fixture helper allocation

The baseline is `46c559efa034678ed5b9be530e5151e4296b4e2e`, after T1155 and T1156.
The pnpm lock SHA-256 is `a87391a20ae0188dfd50786c13f3b1c4b097cc628eb04718aad1d2c0f38570c8`.
The catalog data Git tree is `5d8cd84408b05ca6182e2fa2c0238cb7158fc12e`.
The only allocation variant is [engine-share.diff](engine-share.diff). It shifts up to one
job per 20 to the engine after its own fixture, preserving contiguous shares, ascending job
indexes and each receiver's minimum of one job. Patch SHA-256
`6f46a76431bf8816b41650b6af10191ec376d716c8805026c0550f64370de84f`.
The baseline and patched pool source SHA-256 are
`546f434eeec3e208a74f27962d9adc5bda56a21557e52cc032df8b8034d8497d` and
`e64afa18658134adb3b27acb24bc45fe847dbcc4a854e99841a6d92110837fb2`.

Use the baseline's Node 24.22.1 and pnpm 10.34.6 installation. Extract four disposable
copies of the baseline with `git archive` and link the same prepared `node_modules` to
each. Call these copies `base`, `candidate`, `trace_base` and `trace_candidate`. Apply
the allocation patch to the two candidate trees. For 1950, the waits driver lives at the
pinned baseline and loads the indicated source. For 2000, apply [checkpoint.py](checkpoint.py)
to the disposable `base` driver's waits script and generate the takeover once, outside the
paired processes. The saved input holds the selected club and its actual history from the
same seeded takeover path. Each rep reads the same checkpoint into a fresh host and creates,
saves and reopens its own in-memory SQLite database.

```sh
taskset -c 0-3 node --import tsx scripts/perf/waits-pair.ts --base "$base" --candidate "$candidate" --decade 1950 --seed perf-261027 --helpers 2 --rounds 8 --steps 16 --out "$receipts/1950"
python3 artifacts/benchmarks/T1157/checkpoint.py "$base"
T1157_WRITE_CHECKPOINT="$checkpoint_2000" taskset -c 6-11 node --import tsx "$base/scripts/perf/waits.ts" --tree "$base" --decade 2000 --seed perf-261027 --helpers 0
T1157_READ_CHECKPOINT="$checkpoint_2000" taskset -c 6-11 node --import tsx "$base/scripts/perf/waits-pair.ts" --base "$base" --candidate "$candidate" --decade 2000 --seed perf-261027 --helpers 3 --rounds 8 --steps 16 --out "$receipts/2000"
```

The two eras use matched inputs within each comparison. The two-helper and three-helper
configurations match the existing client policy for four and six cores, respectively. The
workload advances the takeover through real league days, saves after each stop and reopens
the save. Both takeovers select `ENG:0:0:15`. The benchmark uses the host's actual helper pool
and real Node fixture workers.
Discard both sides of a pair if a helper falls back. The runner checks all terminal replies,
canonical live facts and reopened records against a serial control. The request-to-reply
clock includes reply preparation and structured clone. Report the first snapshot separately
from requests using deltas. Queue and transport in Chromium, rendering and OPFS are outside
the measurement.

The 2000 input SHA-256 is
`bfb2dbf95f27aabe23f556308f3ba1a5f865ff81617fe734aca2f9a3cba94874`.

| Host request | Paired requests | Candidate/baseline, 95% interval | Raw elapsed medians |
| --- | ---: | --- | --- |
| 1950, two helpers, cold | 8 | 1.0024 [0.8928, 1.1526] | 1,834 → 1,782 ms |
| 1950, two helpers, warm | 56 | 0.9709 [0.8978, 1.0433] | 854 → 863 ms |
| 2000, three helpers, cold | 8 | 0.9673 [0.8951, 1.0978] | 2,081 → 2,023 ms |
| 2000, three helpers, warm | 48 | 1.0141 [0.9561, 1.0984] | 1,131 → 1,214 ms |

Each era completed eight pairs and a serial control. One-minute loads at the start of
each side were 0.86–5.11 in [1950](waits-1950.json) and 2.55–3.65 in [2000](waits-2000.json).
All 59 terminal replies per process, live canonical facts and reopened facts matched the
serial control. The receipts keep the matched timings, raw report digests and parity hashes.
Both warm intervals include 1, and the three-helper run had a higher warm median.
The allocation change was discarded.

## Phase clocks and order

Apply [instrument.py](instrument.py) to each trace tree and [checkpoint.py](checkpoint.py)
afterwards to the waits driver in `trace_base`. Generate the 1950 checkpoint with the same
command used for 2000, with `--decade 1950` and output `checkpoint_1950`. For each era,
run the same trace driver against `trace_base` and `trace_candidate` with that era's helper
count and against `trace_base` with no helpers. Keep the same seed, checkpoint and 16 steps.

```sh
python3 artifacts/benchmarks/T1157/instrument.py "$trace_base"
python3 artifacts/benchmarks/T1157/instrument.py "$trace_candidate"
python3 artifacts/benchmarks/T1157/checkpoint.py "$trace_base"
T1157_READ_CHECKPOINT="$checkpoint" taskset -c "$cores" node --import tsx "$trace_base/scripts/perf/waits.ts" --tree "$tree" --decade "$decade" --seed perf-261027 --steps 16 --helpers "$helpers" --out "$trace_file"
node --import tsx artifacts/benchmarks/T1157/summarize.mjs "$base_trace_file" "$candidate_trace_file" "$serial_trace_file"
```

The trace adds the worker's receipt, decode, compute and send times to the same real reply.
Submission to receipt includes message clone and worker scheduling. Delivery includes the
reply's post/clone and main-thread callback scheduling, which can overlap engine computation.
The summary checks each round's actual commit order against the scheduled order and the
serial run. It checks every returned job ID in indexed order and confirms all results rejoin
before settlement. Phase clocks describe where time moves. The uninstrumented paired elapsed
interval is the decision metric.

On this Xeon Silver 4214 host the 1950 diagnostic used CPUs 4–7, two helpers and one
complete 16-step pass per side. End-of-run one-minute loads were 3.67–4.11.
Typical counts moved from 74/75/75 to
69/69/86, with the engine last. Across seven warm fixture days the median time from the
engine share finishing to the last worker reply being ready fell from 47 to 26 ms.
The median to settlement start fell from 55 to 41 ms, while reply delivery rose
from 15/12 to 44/50 ms per port. All 59 replies, job order, fixture commit order and
reopened facts agreed with serial play. The [phase receipt](phase-1950.json) includes the
cold snapshot clocks, per-port medians, times for the own match and join, and hashes.
The SHA-256 of the 1950 diagnostic input is
`b349a9b59b5e29cbfeed2d9849e5688073752a7cc8a79062078ab6c9ecb507a3`.

The 2000 diagnostic used CPUs 6–11 and three helpers, with one pass per side.
End-of-run one-minute loads were 2.85–3.84. Typical counts moved from 56/56/56/56 to
52/52/53/67. The warm local share went from 268 to 368 ms, and the median time from
local completion to settlement started at 60 ms and moved to 56 ms. Warm settlement
itself remained about 260 ms. The [phase receipt](phase-2000.json) shows one cold and
six warm days, with all returned jobs rejoined and all 59 terminal replies, actual commit
order and reopened facts equal to the serial run.

## Direct engine diagnostic

Apply the T1155 [helper-pair labeling recipe](../T1155/label-helper-pair.py) to the disposable
`base` runner. It distinguishes real snapshot and delta posts from days with no helper post.
This diagnostic starts a synthetic funded 1950 ENG career and bundles both sides with the
same settings. It provides engine CPU and elapsed context beside the host's primary waits.

```sh
python3 artifacts/benchmarks/T1155/label-helper-pair.py "$base/scripts/perf/helper-pair.mjs"
taskset -c 4-7 node --import tsx "$base/scripts/perf/helpers.mjs" --base "$base" --cand "$candidate" --procs 4 --days 35 --warm 0 --seed perf-261027 --json "$engine_receipt"
node --import tsx artifacts/benchmarks/T1155/summarize-helpers.mjs "$engine_receipt"
```

Four paired processes at load 3.56–4.94 gave warm engine elapsed ×0.974 [0.945, 1.009]
and main-thread CPU ×1.044 [1.008, 1.085] over 16 delta pairs. Cold elapsed was
×1.021 [0.903, 1.154] over four snapshot pairs. All final canonical worlds matched.
The [receipt](engine-1950.json) includes the bundle hashes and the raw output digest.
