# Retuned match ratings and award distribution

## Recipe and source

Replayed the reviewed T1113 24-world English top-flight cohort once with the selected T1123 rating
candidate: eight seeds each from 1962, 1988 and 2024, original fixture order, same club/seed inputs,
and at most six workers. The reviewed runner checks each live season-close podium against its
archived podium. It completed all 24 worlds with zero missing cases. Run output JSONL is retained
outside Git at `.tmp/rating-award-retune-261201.jsonl` (SHA-256
`c08146373395070ec4861a064948dda2a7fe429ffe572cae3b5fbd62f73cb276`).

The runner SHA-256 is `cdbe16aaf6c925db7931c2d329953d3c44b7fc5fd84deb62762dc44712d11ec3`. Codex's
independent review approved that exact runner and the pre-run README hash
`9f82b9acdd0ae9f6c03b0927dbd5befbd7f7d3ea65486c58975d2df69183acd2`, at commit
`dd3bd4effacdb5171de36882861728e31c15b806`, tree
`062cfb156cbc90af7ed4a618a362c7296a3aff80`. Candidate source: commit
`ee20e8b0d4600842df342f23ee4be05808bc5bb6`, tree
`df4a146106312684dc6894f88ed203ecbd1447b9`; `packages/engine/src/match/rating.ts` SHA-256
`517753e2bbbdc5bd5dea96dcbd4ee1396d5507d943b521f04ff835eb6b97910f`.

The pinned retained award baseline is T1090's MATCH@72 / PLAYER@23 digest
`f58859461058ac1bf2a146463949340970fcbef1c2558fba4dee09245180dabc`. It has no per-appearance
grades, so there is no paired r73/r24 match-rating delta. The runner also scores 0.25 production
share against the same candidate settled records, which isolates the award production-share
change, not the earlier rating model. Actual slot-line minutes are not retained; DF/GK labels below
use primary position.

Environment: Node `v26.8.1`, tsx `4.23.15`, macOS arm64, `scripted-aggregate-11`.

## Candidate measurements

| Measure | Result | Target / assessment |
| --- | ---: | --- |
| Completed worlds / missing | 24 / 0 | all cohort worlds completed |
| Positive-minute grades / league minutes | 12,159 / 897,955 | both matchday rosters |
| Appearance-weighted mean | 6.719 | target 6.6–6.9; pass pooled |
| Minute-weighted mean | 6.795 | diagnostic |
| Eligible starter means (1,350+ rated minutes; majority starts) | 274; median 6.807; middle half 6.551–7.092 | median target 6.6–7.1; pass |
| Per-world appearance mean range | 6.519–7.209 | misses 6.6–6.9 at both ends; closest low is 1988 seed 3 (6.519), high is 1962 seed 8 (7.209) |
| Per-world top-flight maximum range | 6.954–8.201 | target around 7.7–8.3; low miss at 1988 seed 3, high within target at 1962 seed 8 |
| DF maximum, 1,350+ league minutes | 6.909–7.741 | target around 7.5–7.9; minimum is 1988 seed 1 (6.909) |
| GK maximum, 1,350+ league minutes | 6.553–7.825 | target around 7.5–7.9; minimum is 1962 seed 1 (6.553) |
| Award podium rating means in 7.5–8.3 | 64/72 (88.9%) | 2 below, 6 above; closest misses 7.4 and 8.4, extreme high 8.6 |

The candidate podium rating mean span is 7.4–8.6. Its rating points span 125–230; none reached the
240-point cap. Full candidate award winners by FW/MF/DF/GK were `16/7/1/0`, with podium places
`50/19/3/0`. The same match records scored at 0.25 production share gave winners `15/7/2/0` and
podiums `44/21/7/0`. The pinned older T1090 award result was `18/5/1/0` winners and `56/13/3/0`
podiums. Candidate keeps forwards as the majority and midfielders recurring; it does not make
goalkeepers winners or compress rating points, but changes the prior 24-season mix by two winners.

The candidate's six T1123 screen worlds already retain synthetic decisive-fixture checks: two goals
scored 9.7 and a hat-trick scored 10.0. The full replay contains complete season grade distributions,
not per-fixture quiet/brace/hat-trick classifications, so those event bands were not remeasured in
this 24-world run. The eight 2024 worlds remain England-only context; real-league individual ratings
are not a pooled calibration target.

## Recommendation and limits

Retain this candidate as the measured working choice, but do not report every release target as
passing: some era/seed means, DF/GK maxima and 8 podium rating means remain outside their bands.
The measured gaps do not justify adding rating inputs. Any retuning of the existing coefficients
needs a planned follow-up and a fresh paired measurement. The retained baseline lacks r73/r24
per-appearance grades and played-slot minutes, and the replay does not characterize quiet/brace/
hat-trick rows across the full cohort. The full `pnpm run verify:batch` and CI/browser checks are
deferred to the shared final gate.
