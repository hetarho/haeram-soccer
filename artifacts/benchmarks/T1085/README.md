# T1085 — engine work on days without an own match (ARCH-34)

Explore task, started 2026-11-30 06:08 UTC, timebox 3 h. Base: `629db947526b` (main merged into
the st30 session branch; engine sources equal to main `9b3fc1ed9`). Machine: Intel Xeon Silver
4214, 12 cores, Node 24.22.1, a shared host at load average 15–21 throughout.

## Profile (where an other day spends its time)

`scripts/perf/profile.mjs --workload day` covers own and other days together (60 days, 9 own,
`perf-261027`, ENG career from its start). An other-days-only profile came from a scratch driver
that runs the same bundle and keeps a profile per day, dropping own match days
(`other-days-profile.mjs`, recipe below). Unprofiled day times on the base (ms):

`0:1011 2:65 3:30 5:45 8:39 11:130 14:31 15:673 17:73 19:7 23:54 24:29 26:69 29:75 30:533`, every
other other day under 5 ms (left out of `ab.mjs`'s ratios by its 5 ms floor).

- Day 0, 15 and 30 are the summer window's NPC settlement days (`npcMarket`, 87% of day 0:
  `targetsFor` 36%, `attempt` 28% with `settleMove` 13% and its squad re-picks
  `invalidateNpcSquad`/`matchdaySquad` 9%, `projectedGain`→`expectedOvr` 18%, `needs` 10%,
  `listings` 9%).
- The typical other day (5–400 ms, 11 days, which decide `ab.mjs`'s median) is
  `dailyMarket`: `staffSignings`→`detectMediations`→`transferOffers`→`search` 74% (the owner's
  scout shortlist: `consider`, `resolvedTermsContext` 39%, `recruitmentSelection` 34%,
  `startersWithArrival` 30% of which `ownStarters`→`lineup` 18%), and `incomingBid`→`suitorFor`→
  `npcOffer` 21%, nearly all of it `npcOffer`'s default `needs(w, buyer)` (17%).
- `refreshCoachingMarket` (lead 3) runs only on round-refresh, season-start and close days and
  does not show in either profile of this workload (own match days included); left unchanged.

## Variants

| variant | change | kept |
|---|---|---|
| v1a | `startersWithArrival`: an arrival who may make the XI is paired by `bestFreePairs` over the base's fit players and their `lineup` values read once (`ArrivalBase.fit/values`) with his own row appended, instead of `ownStarters` on a copied world re-reading every player's values | yes |
| v1b | `npcOffer` without the buyer's needs: read lazily after the cheaper refusals and only for the player's line (`fillsNeed`), exactly `needs(w, buyer).some(fills)` | yes |
| v2 | `projectedGain` shared across buyers whose youth, ground and coaching read alike | no: day 0 `projectedGain` 181 → 193 ms (noise), the keys are nearly all distinct (each manager's own youth work); reverted |
| lead 1 | deferring the squad re-pick after a market move | not tried: the stored order is read during the settlement (`startingSquad`, `needs`'s sample player, `levelOf`), and a re-pick also refreshes a choice growth left stale by design (T864), so skipping or deferring it changes results |
| lead 2 | `bidOf` conversion memo per attempt | not tried: `bidOf` is 3.5% of day 0 inclusive (its own `npcOffer` included), only on the three settlement days, so it cannot move the other-days median |

## Paired A/B, v1 (v1a + v1b)

`node scripts/perf/ab.mjs --base 629db947526b63edf4dbc31f61be94560c03be90 --workload day --json artifacts/benchmarks/T1085/v1-day.json`
(4 processes × 60 days, alternating sides; load 18.4–20.9):

| row | pairs | base median CPU | cand median CPU | CPU ratio (95%) | wall ratio (95%) | call |
|---|---|---|---|---|---|---|
| other days | 56 | 36.8 ms | 27.1 ms | ×0.737 (0.718–0.751) | ×0.786 (0.731–0.829) | faster |
| own match days | 36 | 862 ms | 810 ms | ×0.987 (0.958–1.016) | ×0.934 (0.804–1.046) | no difference |

Hashes: base `db5e4f89ac8f71b0`, candidate `db5e4f89ac8f71b0` (`sameHash: true`).
The final tree (`final-day.json`, same command, load 19.2–21.4) bundles byte-identically to v1's
candidate (`cb0bd75aa2edc43e`; the test-only `npcNeeds` export is tree-shaken):

| row | pairs | base median CPU | cand median CPU | CPU ratio (95%) | wall ratio (95%) | call |
|---|---|---|---|---|---|---|
| other days | 56 | 39.5 ms | 28.5 ms | ×0.746 (0.729–0.764) | ×0.719 (0.669–0.796) | faster |
| own match days | 36 | 959 ms | 965 ms | ×0.969 (0.934–1.004) | ×0.959 (0.895–1.026) | no difference |

Hashes `db5e4f89ac8f71b0` on both sides.

## Generation hash (1950, `generation-reference`)

`pnpm exec tsx artifacts/benchmarks/generation-market-261116/gen-driver.mts 1950 generation-reference --hash`
on both trees at once (base: `WT=<copy of the base tree's packages>` with this checkout's
`node_modules`), 13 seasons to the 1950 takeover, 451 listings, fortune 5385338250:

| tree | generation | world hash |
|---|---|---|
| base `629db947526b` | 205.7 s | `cb71c4ad7f292c0e0a7210fba2102ca2d5b12fb3ec6988818da6f30ad23f928a` |
| candidate | 209.3 s | `cb71c4ad7f292c0e0a7210fba2102ca2d5b12fb3ec6988818da6f30ad23f928a` |

Generation before a takeover reaches neither cut (no owner's search, no incoming bid), so its
equal hash only shows the market and squad code it shares is unchanged; the `day` hash above is
the evidence on the changed paths.

## Recipe: other-days profile

`other-days-profile.mjs` (kept here): bundle `scripts/perf/workloads.ts` with `profile.mjs` (it
prints the bundle path), then e.g. `node artifacts/benchmarks/T1085/other-days-profile.mjs <bundle> 60 50 other 1 5 400`
for the typical other days (from day 1, 5–400 ms). It starts the V8 profiler (200 µs) before each
day and stops it after, keeps the days of the asked kind and band, and sums self and inclusive time
per function scaled to each day's measured time.
