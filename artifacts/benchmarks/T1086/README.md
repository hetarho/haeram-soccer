# T1086 — where the save after an owner decision spends its time, and one cut

Measured 261201 (KST; 2026-11-30 16:00–17:10 UTC) on ihaelam-ui-MacBookPro (Apple M1 Max, 10
cores, Node v26.8.1, Chromium 153.0.8010.12 headless as Playwright pins it), with other sessions
loading the host: 1-minute load 21–65 (each run's load is in its JSON). Wall-clock parts below
include time the process sat descheduled; the paired calls use CPU and wall side by side.

Tree: diff base f615c524d (T1079 landed in it). Worlds:

| label | world | rows in memory after create-game | text |
|---|---|---|---|
| 1930 | e2e start, seed `records-room-journey`, 석유 재벌, first affordable club | 2,483 | 9.5 MB |
| 1970 | the same start in the 1970 decade | 21,342 | 37.1 MB |
| 1980 | `scripts/save-db-bench.ts build takeover-1980` (seed perf-261027, ENG), v8 snapshot sha256 `38ea01c4dd11f510`, 39,594,145 bytes, kept outside Git | 23,467 | 42.6 MB |

Every run: manual mode, every responsibility delegated, match eve on, window opening off; a save
after each 다음 이벤트 stop, and at some stops a run of owner decisions (the ticket price, alternating
0.05/0.08), each saved at once (→SAVE-8).

## 1. The split in Node (`split.ts`, `split-{1930,1970,1980}.json`)

The worker host on a `node:sqlite` game database in memory; each part timed inside the saver's own
methods: row text (`rowsOf` → `worldToRows`), places (`stable`), the comparison with the last
commit (the rest of `write`), the SQLite write, and the cold moves (host save less row save).
Medians, ms (10 decision saves, 8 stop saves); 1930 and 1970 ran on the diff base's saver, 1980 on
the candidate of section 3 (its writes are the same, section 3):

| world (load) | save | wall | main-thread CPU | row text | comparison | `stable` | SQLite | cold moves | rows put | bytes put |
|---|---|---|---|---|---|---|---|---|---|---|
| 1930 (31) | decision | 76.5 | 24.3 | 62.2 | 1.8 | 1.1 | 0.1 | 1.9 | 6 | 4.1 KB |
| 1930 (31) | stop | 93.5 | 25.3 | 87.3 | 4.3 | 1.2 | 3.5 | 3.8 | 58 | 3.5 MB |
| 1970 (43) | decision | 1,633.5 | 223.6 | 963.6 | 318.5 | 148.9 | 0.5 | 106.6 | 6 | 5.1 KB |
| 1970 (43) | stop | 1,038.1 | 209.9 | 667.7 | 153.9 | 39.9 | 60.3 | 70.7 | 69 | 4.6 MB |
| 1980 (27) | decision | 196.9 | 94.3 | 130.3 | 16.4 | 4.7 | 0.1 | 18.5 | 6 | 4.2 KB |
| 1980 (27) | stop | 218.5 | 102.2 | 120.1 | 23.1 | 8.2 | 4.3 | 24.8 | 69 | 4.8 MB |

A decision writes 6 rows (ticket price, revision, receipts, calendar and the like), yet the save
encodes every row in memory to find them: row text is 66–85% of it, the comparison and `stable`
another 11–28% in the larger worlds, SQLite nothing. The 1970 walls are 7× their CPU: the process
was descheduled most of the time at load 43, so its wall parts are inflated alike.

Cold moves in the 1980 world: `coldPeopleIds` 5.3 ms and `coldPlayerRecordIds` 8.5 ms a save
(11,263 people and 11,646 player records in memory), both engine functions
(`person-careers.ts`, `player-records.ts`).

The repository's own drivers on the candidate, beside it: `scripts/perf/waits.ts --decade 1930
--steps 10` (`waits-1930.json`, load 27; hashes `ddf3e6bdf947f096` in memory, complete and reopened)
timed the two decision saves at 79.9 and 54.5 ms, the saver 51.2 and 52.8 ms of them, SQLite 0.12
and 0.14 ms, 6 rows each. `scripts/save-db-bench.ts measure takeover-1980` (`save-db-1980.json`,
3 runs, a `node:sqlite` file): the first save 415 ms (23,467 rows), a save of 7 rows after 14 days
132 ms, saves of 1,485 / 68 / 53 rows 256 / 191 / 235 ms, open 2.5 s, database 51.3 MB, export
6.9 MB.

## 2. The SQLite/OPFS part in Chromium (`opfs.ts`, `opfs/`, `opfs-{1930,1980}.json`)

`split.ts --capture` recorded every write the host's saver made (create-game, stop saves, decision
saves) as JSON lines (1930 sha256 `bdc607ffc8751a6d`, 45.7 MB; 1980 `4dd678238cc4cfee`, 103.5 MB;
outside Git). `opfs.ts` takes the clone-wide browser lock, serves `opfs/` with Vite and replays the writes
in the pinned Chromium through the game's own `openGamePool` → `gameDriver` → `sqlRecordStore` on
the OPFS SyncAccessHandle pool, three times on a fresh file. Two invocations (one per capture).

| world | write | n | median | max | Node in-memory SQLite (same writes) |
|---|---|---|---|---|---|
| 1930 | decision save, 6 rows ≈ 4 KB | 30 | 16.7 ms | 27.2 ms | 0.1 ms |
| 1930 | stop save, 3–11 MB | 24 | 317 ms | 1,534 ms | 3–13 ms |
| 1930 | create-game, 9.5 MB | 3 | 360 ms | 459 ms | 41 ms |
| 1980 | decision save, 6 rows ≈ 4 KB | 30 | 17.7 ms | 32.8 ms | 0.1 ms |
| 1980 | stop save, 0–18.5 MB | 24 | 564 ms | 4,084 ms | 4–60 ms |
| 1980 | create-game, 42.6 MB | 3 | 2,480 ms | 2,498 ms | — |

On OPFS a write costs about 17 ms however small, plus roughly 100–240 ms a MB and about 0.5 ms a
row. A decision save in the browser is therefore the full encoding (the Node CPU above; Chromium
runs the same V8) plus ~17 ms: OPFS is about 40% of it in 1930 and 15% in 1980. A stop save is the
other way round: OPFS 317–564 ms median against 25–100 ms of encoding. What a stop rewrites
(1980, one replay):

| stop save | MB | OPFS | largest rows |
|---|---|---|---|
| match day | 4.5–4.8 | 443–635 ms | `npcSeason` 1.4–1.6 MB, `fixtures` 1.2 MB, `recentResults` 1.0 MB, `clubs` 0.7 MB — one `world_field` row each |
| market/growth day | 6.0–6.1 | 1,453–1,458 ms | `squad` 148–257 rows (3.1–5.1 MB), cold-moved `person` rows (1,201) |
| both | 18.5 | 4,084 ms | `squad` 450 rows (8.9 MB), `person` 1,466 rows (4.5 MB), the match-day blobs |

So the 6–7 s of CI save time after a stop (`done/T1038.fix-ci.md`) is most likely the stop's own
OPFS write of these megabytes on a slower runner, not the decision save that follows it.

## 3. The cut (kept) — `rowSaver.ts`, `worldRows.ts`

`RowSaver` found every row by a key concatenated per row (`` `${table}\u0000${key}` ``) three times
a save — in `stable`, in `write`'s comparison and in its `current`/`cooled`/`removed` sets — and
`worldToRows` built a key/value pair array per record with `Object.entries`. Now the saver keeps
its committed rows, cold marks and per-save sets in one map per table keyed by the record's own
key, and `worldToRows` walks `Object.keys`. What is compared and written is unchanged: every row
is still encoded and compared with the last commit's text; only the bookkeeping around it moved.

Paired A/B (`pair.ts`, `summary.ts`, `pair-1930/`, `pair-1930b/`, `pair-1980/`): in each process the
host plays the career while the baseline saver (the diff base's `rowSaver.ts`, `worldRows.ts`,
`saveSchema.ts` copied four directories below the root so they share this tree's contracts) and
the candidate save the same world after every stop and decision, alternating which goes first,
each into its own `node:sqlite` database; the host's cold moves are marked on both and applied once
both committed, and pending deletions are put back for the second saver. Per process the median
log-ratio, over 8 processes a trimmed mean with a 95% bootstrap (`scripts/perf/stats.ts`), the
first side alternating across processes.

| world | pairs (decision / stop) | decision wall | decision CPU | stop wall | stop CPU | writes | databases |
|---|---|---|---|---|---|---|---|
| 1980 (load 22–37) | 144 / 72 | 0.865 [0.826, 0.913] faster | 0.872 [0.854, 0.892] faster | 0.926 [0.874, 0.989] faster | 0.917 [0.894, 0.941] faster | 0 mismatches | identical |
| 1930 (load 36–57, `pair-1930/`) | 144 / 72 | 0.867 [0.703, 1.066] no difference | 0.927 [0.904, 0.951] faster | 0.933 [0.846, 1.067] no difference | 0.986 [0.969, 1.018] no difference | 0 mismatches | identical |
| 1930 (load 19–23, `pair-1930b/`) | 144 / 72 | 0.929 [0.810, 1.061] no difference | 0.912 [0.886, 0.943] faster | 0.974 [0.891, 1.075] no difference | 0.978 [0.961, 1.003] no difference | 0 mismatches | identical |

Baseline → candidate medians: 1980 decision CPU 94.9 → 83.6 ms, stop 151.9 → 140.6 ms; 1930
decision 21.9 → 20.1 ms and 20.7 → 18.8 ms. The variant is kept: its primary measure, the paired
elapsed save (→ARCH-34), is faster beyond the noise in the late-era world, where the bookkeeping
grows with the rows; in 1930 (a 20 ms save) the CPU gain is beyond the noise and the wall gain is
not claimed. Every write compared equal row by row (table, key, seq, cold, data,
deletions, metadata), and at the end both databases' rows, cold ones included, hashed equal per
table and the same across processes.

## 4. What was not cut, and what would make it safe

- Skipping the encoding of unchanged records stays unsafe here: the engine changes squads, people,
  the season and `playerRecords` in place (T1065), so neither identity nor a host-side list of
  fields a command touches proves a record unchanged (T1061's skip landed stale rows; the two
  cases are pinned in `host.saveRows.test.ts`), and a complete check costs what the encoding costs
  (T1065). Not attempted again. Safe needs per-record change marks at the engine's write sites,
  checked by a parity mode running the full comparison beside it — engine work outside these
  touches.
- The browser's stop saves are bound by OPFS bytes: one-row `world_field` blobs (`npcSeason`,
  `fixtures`, `recentResults`, `clubs`, 4.4 MB together in 1980) are rewritten every match day.
  Splitting them into record families (fixtures by id, the NPC season and recent results by club)
  would write only a round's records; that changes the database layout and its schema version
  (→SAVE-1/2, `saveSchema.ts`), a planning decision. The SQLite page size and journal settings on
  the SAH pool were not measured (durability settings, outside these touches).
- Cold moves (`coldPeopleIds`, `coldPlayerRecordIds`, 14 ms a 1980 save) run on every save,
  including a decision's, which moves nothing; their cost is in the engine functions.

## Files

- `split.ts` — the Node split and the write capture (`--capture`).
- `opfs.ts`, `opfs/` — the Chromium OPFS replay. Its local helper `browser-lock.ts` uses
  `<git-common-dir>/haeram/e2e-lock` across worktrees. CI and `E2E_LOCK=off` skip the lock.
- `pair.ts`, `summary.ts` — the paired saver A/B and its call.
- `split-*.json`, `opfs-*.json`, `pair-*/run-*.json`, `pair-*/summary.json`, `waits-1930.json`,
  `save-db-1980.json` — the runs.
