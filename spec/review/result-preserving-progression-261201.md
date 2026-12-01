# REVIEW result-preserving-progression-261201
> st:converted@261201 | scope:packages/engine/src/aggregate packages/engine/src/match packages/engine/src/script apps/web/src/runtime | at:8e47501ff | base:ARCH@56

## summary

- Preserve the score and all player and team records for a given seed. The owner approved removing average touch positions and pass-pair counts from the material kept after watching a match.

## findings

- F1 [o] P1 `packages/engine/src/aggregate/place.ts:124` fitPlaceWeights: the iterative fit accounted for 15.2% of game-worker CPU in the baseline profile. Strict f64x2 arithmetic can process two players at once while preserving the operation order for each player →T1130
- F2 [o] P2 `packages/engine/src/match/record.ts:70` MaterialTally: watched matches accumulate touches and a player-pair matrix for a network that persists in the save. Retire its counters, storage and tab under MATCH-25, HIST-16 and WEB-84. Preserve shots, tactical findings, scores, player and team totals, and live pass recipients →T1131
- F3 [x] P3 `packages/engine/src/aggregate/players.ts:635` attributePlayerFacts: independent tackle draws change team totals for 493 of 560 team records when scores and shots stay fixed. Summing the same player records for four team counters preserved the results but produced no measurable speedup.
- F4 [?] P3 `apps/web/src/adapters/rowSaver.ts:82` and `apps/web/src/runtime/viewPublisher.ts`: incremental save dirtiness would need coverage of in-place writes, and caching by identity would need a reliable invalidation rule. A prior ordinary-day comparison measured 3.99 ms versus 4.29 ms. Defer both proposals.

## notes

- The pg01 session accepted F1 and F2 under the owner's result-preserving progression request. The original SIMD prototype reduced a week of Chromium progression by 16.9% at 4× CPU throttling on 8e47501ff with matching replies and world data. The production comparison is recorded separately in T1130.
- A separate experiment tried skipping unobserved event pairing only when the original player credits had a feasible matching in common playing time. It matched 280 sampled records and reduced settlement CPU by 3.9% in 1950 and 4.4% in 2020. This remains a follow-up until measured with SIMD during actual progression and checked across substitutions, dismissals, extra time and watched matches.
