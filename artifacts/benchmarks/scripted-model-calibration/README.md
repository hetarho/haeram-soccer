# The released model's verdict (T840, 261112)

The first full read of the released model, `scripted-aggregate-11` (→MATCH-2/16/23/28/38/39,
ARCH-31): the own club on the same curve as clubs nobody owns, a script's invention, the
staging's 31 picture limits and its clock, then a timeboxed tuning of the values that move the
picture without breaking exactness. Measured on the shared host (Intel Xeon Silver 4214, 12 cores,
Node v24.22.1) in worktree `hf12` from commit `c64c0fdb`; nothing here is a release gate (→ARCH-31).

Reads (all `scripts/model-verdict.ts`, measurement only):

| read | what | command |
|---|---|---|
| (a) | 608 own league fixtures (38 × 16 seeds) of the median-rated English top-flight club taken over in 2024, beside 5,472 sides of the same league's other fixtures (342 × 8 seeds) at the same prepared gaps | `model-verdict.ts curve --year 2024 --seeds 16 --ref-seeds 8` |
| (b) | the own club's league top-scorer share, 100 club-seasons (ENG top-flight clubs 0–4 taken over in 2024, 10 seeds, 2 seasons) | `scoring-season-share.ts --clubs 0,1,2,3,4 --seeds t840-share-<i> --seasons 2 --year 2024` |
| (c)/(d) | 40 own matches: the ten tactic pairings twice in 1975 and twice in 2024, the own club's tactic forced; the first of each pair (20) tunes, the other 20 are held out | `model-verdict.ts stage --set all\|tune` then `sum` |

`baseline.json` and `final.json` hold (a)–(d) as read; `curve-baseline.*`, `share-baseline/`,
`stage-baseline/`, `stage-final/` and the rounds' `stage-r<NN>-*/summary.json` the raw reads.

## Clock (UTC, 261112)

- 08:02:41 baseline starts: (b) launched; (c)/(d) 08:05–08:20; (a) 08:06–08:20; (b) done 08:37.
- 08:21–09:28 rounds 1–32 (log below); 09:28 final read of all 40; 09:40–09:45 rounds 33–34
  (writer bursts, reverted); 09:38 the final read repeated on the final tree (a lint fix replaced
  `Math.hypot` by the portable `dist` in the new onside rule) — the tables below are that read.
- Stopped at 09:45, 1 h 43 min after the baseline, before the three hours: every value the picture
  limits answer to was screened (34 rounds), and what still fails needs code or a planning call
  (causes below), not another value.

## (a) The own club on the same curve

The own club: ENG:0:0:4 (rated 74, the league's median), its own manager (ability 83, 실리 역습 —
counter tactic and style) and morale 60; its prepared gaps run −21.8 to +12.5 (mean −2.5). Each
own sample is compared with the reference mean of its gap bucket (`gapBucket`); MATCH-28's
margins: outcome rates ±3 pp, means ±max(5% of the reference mean, 0.1 reference SD); 95%
intervals. "Same tactic" compares with reference sides that also play counter (1,440 sides).

| row (per side a match) | own | ref., same tactic | diff [95%] | margin | verdict | ref., all tactics | diff [95%] | verdict |
|---|---|---|---|---|---|---|---|---|
| win | 0.363 | 0.354 | 0.010 [−0.038, 0.057] | ±0.03 | insufficient | 0.329 | 0.035 [−0.006, 0.075] | insufficient |
| draw | 0.204 | 0.234 | −0.030 [−0.071, 0.011] | ±0.03 | insufficient | 0.245 | −0.041 [−0.075, −0.006] | insufficient |
| loss | 0.433 | 0.412 | 0.021 [−0.028, 0.069] | ±0.03 | insufficient | 0.427 | 0.006 [−0.036, 0.048] | insufficient |
| points | 1.294 | 1.296 | −0.001 [−0.133, 0.131] | ±0.131 | insufficient | 1.231 | 0.064 [−0.049, 0.177] | insufficient |
| goals for | 1.285 | 1.333 | −0.048 [−0.174, 0.077] | ±0.128 | insufficient | 1.245 | 0.040 [−0.069, 0.148] | insufficient |
| goals against | 1.465 | 1.498 | −0.033 [−0.169, 0.104] | ±0.147 | insufficient | 1.518 | −0.053 [−0.170, 0.065] | insufficient |
| shots | 12.03 | 12.73 | −0.70 [−1.24, −0.17] | ±0.64 | insufficient | 11.75 | 0.28 [−0.18, 0.73] | insufficient |
| on target | 4.28 | 4.52 | −0.24 [−0.49, 0.01] | ±0.26 | insufficient | 4.23 | 0.05 [−0.17, 0.26] | insufficient |
| xG | 1.315 | 1.351 | −0.036 [−0.108, 0.036] | ±0.072 | insufficient | 1.302 | 0.012 [−0.051, 0.075] | insufficient |
| passes | 341.3 | 356.2 | −14.9 [−22.2, −7.5] | ±17.8 | insufficient | 453.8 | −112.5 [−119.3, −105.6] | different |
| completed | 262.7 | 274.3 | −11.6 [−18.4, −4.8] | ±13.7 | insufficient | 362.5 | −99.8 [−106.3, −93.4] | different |
| possession share | 0.380 | 0.394 | −0.014 [−0.023, −0.005] | ±0.020 | insufficient | 0.484 | −0.104 [−0.112, −0.096] | different |
| crosses | 13.20 | 13.77 | −0.58 [−1.06, −0.09] | ±0.69 | insufficient | 16.20 | −3.00 [−3.43, −2.58] | different |
| take-ons | 12.94 | 13.70 | −0.76 [−1.25, −0.27] | ±0.69 | insufficient | 17.71 | −4.77 [−5.21, −4.33] | different |
| tackles + interceptions | 28.12 | 26.64 | 1.48 [0.85, 2.10] | ±1.33 | insufficient | 25.06 | 3.06 [2.52, 3.60] | different |
| throw-ins | 19.23 | 18.55 | 0.68 [0.16, 1.20] | ±0.93 | insufficient | 17.23 | 2.00 [1.54, 2.46] | different |
| corners | 4.22 | 4.52 | −0.30 [−0.56, −0.03] | ±0.27 | insufficient | 4.56 | −0.33 [−0.56, −0.11] | insufficient |
| goal kicks | 10.04 | 9.50 | 0.54 [0.20, 0.88] | ±0.48 | insufficient | 8.59 | 1.45 [1.15, 1.74] | different |
| fouls | 10.90 | 10.94 | −0.05 [−0.37, 0.28] | ±0.55 | **equivalent** | 11.21 | −0.31 [−0.59, −0.03] | insufficient |
| offsides | 1.88 | 1.99 | −0.11 [−0.26, 0.03] | ±0.14 | insufficient | 1.72 | 0.16 [0.04, 0.28] | insufficient |
| yellow cards | 1.72 | 1.77 | −0.05 [−0.18, 0.08] | ±0.13 | insufficient | 1.86 | −0.14 [−0.25, −0.03] | insufficient |
| red cards | 0.046 | 0.051 | −0.005 [−0.027, 0.017] | ±0.024 | insufficient | 0.054 | −0.008 [−0.026, 0.010] | insufficient |

