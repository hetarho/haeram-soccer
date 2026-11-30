# Stored automatic day waits, 2026-11-30

T1106 compares the recruitment look against `5e01a070f681576c60d853fe5638fdc48f4717ba`. T1107 compares the season close against T1106's implementation commit `a802bfafc74601129a3bef3f79c9acd0d32a038e`. Both worker builds use the same catalog, engine version and save bytes within each pair. Alternate execution order, run the same commands in both builds, and use the fixed-seed bootstrap in `scripts/perf/stats.ts` on each pair's median log time ratio as in `scripts/perf/waits-pair.ts`.

## Input generation

The first-season inputs come from the 0.8.28 tree at `9b3fc1ed9`. Create `careerWorld({ country: 'ENG', seed: 'perf-261027' })` with automatic progression and both observations disabled. Encode and export with `saveFileOf` from `tests/fixtures/save-file.ts` on 1 August 1950 and again after applying unobserved `advanceDays(w, 1, undefined, false)` until `currentDay(w) === SEASON_END_DAY - 4`. The second file opens on 15 June 1951.

The long input starts at the ENG takeover produced by `pnpm exec tsx scripts/save-db-bench.ts build takeover-1980 --out .tmp/takeover-1980.bin`. Use the T1106 tree with Node 24.22.1, deserialize the V8 snapshot, set automatic mode, both observations off and synthetic club cash to `99999999999`. Advance the engine in blocks of at most 31 days to `SEASON_END_DAY - 4`, acknowledging any critical stop before continuing. Save with `saveMovingCold(w, new RowSaver(sqlRecordStore(nodeSqliteDriver())))` on a fresh database and encode the serialized database with `encodeSaveFile(saveMetaOf(store.meta()), driver.serialize())`. The file opens on 15 June 1981 with 49,575 cold person rows and 34 cold player-record rows.

| Input | Portable SHA-256 |
| --- | --- |
| First-season start (0.8.28) | `bf56d99467e772cef27a9aee46dff5cbea21eee75a2a6a4753cd64c5d4e59b34` |
| First-season close (0.8.28) | `7cf74f405cc6b03163202fa9fd5c31276e6c763c20a12d63667b6a375f9eeba8` |
| Long season close (0.8.29) | `1da6d61622c310cb1d67efad6615b8bed6d5e2310f19365a130064db3d1d4d66` |

## Paired command sequence

1. Prepare both source trees with the pinned dependencies. In the native wait harness, give each tree's `Host` the corresponding `memoryGames` backend from `tests/fixtures/save-file.ts`. Send `{ type: 'import-game', gameId: 'game', file }` with the same bytes for every sample.
2. Drive ten or five revision-checked `Host.handle` commands with body `{ type: 'command', command: { type: 'advance-days', days: 1 }, automatic: true }`. Carry the returned view sequence as the next request's `viewBase`. For recruitment compare steps 3, 6 and 9, using 2, 5 and 8 as ordinary day controls. For season close compare step 5, the request that reaches 1 August.
3. Time each request to reply. Before hashing each reply, run it through `forPosting` from that tree's `apps/web/src/runtime/viewPublisher.ts`. Hash the final world through the same tree's `canonical`. Compare the first sixteen hex characters of SHA-256 of replies and canonical worlds across both sides.
4. For native counters, time `driver.get` on `person` and `player_record` with `WHERE key = ?` and `driver.all` on those tables with `WHERE key IN (...)`. Record the number of bound keys. Record the JavaScript heap used just before and just after the timed call. The delta includes garbage collection during the call. For the first season-close pair, send `save`, hash the stored meta and ordered rows in `person`, `player_record`, `world_field`, `own_match`, `season_archive`, `event`, `squad` and `news_bucket`. Then send `close-game` and `open-game` on the slot and hash the reopened world.
5. For Chromium, bundle the same two Hosts in a dedicated Worker with Vite. On each alternating pair, use a fresh browser context and import the save to the web adapter's SQLite WASM OPFS pool once. Clone the imported world for each side and attach its own `RecordStore` read wrapper around the real open store. Post each one-day command from the page and return `forPosting(reply)` through the worker port. Record browser-page elapsed time from the posted command to its received reply, worker handling time, and the person/record point-read and batch-call counts. Hash the replies and both final worlds. The native driver counts give SQL statement totals, including each chunk inside a batch call.

The native save and reopen receipts show persisted-state parity.
