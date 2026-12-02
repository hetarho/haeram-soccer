# T1155 fixture helper dispatch measurements

The reference tree is `50521041caa4ec90fe1c1adc1f18a2a2f07ec4d1`. Use its pinned lockfile and
toolchain for both sides. The experimental patches are cumulative. Apply
[`projection-reuse.diff`](projection-reuse.diff) to test direct person-field assignment and reuse
of the people roster context after exact ordered row comparison. Add
[`snapshot-reuse.diff`](snapshot-reuse.diff) to test assembling a lazy snapshot from the exact
row fingerprints the writer already has. Then add
[`lazy-squad-profiles.diff`](lazy-squad-profiles.diff) to compare squad profiles and attribute
columns only when a warm squad changes. This derives the prior columns from the immutable row
text when no prior column fingerprint is cached. Every candidate keeps all match-read fields.

## Request to reply

Extract the reference and candidate into separate disposable directories. Link the same
prepared `node_modules` into both directories. Use the same waits driver on both sides.
[`waits.diff`](waits.diff) preserves the first driver and pairing changes as measured.
[`waits-final.diff`](waits-final.diff) also checks that each live world matches its own reopened
facts and records the per-request helper state when fallback occurs.

```sh
node --import tsx scripts/perf/waits-pair.ts --base "$reference" --candidate "$variant" --helpers 2 --rounds 8 --steps 10 --out "$receipts"
```

Each process starts a fresh 1930 career with seed `records-room-journey`, advances through
match-eve stops and one-day match steps, saves to Node's in-memory SQLite driver and closes and
reopens the game. Two real Node fixture workers use the normal `HelperPool` and `serve` code.
Report the first request posting a snapshot apart from requests posting deltas. Elapsed time runs
through host reply preparation and the reply's structured clone. The serial control repeats the
same requests with zero fixture workers. Compare every terminal reply hash, live canonical facts
and reopened facts. Browser transport, rendering and OPFS timings are outside this recipe.

## Dispatch phases

Apply the waits patch to a disposable tree before applying [`instrument.py`](instrument.py).
Run the waits driver from that tree to share its phase labels with the main host-side thread.
Worker threads run the same helper separately. Instrument both sides in the same way and keep
these observations apart from the primary paired timings.

```sh
python3 artifacts/benchmarks/T1155/instrument.py "$trace_tree"
node --import tsx "$trace_tree/scripts/perf/waits.ts" --tree "$trace_tree" --helpers 2 --steps 10 --out "$trace_receipt"
```

The raw rows carry `readCopy`, `rowFingerprints`, `rosterContext`, `squadProfiles`,
`patchAssembly`, `patchStringify` or `snapshotStringify`, and `firstHelperPost`. The first
post clock includes the portion of the request before `readCopy`. `helperTransport` sums the
synchronous posting time for both ports. The phases can be reused for F2 before measuring
helper computation, engine share and final settlement.

## Engine and real worker clocks

Apply `instrument.py` to each disposable source tree to collect the phase medians. Use a separate
disposable copy of `scripts/perf/` at the reference revision, with the same
prepared dependencies. Label actual dispatches in `helper-pair.mjs` by applying
[`label-helper-pair.py`](label-helper-pair.py) to the disposable copy. This leaves the shared
workload, pairing order and worker setup in `helpers.mjs` and `helper-pair.mjs` intact.

```sh
python3 artifacts/benchmarks/T1155/label-helper-pair.py "$engine_recipe/scripts/perf/helper-pair.mjs"
node --import tsx "$engine_recipe/scripts/perf/helpers.mjs" --base "$reference" --cand "$variant" --procs "$processes" --days "$days" --warm 0 --json "$engine_receipt"
node --import tsx artifacts/benchmarks/T1155/summarize-helpers.mjs "$engine_receipt"
```

The engine screen uses the helper harness's synthetic funded 1950 ENG career with seed
`perf-261027`. The per-process main-thread CPU ratios are primary for this engine screen and
its elapsed ratios are reported beside them. The waits screen uses request elapsed as primary.
Both summarize per-pair log ratios with process medians and the ARCH-34 bootstrap.

## Projection reuse

The Xeon Silver 4214 host had 12 vCPUs, Node 24.22.1 and pnpm 10.34.6. The
[`source.json`](source.json) manifest pins the lockfile and measured patches. The first
[`host-projection`](host-projection/) run recorded three complete pairs of eight planned.
One-minute load was 22.9–38.8 when the paired sides started. The fourth baseline fell back
on the first match day near load 45. Both sides of that incomplete pair were excluded before
intervals were computed. All 39 terminal replies of each valid run matched its pair and the serial
control. The live and reopened hashes were both `8323c8c4af244806`.