No row differs from clubs that play the same tactic; every point estimate of the outcome curve
lies within 3 pp of theirs. Equivalence is not shown for any outcome row: at 608 fixtures the
intervals are ±4–5 pp, against a ±3 pp margin. Read against every tactic, the rows that differ are
the counter tactic's own profile (fewer passes, crosses and take-ons, more tackles), not the own
club. No own-club term read differently from →MATCH-2 was found, so no code changed for (a).

Script failures in the same 608 own fixtures: 5 at the baseline (0.8%; seeds 3, 4, 10, 14, 15 —
`curve-baseline-problems/`), each a substitution waiting at the end of a minute with a pass in
flight; 0 after round 1's fix (`curve-final-problems/`). No result value changed (the place reach
stayed 11 m), so (a) is not re-read: the records are the same.

## (b) The own club's league top scorer

100 club-seasons (95 of them in the top flight; five clubs were relegated after their first
season): the club's league top scorer takes **25.2% [24.0, 26.4]** of its league goals (top
flight only: 25.2% [23.9, 26.4]), inside MATCH-23's 20–30%; 62 of the 95 lie inside it. Top
scorers score 13.5 league goals on average, at most 28; 69 of 95 are strikers. Goals 2.79 a
match; the ledger agrees with the scores in every season. Hat-tricks are not readable here: the
season records keep no per-player lines for own league fixtures (`share-baseline/pooled.json`).

## (c) The 40 own matches, baseline → final

Exactness held after every kept round: `fit.exact`, `fit.performed`, `fit.recast` are 0 and
`validateScript` is empty on all 40 matches, baseline and final.

**The script's invention a match** (unchanged by the kept rounds; the reverted rounds 19/20, 33
and 34 moved it):

| | baseline | final |
|---|---|---|
| linking carries | 420.3 | 420.3 |
| linking metres | 4,998 | 4,998 |
| heavy touches | 30.1 | 30.1 |
| restarts without a recorded delivery | 16.0 | 16.0 |
| set-piece passes kept in open play (`fit.orphans`) | 9.0 | 9.0 |

**MATCH-23's sequence rows read on the scripts** (a possession is a run of one side's beats; the
final equals the baseline, the scripts being unchanged):

| row | value | band (tolerant) | |
|---|---|---|---|
| possessions a team | 87.4 | 85–105 (71.3–118.8) | inside |
| median passes in one | 3.9 | 2–4 | inside, at its top |
| possessions ending in a shot | 13.0% | 10–15% | inside |
| mean shot distance | 21.1 m | 15–18 m (12.4–20.6) | **outside** |
| shots from 30 m+ | 27.5% | ≤10% (≤12.5%) | **outside** |

**The 31 picture limits** (matches failing / matches the limit applies to; mean value):

| limit | rule | baseline | mean | final | mean |
|---|---|---|---|---|---|
| duration | ≥ 599.5 | 0/40 | 6833.9 | 0/40 | 6822.2 |
| kinematics.maxStep | ≤ 11 | 0/40 | 10.58 | 0/40 | 10.55 |
| kinematics.outside | = 0 | 0/40 | 0 | 0/40 | 0 |
| ball.maxSpeed | = 0 | 0/40 | 0 | 0/40 | 0 |
| ball.ownerDistance | ≥ 0.99 | 0/40 | 1 | 0/40 | 1 |
| events.reception | ≥ 0.98 | 0/40 | 1 | 0/40 | 1 |
| events.contest | ≥ 0.95 | 34/40 | 0.912 | 32/40 | 0.917 |
| events.recastRate | ≤ 0.25 | 0/40 | 0 | 0/40 | 0 |
| events.stretchRate | ≤ 0.1 | 40/40 | 0.211 | 40/40 | 0.209 |
| offside.consistency | = 0 | 26/40 | 1.35 | 28/40 | 1.50 |
| shape.swarm | ≤ 0.02 | 23/40 | 0.024 | 9/40 | 0.013 |
| shape.teamLength.H | 22..52 | 0/40 | 31.0 | 0/40 | 31.9 |
| shape.teamLength.A | 22..52 | 0/40 | 30.6 | 0/40 | 31.6 |
| shape.spacing | ≤ 0.03 | 40/40 | 0.061 | 3/40 | 0.023 |
| role.invertedFullBack.inside | ≥ 8 | 1/16 | 10.39 | 1/16 | 10.26 |
| role.invertedFullBack.pivot | ≤ 8 | 0/16 | 3.34 | 0/16 | 3.64 |
| role.falseNine.drop | ≥ 5 | 5/16 | 7.96 | 2/16 | 8.44 |
| role.poacher.shoulder | ≤ 3.5 | 7/28 | 3.14 | 12/28 | 3.45 |
| script.backPassReason | = 0 | 40/40 | 29.8 | 40/40 | 29.8 |
| stage.pressVisible | ≥ 0.9 | 0/40 | 1 | 0/40 | 1 |
| score.consistent | = score | 0/40 | – | 0/40 | – |
| events.shortKick | ≤ 0.05 | 0/40 | 0.026 | 0/40 | 0.026 |
| shape.huddle | ≤ 0.6 | 40/40 | 1.49 | 1/40 | 0.34 |
| shape.huddleLongest | ≤ 4 | 40/40 | 8.17 | 34/40 | 5.80 |
| motion.restarts | ≤ 4 | 10/40 | 3.87 | 7/40 | 3.78 |
| motion.startSync | ≤ 0.2 | 10/40 | 0.160 | 0/40 | 0.121 |
| motion.speedSync | ≤ 0.3 | 3/40 | 0.235 | 0/40 | 0.214 |
| turn.reverse | ≤ 0.3 | 36/40 | 0.376 | 35/40 | 0.352 |
| turn.run | ≤ 0.4 | 0/40 | 0.237 | 0/40 | 0.223 |
| turn.counterRun | ≥ 0.5 | 0/40 | 1 | 0/40 | 1 |
| mark.near | ≥ 0.5 | 27/40 | 0.439 | 25/40 | 0.474 |
| **failing limits, all 40** | | **382** | | **269** | |
| tuning 20 / held-out 20 | | 188 / 194 | | 132 / 137 | |

