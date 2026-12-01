# Result-preserving progression on slower devices
> st:converted@261201 | scope: overnight and match-day progression, watched result material | at:8e47501ff | base:ARCH@56

## findings
- F1 [o] P1 `packages/engine/src/aggregate/place.ts`: the iterative fit consumed 15.2% of the baseline game-worker CPU profile. A strict f64x2 prototype preserved the order of each player's operations. On 8e47501ff it reduced a Chromium week by 16.9% at 4× CPU throttling with the same replies and world. Adopt the production implementation with portable scalar fallback and verify it on the final code →T1130
- F2 [o] P2 Watched post-match material accumulates touches and an ordered player-pair matrix in `packages/engine/src/match/record.ts` and emits the network to the save. Remove these counters, public material and its tab under MATCH-25, HIST-16 and WEB-84. Keep shots, tactical findings, individual totals, scores and the live passes →T1131

## notes
- F3 [evaluation] The team ledger settles an event once and individual attribution apportions the same events. Moving the random draw to each player changes its joint distribution with the other side and substitutes. Evaluate the cost and football constraints separately before selecting any shortcut.
- F4 [deferred] Incremental save dirtiness requires complete coverage of in-place writes, and identity-based view caching lacks an invalidation contract. A prior ordinary-day comparison took 3.99 ms versus 4.29 ms. Neither is included in this match-loop change.
