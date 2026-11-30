# REVIEW x10-record-reads-261130
> st:converted@261130 | scope:packages/engine/src/world-market.ts packages/engine/src/person-reads.ts packages/engine/src/npc-careers.ts packages/engine/src/player-records.ts apps/web/src/adapters/sqlRecordStore.ts | at:4b2c7cc | base:ARCH@56

## summary

- Automatic day steps make thousands of synchronous reads for absent SQLite keys. A day-scoped key lookup reduced the measured waits while preserving the day replies and final game state (→ARCH-5, ARCH-34, ARCH-36).

## findings

- F1 [o] P2 `unavailableAtClub` in `packages/engine/src/world-market.ts` resolves the same person for the loan and retirement checks. `coldPerson` in `packages/engine/src/person-reads.ts` retains successful cold reads, so each missing identity leads to two SQLite reads. The three-day recruitment review made 1,626 missing reads for 813 candidate IDs. Resolving each person once after the existing cheap checks removes the duplicate reads. →T1106
- F2 [o] P2 `coldPerson` and `hasPlayerRecord` in `packages/engine/src/person-reads.ts` and `packages/engine/src/player-records.ts` resolve missing keys one at a time. Recruitment examines hundreds of candidates, and season close retests player retirement and the availability of youth IDs in `packages/engine/src/npc-careers.ts`. The tested rollover made 32,681 point reads, all for absent rows. Read the needed keys in bounded batches through the record-store port. Keep the scope within a read or a day so a later save, import or restoration sees the current rows (→SAVE-32). →T1106 →T1107

## notes

- The one-off experiment used Chromium and the production worker Host on Linux with SQLite WASM over OPFS. Both sides read the same database and step the same 1950 ENG `perf-261027` career. Times cover command execution through view publication. Helpers, UI rendering and autosave are outside this measurement.

| Day step | Current | Reuse absent-key answers for the day | Fetch the table keys once per day after 16 misses |
|---|---:|---:|---:|
| August recruitment look, median of six samples per method | 1,517 ms | 968 ms | 103 ms |
| 19 June 1951 to 1 August 1951, one sample per method | 35,331 ms | — | 2,314 ms |

- The recruitment steps were 4, 7 and 10 August, with the method order reversed on the second pass. Reads went from 1,626 to 813 with reuse and to 16 plus one key scan with prefetch. At season close, prefetch issued 32 point reads plus two key scans. Final world hashes matched within each scenario (`63a3052819b08c3c` and `7024592240c17763`), and each scenario's sequence of day reply hashes matched.
- The experiment used key-only scans of the relevant tables on a first-season save. Measure the bounded implementation on a long career with cold rows as well, including a save and reload, to check its time, memory and lookup semantics.
- T1077 already covers automatic save cadence. T1085 covers NPC market and coaching work, and T1086 covers the save after an owner decision.
- The owner accepted the lookup optimization on 261130. T1106 introduces the shared lookup and uses it for recruitment. T1107 applies it at season close under the same rules and save schema.