The held-out 20 fell as much as the tuning 20 (−29% and −30%), so the kept values are not fitted
to the tuning matches alone.

**Fit lines** (means a match): `fit.stretch` 0.079 → 0.078, `fit.late` 13.3 → 14.5,
`fit.stagedSeconds` 6,834 → 6,822, `fit.clockRatio` (median live seconds a minute ÷ 60) 0.99 →
0.99.

**Clock rates between fixed moments** (`clockRates`; `limits.clockRate` 0.8–1.25): 2,161
stretches in the 40 matches, 1,259 outside at the baseline and 1,260 at the final, median rate
0.81 → 0.82, in every match. Of the final's 1,372 stretches at least 10 staged seconds long, 49%
lie outside, holding 40% of the staged time; their 5th, 50th and 95th percentile rates are 0.25,
0.87 and 2.03. The worst are bursts: up to 328 beats in two match minutes (rate 0.085–0.11).

## (d) The attribution's place numbers (own matches, unchanged)

Median metres from his role's place to the cell where a pass, carry or take-on starts: **12.5 m**
(target 13); beyond 20 m: **15.4%** (target 20%); ball winners beyond 20 m: **25.2%** (target
25%). T822's 21 m / 54% before the place rule are gone.

## Failing limits and their suspected causes

| limit | cause (measured) |
|---|---|
| clock rate (49% of long stretches) | the writer keeps a minute open until every touch expiring in it is played (`expiring[minute] === 0`). In 2024:ENG:0:0:10:2 both sides' centre-backs leave at 74', 16 of their deep touches were still unplayed at 73', and reaching them took 260 beats (162 recorded) in that one minute, after which minutes 74–80 held 1–4 beats each. A pull on touches about to expire (rounds 33–34) evens the minutes but adds 2–7% linking metres, so the trade is a writer rule to plan, not a value. Beside the bursts, staged play runs ~15% longer than the clock (median rate 0.87). |
| events.stretchRate, events.contest | blocked shots: of 406 blocks in the 40 matches 218 needed the lunge and 187 ended with the blocker beyond 1.6 m; saves 43 of 224 beyond 1.6 m; interceptions and tackles never beyond. The block's blocker is the script's invention (the record holds no blocker): `nearestBy` on nominal places, preferring a man with a touch left in the minute, so the staged blocker can stand 15–26 m from the shot. |
| script.backPassReason | the record-driven writer gives a reason only to cut-backs, while the limit (a prototype grammar cue) asks every pass played 8 m+ back from attack x 80 for one; labelling them would only satisfy the metric. |
| turn.reverse | players under an order or cue react at once to a turnover; the free players' delays (rounds 7, 8, 18) move it by 0.01–0.02 only. |
| shape.huddleLongest | the longest close pairs are players under orders (separation moves only free players): front two of the 4-2-3-1 in possession, centre-back pairs and anchor + centre-back out of possession, 10–13 s. |
| offside.consistency | ordinary passes kicked to a receiver already past the line (missed calls); making room pushed attackers offside until round 28; still 1.5 a match. |
| mark.near | attackers beyond 65 m of possession and press sides: the back line marks across only (`markSpot` keeps its depth), so a forward between the lines has nobody within 4 m. |
| role.poacher.shoulder | wider spacing (separation 8) holds the poacher off the line 3.45 m on average; seven of 28 over 3.5 at the baseline, twelve now. |
| mean shot distance, shots from 30 m+ | the script places a recorded outside shot anywhere in its 18.5 m-deep cell (attack x 70–88.5), so about a third start beyond 30 m. |

## Round log

Each round changes one named value (or fixes a bug with a test), re-reads the 20 tuning matches
and keeps the change only when their failing limits fall with linking metres and heavy touches
not rising. Summaries in `stage-r<NN>-*/summary.json`.

