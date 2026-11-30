# T1079 — deleting people who leave football without the historic mark (→HIST-25, ARCH-34)

Machine: Apple M1 Max, 10 cores, Node v26.8.1, a shared host under load (load average 17–25 during
every measurement). Base: `b81cfb68b` (T1093 done). Candidate: `b81cfb68b` + the T1079 change
(committed as `b897ea3fc`; the measure JSONs record `commit` as the base HEAD because the candidate
was measured uncommitted, and the base ran from a `git archive` copy of `b81cfb68b`).

## 1980 takeover world

`tsx scripts/save-db-bench.ts build takeover-1980` on each tree (seed `perf-261027`, ENG reference
club, 1930–1979 lived; base 177 s, candidate 166 s), then
`tsx scripts/save-db-bench.ts measure <label> <world.bin> --runs 3` on each tree, candidate then base
back to back (`base-1980.json`, `cand-1980.json`; medians of 3). People and records are counted on
the built world (`count.mjs`, `counts-1980.jsonl`).

| read | base | candidate | ratio |
|---|---:|---:|---:|
| people (registry) | 61,173 | 11,263 | 0.184 |
| retired people kept | 56,741 | 6,831 | 0.120 |
| historic people | 54 | 54 | 1 |
| player records | 6,537 | 11,646 | 1.78 |
| retired player records | 30 | 5,139 | — |
| world snapshot (V8, bytes) | 56,462,499 | 39,594,145 | 0.701 |
| database (MB) | 71.6 | 51.3 | 0.716 |
| export (MB) | 9.8 | 6.9 | 0.705 |
| complete world JSON (MB) | 60.3 | 42.7 | 0.708 |
| memory world JSON (MB) | 34.9 | 40.6 | 1.163 |
| people in memory after open | 10,084 | 10,084 | 1 |
| first save (ms; rows) | 575 (68,268) | 292 (23,467) | 0.508 |
| save after 7 days, moving cold rows (ms; rows) | 651 (51,395) | 203 (1,485) | 0.311 |
| save after 14 days (ms; 7 rows) | 85.7 | 101.1 | 1.18 |
| save after 63 days (ms; 68 rows) | 105.0 | 120.0 | 1.14 |
| save after 70 days (ms; 53 rows) | 110.0 | 117.6 | 1.07 |
| open (ms) | 1,008 | 1,230 | 1.22 |
| export (ms) | 1,053 | 774 | 0.735 |

- The deletion removes 82% of the people and 28% of the database, beyond D7's upper bound of 70%
  fewer people (D7 checked no links; here only 54 of the 1980 world's people are marked, since
  nobody owns a club before the takeover).
- Player records grow by 5,109: a retiring player now keeps his record until the close decides
  whether he stays (one rule, →HIST-25), so a retiree who goes on into coaching keeps his playing
  record (→HIST-14) where before it was deleted at retirement. While his person is held in memory
  (a coaching career is a current role) his record stays in memory too (`isColdPlayerRecord`),
  which is the +16% memory JSON. The small saves after it (+7% to +18%) and the open (+22%) move the
  same way; a single 3-run sample on a loaded host, so no faster/slower call is made (ARCH-34).
- A first measurement of the candidate overlapped a 117 s vitest run and read 3× slower saves; it
  was discarded and both sides were measured again back to back (the figures above).

## 15-season career

`career15.mts` (run with `tsx` from each tree's root) loads the built 1980 world, funds it as
`careerWorld` funds a career (`careerFunds`), delegates every business decision and calls
`simulateSeason` 15 times (1980/81–1994/95; base 538 s, candidate 519 s, logs `career15-*.log`).
A first attempt without the funding ended the owner's career in 1981/82 on both sides and was
discarded. Then `save-db-bench measure <label> <world.bin> --runs 3`, candidate then base back to
back (`base-c15.json`, `cand-c15.json`), and `count.mjs` (`counts-c15.jsonl`).

| read | base | candidate | ratio |
|---|---:|---:|---:|
| people (registry) | 81,047 | 13,507 | 0.167 |
| historic people | 1,875 | 1,875 | 1 |
| player records | 9,695 | 15,065 | 1.55 |
| database (MB) | 104.0 | 67.1 | 0.646 |
| export (MB) | 14.5 | 9.2 | 0.636 |
| complete world JSON (MB) | 87.0 | 55.3 | 0.635 |
| memory world JSON (MB) | 38.7 | 44.9 | 1.160 |
| first save (ms; rows) | 772 (95,373) | 380 (33,203) | 0.493 |
| save after 7 days, moving cold rows (ms; rows) | 977 (75,846) | 275 (8,311) | 0.282 |
| save after 14 days (ms; 41 rows) | 110.7 | 125.6 | 1.13 |
| save after 63 days (ms; 24 rows) | 107.0 | 115.6 | 1.08 |
| save after 70 days (ms; 52 rows) | 116.4 | 129.4 | 1.11 |
| open (ms) | 1,038 | 1,189 | 1.15 |
| export (ms) | 1,399 | 957 | 0.684 |

Load average 7–18. The same 1,875 people carry the mark on both sides. The deletion keeps the
database 35% smaller after 15 owned seasons (D7's upper bound was 20% for the save), and the
saves after the first week cost 8–13% more for the same rows, from the same +16% of records held
in memory as in the 1980 world: one 3-run sample each, so no speed call is made (ARCH-34).