| Workload | Samples | Primary candidate/baseline, 95% interval | Median baseline → candidate elapsed |
| --- | ---: | --- | ---: |
| 1930 host cold request | 3 | 1.055 [0.949, 1.149] | 6,355 → 6,532 ms |
| 1930 host warm request | 12 | 1.039 [0.916, 1.313] | 3,302 → 3,574 ms |
| 1950 cold engine day | 6 | main CPU 0.930 [0.878, 0.985] | 5,892 → 5,495 ms |
| 1950 warm engine day | 18 | main CPU 0.961 [0.896, 1.007] | 2,568 → 2,392 ms |

The [instrumented engine pairs](engine-projection.json) ran for 29 days in each of six paired
processes at one-minute load 34.4–46.3.
Their elapsed intervals were cold 0.976 [0.904, 1.052] and warm 0.915 [0.863, 0.955].
All worlds matched at `fb5c908c73eb4b15317c8cd991ccb41ee62a20da2d10954064c4b7eb8100dd44`.
The phase medians and bundle hashes are in the [engine summary](engine-projection-summary.json)
and raw receipt. In the warm phase the people context fell from 24.1 to 10.2 ms and first
post moved from 325 to 301 ms. In the cold phase snapshot serialization cost 209–239 ms,
and first post took 653–824 ms. Neither host interval from the interrupted attempt cleared 1.

The [recovery run](host-projection-repeat/) used four complete pairs at one-minute load
3.6–4.3. Cold host elapsed was 0.938 [0.886, 0.979] with the median moving from 1,407 to
1,354 ms. The first cold post moved from 230 to 221 ms. Warm elapsed was
1.020 [0.948, 1.098] with the median moving from 679 to 710 ms. Warm first post moved from
115 to 110 ms. All 39 terminal replies per run and canonical live and reopened facts
again matched the serial control. The retained projection change cleared the cold host
interval and had no resolved warm elapsed change.

## Snapshot reuse

The [first six pairs](host-snapshot/) ran with one-minute load falling from 33.5 to 12.4.
The [eight-pair repeat](host-snapshot-repeat/) ran at 4.8–11.2. Each run used the same
inputs and two worker ports on each measured side. All matched replies and live and reopened
facts also matched the serial control.

| 1930 host | Cold candidate/baseline, 95% interval | Warm candidate/baseline, 95% interval |
| --- | ---: | ---: |
| First six pairs | 0.943 [0.784, 1.146] | 0.911 [0.775, 1.036] |
| Eight-pair repeat | 0.942 [0.672, 1.034] | 1.011 [0.696, 1.177] |

Both host runs leave the request-to-reply gain unresolved. The repeat had 8 cold and 32 warm
samples, with median elapsed 1,485 → 1,384 ms cold and 790 → 769 ms warm. Cold time to first
post fell from 226 to 149 ms, while the combined synchronous cost of the two posts rose from
12 to 28 ms. Warm time to first post moved from 115 to 119 ms.

## Lazy squad profiles

[Six host pairs](host-lazy/) at one-minute load 14.3–22.8 gave cold elapsed
0.929 [0.650, 1.188] and warm elapsed 1.008 [0.728, 1.254]. All replies and live and reopened
facts matched both the baseline and serial control. Cold first post moved from 333 to 147 ms.
The two posts' synchronous transport cost rose from 22 to 43 ms and warm first post rose from
163 to 208 ms.

The [snapshot-reuse](engine-snapshot-summary.json) and [lazy-profile](engine-lazy-summary.json)
engine diagnostics each used 36 days in three paired processes. This includes a league round
after the first growth settlement. Their baseline and candidate worlds matched at
`a44e05e66531e6d7c510af33f243a771a981051d128f1cb972dd2fd1dc8ad246`.

| 1950 engine diagnostic | One-minute load | Cold main CPU ratio, 95% interval | Warm main CPU ratio, 95% interval |
| --- | ---: | ---: | ---: |
| Snapshot reuse | 4.9–6.1 | 0.924 [0.852, 1.071] | 0.971 [0.938, 1.007] |
| Lazy profiles | 6.5–10.1 | 0.773 [0.760, 0.786] | 1.013 [1.007, 1.022] |

Snapshot reuse cut cold snapshot serialization from 58 to 14 ms and first post from 181 to
150 ms in its engine diagnostic. Lazy profiles additionally cut cold secondary fingerprints
from 52 to less than 1 ms, and first post from 181 to 85 ms. On warm rounds it moved squad
profile work from 19 to 46 ms and first post from 121 to 131 ms. Its cold engine elapsed
improved to 0.865 [0.808, 0.913], while warm elapsed was 1.003 [0.993, 1.008]. The three-process
engine results describe phase costs. The host's request intervals still include 1.
The snapshot-reuse and lazy-profile changes were discarded. Lazy profiles also moved
some cost into subsequent warm rounds.