| round | ended | change | tuning failing | invention | kept |
|---|---|---|---|---|---|
| base | 08:20 | – | 188 | 420 / 4,993 m / 30.4 | – |
| 1 | 08:25 | writer: a substitution waiting at a minute's end with a pass in flight stops play once the pass is in (`late-entrant.test.ts`) | 188 (all 20 wrote already) | same | yes: 5 → 0 failed scripts of 608 |
| 2 | 08:28 | `clockRates` anchors a fixed beat at clock + hold (`frame-clock.test.ts`) | 188; long stretches outside 48.4% (47.7% in a later read without it), more guard splits and a zero-rate stretch | same | no |
| 3 | 08:30 | `stage.separation` 3 → 4 | 187 | same | yes |
| 4 | 08:33 | `shape.mark.radius` 10 → 14 | 195 | same | no |
| 5 | 08:35 | `shape.mark.blend.MF` 0.6 → 0.8 | 184 | same | yes |
| 6 | 08:37 | `shape.mark.blend.DF` 0.6 → 0.8 | 183 | same | yes |
| 7 | 08:39 | `motion.turn.delayPerMetre` 0.026 → 0.04 (`own.memory` 2.2 → 2.9 to keep the longest delay) | 179 | same | yes |
| 8 | 08:40 | `motion.turn.lag.settled` 2 → 3 | 183 | same | no |
| 9 | 08:42 | `stage.tackleRange` 1.2 → 1.5 | 178 | same | yes |
| 10 | 08:43 | `stage.cutMax` 0.92 → 0.97 | 179 | same | no |
| 11 | 08:47 | `stage.shot.blockMax` 8 → 12 | 178 | same | no (no gain) |
| 12 | 08:48 | `SCRIPT_CONFIG.restartPull` 300 → 30 | 184 | 4,924 m / 31.3 | no |
| 13 | 08:50 | `stage.shot.saveNudge` 0.25 → 0.5 | 178 | same | no |
| 14 | 08:52 | `shape.onsideGap` 0.5 → 1 | 184 | same | no |
| 15 | 08:53 | `stage.through.offsideGap` 0.6 → 1 | 178 | same | no |
| 16 | 08:55 | `stage.press.press.reach` 30 → 24 | 180 | same | no |
| 17 | 08:56 | `stage.separation` 4 → 5 | 178 | same | no (tie) |
| 18 | 08:58 | `motion.own.delay.base` 0.15 → 0.25 | 178 | same | no |
| 19 | 09:02 | `shape.oop.width` 0.9 → 1.0 | 176 | 420.7 / 4,968 m / 31.9 | reverted at 27: the writer's nominal places read `shape`, heavy touches rose |
| 20 | 09:03 | `shape.oop.width` 1.0 → 1.1 | 175 | 418.8 / 4,992 m / 32.3 | reverted at 27 |
| 21 | 09:05 | `shape.mark.goalSide` 1.5 → 1 | 172 | (as 20) | yes |
| 22 | 09:06 | `stage.lunge` 2 → 3 | 175 | (as 20) | no |
| 23–26 | 09:13 | `stage.separation` 4 → 5 → 6 → 7 → 8 | 166, 155, 139, 132 | (as 20) | yes |
| 27 | 09:15 | `shape.oop.width` back to 0.9 (19/20 reverted) | 147 | 420 / 4,993 m / 30.4 | yes |
| 28 | 09:18 | staging: room made for an onside attacker stays onside (`world.test.ts`) | 140 | same | yes |
| 29 | 09:19 | `stage.ownerRoom` 4 → 8 | 134 | same | yes |
| 30 | 09:22 | `shape.mark.blend.MF` 0.8 → 1 | 134 | same | no (tie) |
| 31 | 09:24 | `shape.mark.keep` 3 → 5 | 132 | same | yes |
| 32 | 09:25 | `stage.separation` 8 → 10 | 140 | same | no |
| 33 | 09:43 | `SCRIPT_CONFIG.duePull` 60 m within 15 min of a touch's window closing (new value), all 40 | 269 → 267 (all 40) | 432 / 5,334 m / 29.2 | no: linking metres +6.7%, long stretches outside 49% → 53% |
| 34 | 09:45 | the same pull within 6 min | 132 → 127 | 425.5 / 5,098 m / 30.5 | no: linking metres and heavy touches rose |

Kept: the writer fix (round 1), the onside rule for making room (round 28) and the values
`stage.separation` 8, `stage.ownerRoom` 8, `stage.tackleRange` 1.5, `shape.mark` goalSide 1, keep
5, blend DF 0.8 / MF 0.8, `motion.turn.delayPerMetre` 0.04, `motion.own.memory` 2.9.
`STAGING_CONFIG.limits`, the registry's bands and margins were not edited. The lab's tunable
catalog (`apps/web/src/lab/tunables.json`) was regenerated by `pnpm run lab:tunables` because its
test compares it with these values.

## Scenes to look at

Seeds `t840-stage-<year>` (`model-verdict.ts stage --only <index>` replays them: a fresh world of
that year, the median-rated English top-flight club taken over, its tactic set as listed).

| kind | fixture (index) | tactics own/opp. | minute | players |
|---|---|---|---|---|
| a block far from the shot | 2024:ENG:0:0:13:5 (#25) | counter/possession | 87' | Nicholas Jennings shoots; Harry Lawrence, credited with the block, 26.1 m from the ball |
| | 1975:ENG:0:0:0:7 (#4) | possession/counter | 78' | Gordon Moore; blocker Douglas Gardner 18.5 m away |
| | 1975:ENG:0:0:26:5 (#13) | balanced/press | 72' | Bernard Wilkinson; blocker Herbert Gibbs 15.2 m away |
| the clock crawling | 2024:ENG:0:0:10:2 (#24) | possession/counter | 73' | 271 beats staged in 823 s for 1.2 match minutes (rate 0.085), just before both sides' 74' substitutions |
| | 2024:ENG:0:0:0:8 (#29) | press/press | about 71' | 238 beats in 748 s (rate 0.088) |
| | 1975:ENG:0:0:4:8 (#9) | press/press | about 73'–74' | 328 beats in 1,053 s (rate 0.11) |
| two teammates stuck together | 1975:ENG:0:0:14:2 (#10) | press/counter | 90' | Bob Page (섀도 스트라이커) and Anthony Richards (컴플리트 포워드), 12.9 s, in possession |
| | 1975:ENG:0:0:16:4 (#12) | press/balanced | 38' | Clive Jones (스토퍼) and Freddie Baldwin (커버형 센터백), 11.1 s, defending |
| | 2024:ENG:0:0:14:6 (#26) | possession/balanced | 90' | Donald Lawson (앵커) and Bob James (커버형 센터백), 10 s, defending |

## Verdicts

- The own club against other clubs (→MATCH-28): within the margins on every point estimate and
  different on no row at the same tactic, but equivalence is shown only for fouls; the outcome
  rows need about 2.5× the 608 fixtures for their intervals to fit ±3 pp.
- The scorer share: inside 20–30% — 25.2% [24.0, 26.4] over 100 club-seasons.
- The invention a match: 420 linking carries over 5.0 km, 30 heavy touches and 16 restarts
  without a recorded delivery (MATCH-38's 261111 note: 381 carries, 5.4 km, 17 heavy touches, 11
  restarts on ten matches before the place rule).
- The picture's failing limits: the clock rate between fixed moments, events.stretchRate,
  events.contest, script.backPassReason, turn.reverse, shape.huddleLongest, offside.consistency,
  mark.near and role.poacher.shoulder still fail in most matches; spacing, swarm, huddles and the
  motion-sync limits now pass in most. 269 failing limits in 40 matches, from 382.
- Chains (T822's finding re-read on the placed attribution): yes. With the place rule the
  attribution is at its targets (12.5 m, 15% / 25% beyond 20 m), yet linking metres stayed 5.0 km
  a match and every scheduling lever tried (restartPull, duePull) raised them; what remains is the
  record's flows not chaining from one action's end to the next one's start, which only drawing
  the aggregate path's flows as chains (a result-model change, →MATCH-22) would remove.

## T1081: due touches and the minute's share (261130)

The writer change that answers the clock-rate row above, measured on the same 40 own matches
(`model-verdict.ts stage --set all`, ten parallel `--only` parts, then `sum`) on the shared host
(Xeon Silver 4214, 12 cores, Node v24.22.1) in worktree `st30` from `d9b6b426`. The tree had moved
since T840's `final.json` (natural-football writer rules, `spreadPull`): its own baseline is read
first (`stage-t1081-base/`), the kept change last (`stage-t1081-final/`).

Writer screening without staging: `t1081-details.ts` dumps the 40 matches' settled details and
seeds (`--wide`: every own league fixture of both worlds under each own tactic, 304 details), and
`t1081-probe.ts` writes their scripts in seconds: beats a script minute, the most in two running
minutes, minutes above twice / below a third of the mean, the invention and any failed script.
`t1081-clock.mjs` reads a stage run's long stretches (10+ staged seconds) against
`limits.clockRate` 0.8–1.25.

**What held minutes open** (probe on the baseline, a minute's state at its 60th beat): never
a closing window's touches piling up (each departing player was on his share), but a minute whose
share was met waiting for touches the side on the ball could not reach:

- both sides with a touch fixed to the minute: the push that makes a side give the ball up applied
  to both, so they threw it to each other for 60–175 beats (#5, #7, #30; s09's 94-beat minute);
- a closing window's touches of the side without the ball: nothing pushed the side on it to give
  it up, and a side with no possession-ending touch left passed it round for up to 200 beats (#33);
- an unassisted goal fixed to the minute, which a pass cannot reach (#25: 175 beats);
- after a burst the even touch quota left the next minutes with one beat each (133 minutes under a
  third of the mean in 40 matches).

**Kept** (`write.ts`):

- a side with nothing the minute waits for in its reach (fixed or closing touches, an unassisted
  goal excepted) gives the ball up sooner (`push`), and yields it with a heavy touch only when it
  has no ending of its own, once the minute waits for the other side's fixed or closing touches;
- the heavy touch that spreads possession endings never takes a touch the minute must play
  (without it a closing touch could be handed back and forth until the step guard failed the
  script: found on round 4's variant);
- each minute takes an even share of the expected seconds the touches still to play need (a beat:
  ball travel + dead time + `NATURAL.minuteHold` 3 s; per touch as measured so far,
  `NATURAL.touchSeconds` 3.4 before any), re-shared over the minutes left, and the last minute of
  a period plays every touch left;
- a delivery reserved for a restart stops waiting for it `NATURAL.reserveLead` (3) minutes before
  its window closes (was: in the last minute only).

**Rounds** (each a full 40-match stage read; summaries in `stage-t1081-<round>/summary.json`):

| round | change | long stretches outside 0.8–1.25 | their staged time | linking carries / metres a match | heavy touches | restarts without a delivery | probe: most beats in two minutes (mean of each match's most) | failing limits |
|---|---|---|---|---|---|---|---|---|
| base | – | 49.5% (659 of 1,330) | 37.0% | 426.8 / 4,211 m | 20.4 | 13.6 | 197 (91.6) | 250 |
| r1 | push and yield read due touches in reach | 47.1% | 34.3% | 424.1 / 4,180 m | 20.1 | 14.0 | 127 (68.9) | 244 |
| r2 | + the share of touches re-shared over the minutes left | 45.7% | 31.6% | 426.7 / 4,232 m | 20.7 | 13.3 | 104 (65.8) | 237 |
| r3 | + reserved delivery released 3 minutes before | 45.2% | 31.1% | 425.4 / 4,153 m | 20.5 | 13.5 | 104 (63.7) | 241 |
| r4 | + the share by expected seconds (hold 3 s) | 41.8% | 27.2% | 420.1 / 4,020 m | 20.1 | 14.2 | 105 (80.7) | 245 |
| final | r4 + no spreading heavy touch on a due touch | **41.7%** (550 of 1,320) | **27.0%** | **419.6 / 4,009 m** | 19.9 | 14.2 | **105** (80.8) | 244 |
| r5 | final with hold 6 s | 42.8% | 27.9% | 421.6 / 4,014 m | 19.3 | 14.2 | – | 238 |
| r6 | final with a half's last minute weighted 1 + its added time | 41.3% | 27.6% | 421.3 / 4,181 m | 18.9 | 14.9 | (its last minute holds the added time) | 243 |

Final against the baseline: long stretches outside the band 49.5% → 41.7% (slow 482 → 429, fast
177 → 121; 5th/50th/95th percentile rates 0.29/0.93/1.81 → 0.34/0.95/1.55), linking metres −4.8%,
heavy touches −2.8%, restarts without a recorded delivery +4.0% (13.6 → 14.15). Against T840's
`final.json`: 49% → 41.7%, and its worst burst of 328 beats in two minutes (`1975:ENG:0:0:4:8`, 65
script beats on this tree's baseline) has no counterpart: the most in two script minutes is 105, in
that match's last two minutes (#9). The share by seconds evens staged time, not beat counts, so
beats a minute vary more than under r3 (mean of each match's most 63.7 → 80.8), and the touches a
time share leaves fall to the period's last minutes: 88' or 89' is the busiest minute in 33 of the
40 matches (39–77 beats); on the clock 89' also carries the second half's added time. Weighting it by its
added time (r6) read no better and added linking metres and restarts, so it was not kept.

Exactness: `fit.exact`, `fit.performed`, `fit.recast` and `validateScript` 0 on all 40, no failed
script; on the 304-detail wide sample no failed script before or after (most beats in two
minutes 241 → 126, linking metres 4,293 → 4,079 m a match). The ten prototype details
(`write.test.ts`): linking metres 38,565 → 36,345 m, heavy touches 157 → 157, restarts 108 → 107,
most beats in a minute 94 (s09) → 58.

Side effect read on the scripts (MATCH-23's sequence rows): median passes in a possession 4.19 →
4.54 (band 2–4; already outside at the baseline), as the minutes no longer throw the ball back and
forth; possessions a team 81.7 → 81.5, possessions ending in a shot 13.5% → 13.5%. Picture limits
failing in the 40 matches 250 → 244 (motion.restarts 23 → 17, events.contest 40 → 34,
offside.consistency 29 → 33). What still runs slow is staged play running longer than the clock
(`fit.clockRatio` 0.843 → 0.865), which the writer's order cannot change.

## T1082: a shot's blocker from where players stand (261130)

The writer change that answers the blocked-shot row above (`events.contest`,
`events.stretchRate`), on the same 40 own matches and host as T1081 (Xeon Silver 4214, 12 cores,
Node v24.22.1), worktree `st30` from `4481f1fd` (its engine equals T1081's kept change, so
`stage-t1081-final/` is the baseline). Explore timebox 2 h, started 04:10 UTC; rounds done by
04:37, the final `model-verdict.ts` read 04:38–04:42.

`t1082-blocks.ts` stages the 40 matches (ten parallel `--only` parts, about 3 minutes a round) and
reads every block: the scripted blocker's distance from the block point in the block's frame
(`limits.contest` 1.6 m), the lunge, and the clock rate of every fixed-moment stretch holding a
shot (all, long ones of 10+ staged seconds, staged time outside 0.8–1.25 and the staged-time
weighted mean |ln rate|); `T1082_BLOCK=near,far,tie` screens `NATURAL.block` without a code edit.
Round outputs are `blocks-t1082-<round>/`.

**What the baseline did.** `playShot` named the blocker with `nearestBy`: a 300 m penalty
(`restartPull`) for a man with no touch left this minute, then distance from his place to the
shooter — a place read as if the defending side had the ball (`spotOf` passes the defending side
as the side in possession, so its build-up shape). And the block beat's `to` was the shot's own
`from`, so the staging aimed the shot at the shooter's nominal spot: the block point lay at his
feet, not on the way to goal. A read of every baseline block at the start of its beat: the scripted
blocker was the defender standing nearest the shooter in 161 of 393, at a median 4.38 m (p90
18.35 m) against 2.45 m (p90 4.65 m) for the nearest; 129 of the 181 blocks beyond 1.6 m had a
nearer man; corner shots were beyond in 35 of 58, open play in 141 of 325.

**Kept** (`write.ts`, `blockerOf`): the shot is blocked on the stretch of its path toward goal
4.5–8 m from the shooter (`NATURAL.block`, nearer for a shot from closer in, at most 90% of the way);
the blocker is the outfield defender whose out-of-possession place for this ball (`spotOf` with the
shooter's side holding it) lies nearest that stretch, a man with a touch left this minute being
preferred only within 2 m of the nearest; the beat's `to` is the point of the stretch nearest him,
where the ball stops and he plays on (the next beat is his, from `to`, as before).

**Rounds** (block distances in m; shot stretches: share outside the band, of all / of long ones, and
the weighted |ln rate|; invention a match):

| round | change | beyond 1.6 m of 393 | lunge | p50 / p90 / max | ≤0.5 / ≤1.6 / ≤3 / ≤5 / ≤8 / ≤12 / ≤20 / more | shot stretches outside, all / long | \|ln rate\| | links / metres / heavy / restarts |
|---|---|---|---|---|---|---|---|---|
| base | – | 181 | 233 | 1.45 / 4.20 / 20.7 | 57 / 155 / 115 / 37 / 17 / 7 / 4 / 1 | 56.3% / 38.0% | 0.189 | 419.6 / 4,009 / 19.9 / 14.15 |
| r1 | out-of-possession place nearest the path 1.5–8 m, tie 2; `to` unchanged | 191 | 236 | 1.52 / 4.20 / 15.6 | | 56.2% / 38.8% | 0.190 | 420.0 / 4,002 / 20.2 / 13.95 |
| r2 | out-of-possession place nearest the shooter, tie 2 | 186 | 234 | 1.48 / 4.61 / 29.7 | | 55.6% / 39.0% | 0.187 | 421.3 / 3,998 / 20.3 / 14.03 |
| r2b | r2, tie 0 (nearest only) | 186 | 234 | 1.48 / 4.46 / 29.7 | | 55.6% / 39.1% | 0.188 | 421.3 / 3,997 / 20.4 / 14.03 |
| r3 | r1 + `to` on the path where the blocker meets it | 141 | 189 | 1.03 / 3.83 / 17.4 | 134 / 118 / 82 / 33 / 12 / 9 / 5 / 0 | 55.6% / 38.6% | 0.182 | 422.2 / 4,031 / 19.9 / 14.08 |
| r3b | r3, tie 0 | 138 | 188 | 1.02 / 3.83 / 17.4 | | 55.7% / 38.7% | 0.182 | 422.2 / 4,031 / 19.9 / 14.13 |
| r4 | r3, 1.5–12 m | 147 | 190 | 1.13 / 3.82 / 17.4 | | 55.9% / 38.1% | 0.182 | 422.0 / 4,036 / 19.9 / 14.08 |
| r5 | r3, 1.5–5 m | 156 | 200 | 1.21 / 4.36 / 25.3 | | 55.4% / 39.1% | 0.191 | 421.8 / 4,021 / 19.7 / 14.15 |
| r6 | r3, tie 4 | 143 | 188 | 1.09 / 3.83 / 17.4 | | 55.4% / 38.4% | 0.183 | 422.2 / 4,031 / 19.8 / 14.05 |
| r7 | r3, 3–8 m | 122 | 164 | 0.65 / 3.57 / 17.4 | | 54.7% / 37.3% | 0.184 | 421.1 / 4,033 / 19.8 / 14.23 |
| r9 | r3, 3–10 m | 118 | 171 | 0.71 / 3.64 / 17.4 | | 54.7% / 37.4% | 0.185 | 421.0 / 4,026 / 19.9 / 14.15 |
| **r8 (kept)** | r3, **4.5–8 m** | **96** | 168 | **0.58 / 3.05 / 17.8** | 182 / 115 / 54 / 16 / 12 / 9 / 5 / 0 | 55.9% / 37.9% | 0.184 | 421.0 / 3,992 / 20.0 / 14.38 |
| r11 | r3, 4.5–10 m | 99 | 174 | 0.57 / 3.04 / 17.8 | | 56.1% / 38.5% | 0.186 | 420.4 / 3,983 / 19.9 / 14.35 |
| r10 | r3, 6–8 m | 107 | 190 | 0.59 / 3.21 / 17.4 | | 54.2% / 37.9% | 0.182 | 420.6 / 3,956 / 20.7 / 14.53 |

The place estimate alone (r1, r2) does not move the blocks: the nominal shape is not where the
staging stands its men (marking, the presser, set-piece scenes), and changing the man ripples
through every touch after him. What moves them is blocking the shot on its way to goal: the
staging can then meet it anywhere from 1.5 m to 90% of the way to `to`, and a stretch starting
4.5 m out leaves the blocker that room. Rounds of 4.5–6 m start sit on a plateau (96–107);
the turn-left tie hardly matters (r3/r3b/r6), so it stays at 2 m as the task allows.

**Final read** (`model-verdict.ts stage --set all`, ten `--only` parts, `sum`;
`stage-t1082-final/` against `stage-t1081-final/`):

| read | T840 `final.json` | baseline | T1082 |
|---|---|---|---|
| blocks beyond 1.6 m (of the blocks) | 187 of 406 | 182 of 393 | **96** of 393 |
| blocks needing the lunge | – | 233 | 168 |
| saves beyond 1.6 m | 43 of 224 | 43 of 233 | 43 of 233 |
| events.contest failing matches / mean | 32 / 0.917 | 34 / 0.919 | **19 / 0.949** |
| events.stretchRate failing / mean | 40 / 0.209 | 40 / 0.313 | 40 / 0.301 |
| failing picture limits in 40 matches | – | 244 | 233 |
| long stretches outside 0.8–1.25 (`t1081-clock.mjs`) / their staged time | – | 41.7% / 27.0% | 41.9% / 27.6% |
| most beats within two match minutes | – | 42 | 33 |
| exactness (`fit.exact`, `performed`, `recast`, `validateScript`), failed scripts | – | 0, 0 | 0, 0 |
| links / metres / heavy touches / restarts without a delivery, a match | – | 419.6 / 4,009 / 19.85 / 14.15 | 421.0 / 3,992 / 19.98 / 14.38 |
| mean shot distance / from 30 m+ (scripts) | – | 18.59 m / 1.7% | 18.58 m / 1.7% |

Shot-scene clock rates do not get worse: of the stretches holding a shot 56.3% → 55.9% lie outside
the band (long ones 38.0% → 37.9%), staged time outside 23% → 23%, weighted |ln rate| 0.189 →
0.184. The whole match's long stretches read 41.7% → 41.9% outside (+0.2 pp, one
read each; their staged time 27.0% → 27.6%), and the worst two-minute burst 42 → 33 beats. What stays beyond 1.6 m: corner and set-piece shots, whose
staged men stand in the set-piece scene rather than the shape, and men the shape puts near the path
but the staging has marking elsewhere (26 blocks still 5–18 m out); the staging, which may
not swap the man (MATCH-39), would need the writer to read its scene positions to close them.

Ten prototype details (`write.test.ts`): every blocked open-play shot's `to` lies 4.5–8 m toward
goal (nearer from closer in) and the blocker plays the next beat from it; s02's 89' then holds 37
recorded rows (27 before, other details' last minutes fewer: 230 → 226 over the ten), which the
minute-share test now reads against the minute's 1 + added minutes of play, a half's last minute
holding its added time.

## T1083: where outside-the-box shots are struck (261130)

Measured first, on the tree after T1082 (`st30` at `0f2cc9ca`, the same 40 own matches and host as
T1081/T1082: Xeon Silver 4214, 12 cores, Node v24.22.1). Explore timebox 2 h, started 04:53 UTC;
screening done by 05:00, the final `model-verdict.ts` read 05:00–05:04.

`t1083-shots.ts` writes the scripts of the dumped details (`t1081-details.ts`, 40 matches or the
304-match `--wide` set) without staging and reads their shots as `sequenceRows` does (mean shot
distance and from 30 m+ on scripts), split by recorded place, with the outside shots' metres in
from their band's goal-side edge and from the goal's centre line, the invention a match, and a
check that each shot beat keeps its recorded xG. `T1083_SHOT=depth,near,centre` screens
`NATURAL.shot` without a code edit. Outputs are in `shots-t1083/` (`r40-<candidate>.json`,
`w-<candidate>.json`; `base`/`final` copies of the baseline and the kept change; the baseline files
predate the rename and label the parameters `draws` for `near`).

**What the baseline did** (40 matches, 873 shots; it reproduces `stage-t1082-final` exactly):
mean shot distance **18.58 m** against MATCH-23's 15–18 m (inside its tolerance, 12.4–20.6 m) and
from 30 m+ **1.7%** against at most 10%. T873's `shootingSpot` already keeps outside shots off the
cell's far side: they stand a mean 5.1 m in from the band's goal-side edge (`shotDepth` 10 drawn
evenly), not anywhere in the 18.5 m cell, so the 21.1 m / 27.5% of T840's read no longer holds.

| shots by recorded place (baseline) | n | mean m | p90 m | 30 m+ | m in from the edge | m off the middle |
|---|---|---|---|---|---|---|
| goal area | 35 | 9.21 | 11.39 | 0 | 3.71 | 8.15 |
| rest of the box (half-spaces and central) | 312 | 16.13 | 18.40 | 0 | 8.08 | 7.83 |
| box, wide lanes | 3 | 28.22 | 31.98 | 1 | 9.50 | 23.86 |
| headers | 150 | 13.58 | 16.84 | 0 | 7.03 | 5.97 |
| penalties | 9 | 11.00 | 11.00 | 0 | 5.50 | 0 |
| outside, central (아크 정면) | 207 | 22.52 | 26.78 | 0 | 4.99 | 6.32 |
| outside, half-spaces | 154 | 25.20 | 29.56 | 11 | 5.17 | 12.53 |
| outside, wide | 3 | 33.83 | 37.15 | 3 | 5.34 | 25.27 |

The mean sits 0.58 m above the band. Most of it is the box: box foot shots average 16.1 m and
headers 13.6 m, both standing deep in their cells (8 and 7 m in from the goal-side edge); those are
placed outside `shootingSpot` and are left to a later task. The outside shots' part: their depth
is drawn evenly over 10 m, where real long shots thin out with distance, and they keep whatever
lateral place the ball had (central-cell shots 6.3 m off the middle, more than the 4.6 m an even
spread gives), where real ones gather in front of goal.

**Kept** (`write.ts`, `shootingSpot`, `NATURAL.shot`): the depth is the least of two seeded shares
of 10 m (`near` 2: nearer the edge the more often), and the shot moves a seeded share of half the
way (`centre` 0.5) across its cell toward the goal's middle. Only the point inside the recorded cell
moves; the cell, xG, outcome and every count stay the record's (the exactness reads below).

**Rounds** (`t1083-shots.ts`; mean distance and 30 m+ of all shots; outside shots' mean / p90 and
metres in / off the middle; links, link metres and heavy touches a match):

| candidate (depth, near, centre) | 40: mean / 30 m+ | 40: outside mean / p90 / in / off | 40: links / metres / heavy | 304: mean / 30 m+ |
|---|---|---|---|---|
| 10, 1, 0 (baseline) | 18.58 / 1.72% | 23.75 / 28.46 / 5.07 / 9.10 | 421.0 / 3,992 / 19.98 | 18.16 / 1.31% |
| 10, 2, 0 | 18.03 / 0.46% | 22.43 / 26.50 / 3.64 / 9.07 | 423.2 / 4,010 / 19.63 | 17.72 / 0.47% |
| 10, 1, 0.5 | 18.31 / 1.37% | 23.09 / 27.48 / 4.96 / 7.32 | 424.6 / 3,997 / 20.05 | 17.99 / 0.70% |
| **10, 2, 0.5 (kept)** | **17.87 / 0.46%** | 22.00 / 25.20 / 3.74 / 7.50 | 424.2 / 4,035 / 19.50 | **17.53 / 0.24%** |
| 10, 2, 0.75 | 17.79 / 0.46% | 21.80 / 24.86 / 3.72 / 6.76 | 424.2 / 4,034 / 19.68 | |
| 10, 2, 1 | 17.75 / 0.46% | 21.69 / 24.82 / 3.73 / 6.16 | 423.5 / 4,008 / 19.70 | |
| 10, 3, 0.5 | 17.62 / 0.23% | 21.38 / 24.48 / 3.09 / 7.42 | 423.8 / 3,987 / 20.20 | |
| 8, 1, 0 | 18.30 / 1.15% | 23.08 / 26.80 / 4.37 / 9.05 | 421.8 / 3,984 / 20.30 | |
| 8, 2, 0.5 | 17.70 / 0.34% | 21.58 / 24.70 / 3.29 / 7.49 | 423.3 / 4,011 / 19.85 | |
| 8, 2, 1 | 17.58 / 0.34% | 21.28 / 23.96 / 3.29 / 6.14 | 423.1 / 4,006 / 19.73 | |
| 11, 2, 0.5 | 17.96 / 0.92% | 22.22 / 25.69 / 3.98 / 7.48 | 424.2 / 4,031 / 19.58 | 17.61 / 0.38% |
| 11, 2, 0.75 | 17.88 / 0.46% | 22.03 / 25.38 / 3.98 / 6.75 | 424.3 / 4,037 / 19.50 | |
| 12, 2, 0.5 | 18.05 / 1.26% | 22.42 / 26.21 / 4.19 / 7.48 | 424.1 / 4,020 / 19.80 | 17.69 / 0.49% |
| 12, 2, 0.75 | 17.96 / 0.92% | 22.23 / 25.78 / 4.18 / 6.75 | 424.5 / 4,031 / 19.68 | |
| 12, 2, 1 | 17.92 / 0.57% | 22.12 / 25.66 / 4.18 / 6.14 | 424.2 / 4,036 / 19.63 | |

No candidate failed a script on either set. The depth's shape moves the mean most (a falling
density alone, 10/2/0, brings it to the band's edge); the pull to the middle adds about 0.15 m and
gathers the central shots in front of goal (6.3 → 4.0 m off the middle). The kept candidate is the
smallest that sits inside the band on both sets with the 10 m depth unchanged; deeper (12) or
stronger pulls change the mean by under 0.2 m. Shots from 30 m+ fall to 0.5% (0.2% on 304
matches): still inside their band, the long shots left being those the cell's geometry puts
there (wide cells, the far half-space corner).

**Final read** (`model-verdict.ts stage --set all`, ten `--only` parts, `sum`;
`stage-t1083-final/` against `stage-t1082-final/`):

| read | T1082 | T1083 |
|---|---|---|
| mean shot distance / from 30 m+ (scripts) | 18.58 m / 1.7% | **17.87 m / 0.5%** |
| outside shots: mean / p90, central cells off the middle | 23.75 / 28.46 m, 6.32 m | 22.00 / 25.20 m, 4.04 m |
| exactness (`fit.exact`, `performed`, `recast`, `validateScript`), failed scripts | 0, 0 | 0, 0 |
| failing picture limits in 40 matches | 233 | 233 |
| events.contest failing matches / mean | 19 / 0.949 | 22 / 0.948 |
| offside.consistency failing / mean | 33 / 1.575 | 30 / 1.425 |
| long stretches outside 0.8–1.25 (`t1081-clock.mjs`) / their staged time | 41.9% / 27.6% | 41.9% / 27.6% |
| most beats within two match minutes | 33 | 42 (T1081's level) |
| links / metres / heavy touches / restarts without a delivery, a match | 421.0 / 3,992 / 19.98 / 14.38 | 424.2 / 4,035 / 19.50 / 14.33 |

The picture's limits are unchanged in total; a moved shooter ripples through every touch after
him, so single limits move by a few matches either way (contest +3, offside consistency −3, huddle
longest −4). The linking carries grow by 1.1% in metres (the step to the shooting spot is a link).
On the ten prototype details (`write.test.ts`) the shots average 17.77 m (18.36 m with the depth
drawn evenly and no pull), every outside foot shot stands within 11.5 m of its band's goal-side
edge in its recorded cell with its recorded xG, link metres 36,389 (bound 37,072), and s07 now ends
on a blocked shot at 89:59, after which only the whistle follows.

What remains of the distance: box foot shots (16.1 m) and headers (13.6 m) stand 7–8 m in from
their cells' goal-side edges; a box spot rule like this one would move the mean further toward the
band's middle, outside this task's `shootingSpot`.
