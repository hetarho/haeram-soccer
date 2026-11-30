# Combined match-rating and award calibration

## Recipe and controls

This benchmark repeats T1090's ordered 24-world cohort: eight independently seeded English top-flight
takeovers in each of 1962, 1988 and 2024. It uses the same per-world seed, round order, club ID and
bounded six-worker maximum. Before each round settles, the benchmark calls the same deterministic
match entry point for every scheduled league fixture and captures positive-minute player ratings on
both sides. Those observations are benchmark-only; they do not mutate saved match or season facts.
The subsequent live season close is checked against the archived podium for the current combined
candidate. Each captured league-only grade records the actual settled player rating, minutes, start
status and primary-position line. The record does not retain actual slot-line minutes, so line maxima
by played slot cannot be reconstructed by this recipe.

T1090's retained 24-season distribution and digest are the pinned MATCH@72 / PLAYER@23 baseline
(`ballon-dor-ratings-261130/results.jsonl`, SHA-256
`f58859461058ac1bf2a146463949340970fcbef1c2558fba4dee09245180dabc`). The paired runner measures
the current combined candidate with the previous 0.25 production share and selected full production
share, holding the current settled match records fixed within each world. This isolates the award
production-share effect; it is not a paired MATCH@72 rating control. T1090 retained podium variants,
not per-appearance grade observations, so a historical paired match-grade delta is unavailable. The
artifact's commit and tree hashes identify the complete runtime source and catalog inputs; the table
below calls out the critical calculation and runner inputs. Output is JSONL with each world's grades,
podiums and a completion receipt. This is partial calibration evidence and routes the missing paired
rating baseline and actual slot-line coverage to the host before release.

Run from the reviewed recipe commit with dependencies installed:

```sh
pnpm exec tsx artifacts/benchmarks/rating-award-261201/replay.mts 6 > .tmp/rating-award-261201.jsonl
shasum -a 256 .tmp/rating-award-261201.jsonl
```

### Critical input manifest

| Input | SHA-256 |
| --- | --- |
| replay.mts | `cdbe16aaf6c925db7931c2d329953d3c44b7fc5fd84deb62762dc44712d11ec3` |
| career.testkit.ts | `ece892227350ec0355459c5dece6e666f02fd20380a8f5222418ea7837a9f416` |
| catalogs/src/index.ts | `190dbc48885e2d739793033e0b7914621f13f352811cc3d9b7f885c5ddcd178e` |
| match/rating.ts | `c488d72e782b21f1dee2196b1356518e919cfe8b528147d713ad9d418e7b6078` |
| ballon-dor.ts | `ed436c44ec896988442b2e89ba074ef55e361af74c1eaf44b226a2c2a316bb6c` |
| ballon-dor-award.ts | `c6defc921e388814355304c11dd952ed45300c874cbad862cab599b804b6497f` |
| aggregate/engine.ts | `939b36fa3d50895e6ba6be9157cf3f608e5db6f3b37ad2e60fc104b5d8a2f4e1` |
| season.ts | `429e83076804d1807bdd4e45cc58a21cccce89e577967c119ac67a9236e2485e` |
| match.ts | `fdd1ccaf5386653122494299ff37004dfb2a3ca31b6d477207790ca530df6f30` |
| contracts/detail.ts | `5718fe0e728192e913bd5ddac8bc3fb04abe42c06ae8351be5cba917e4fc8ca0` |
| pnpm-lock.yaml | `a87391a20ae0188dfd50786c13f3b1c4b097cc628eb04718aad1d2c0f38570c8` |

## Independent review

Codex independently reviewed the exact recipe and README hashes shown below before execution and
approved the cohort for partial calibration evidence. The README hash is the reviewed pre-run
snapshot; this file now includes the resulting measurements. Reviewed `replay.mts` SHA-256:
`cdbe16aaf6c925db7931c2d329953d3c44b7fc5fd84deb62762dc44712d11ec3`; reviewed README SHA-256:
`9f82b9acdd0ae9f6c03b0927dbd5befbd7f7d3ea65486c58975d2df69183acd2`. Reviewed commit:
`dd3bd4effacdb5171de36882861728e31c15b806`, tree:
`062cfb156cbc90af7ed4a618a362c7296a3aff80`.

## Measurements

Run on Node `v26.8.1`, tsx `4.23.15`, macOS arm64; match model `scripted-aggregate-11`. The
reviewed runner completed all 24/24 worlds with zero failures. Output JSONL SHA-256:
`57abe96bbd337d91da067f47b34e514c07d9f1bea9803bb995e67e85a6889828`. It contains 12,159 positive-
minute grades from 897,955 league minutes, on both sides. The result digest identifies this run;
parallel worker completion order can change JSONL line order and digest.

The reviewed runner's inline aggregate collapsed player IDs reused across seeds. The reproducible
postprocessor `summarize.mts` groups by seed and player ID; its corrected counts are 442 player-seasons
and 274 starter seasons. Its SHA-256 is `4e8ed390425e4acac5ff9ada10959f8340e2b96efe14b4e444a3626f09cc8861`.
These figures replace the raw runner's `uniquePlayers` and starter counts. The postprocessor was added
after the heavy run and is not a hashed cohort input.

## T1123 screen

The six requested cohort indexes (2, 7, 10, 12, 17, 21; zero-based) were replayed with the reviewed
recipe using the retained candidate rating code. Individual raw outputs are retained as
`candidate-sample-<index>.json`. Recipe SHA-256 remains
`cdbe16aaf6c925db7931c2d329953d3c44b7fc5fd84deb62762dc44712d11ec3`; candidate
`match/rating.ts` SHA-256 is `517753e2bbbdc5bd5dea96dcbd4ee1396d5507d943b521f04ff835eb6b97910f`.
The baseline 24-world study above used the same recipe and original rating input hash
`c488d72e782b21f1dee2196b1356518e919cfe8b528147d713ad9d418e7b6078`.

| Seed | rated appearances | league minutes | pooled mean | overall max | DF max | GK max |
|---|---:|---:|---:|---:|---:|---:|
| 1962-3 | 418 | 37,437 | 6.727 | 7.363 | 7.003 | 7.363 |
| 1962-8 | 418 | 36,944 | 7.209 | 8.201 | 7.125 | 6.777 |
| 1988-3 | 494 | 37,608 | 6.519 | 6.954 | 6.954 | 6.839 |
| 1988-5 | 494 | 37,539 | 6.772 | 7.889 | 6.974 | 7.212 |
| 2024-2 | 607 | 37,314 | 6.992 | 7.825 | 7.235 | 7.825 |
| 2024-6 | 608 | 37,572 | 6.699 | 7.168 | 7.168 | 7.106 |

Across the six worlds, 3,039 grades cover 224,414 league minutes. The appearance-weighted mean is
6.737, minute-weighted mean 6.818, and the 68 eligible starter-season means have a median of
6.836. Per-world means span 6.519–7.209; the overall eligible top-flight maximum spans 6.954–8.201,
DF 6.954–7.235 and GK 6.777–7.825. This clears the pooled and starter targets in this screen; the
low-era 1988-3 pooled mean and DF/GK maxima remain low, while 1962-8's 7.209 mean is high. The
sample is only six of 24 worlds and does not establish the full-cohort ranges.

With the existing PLAYER-27 r24 anchor and full production share, winners in this screen are
FW/MF/DF/GK 2/3/1/0; podium places are 11/6/1/0. The 18 podium rating means span 7.4–8.4,
with rating points 125–217 and none at the 240 cap. The comparison using 25% production has the same
winner mix 2/3/1/0 and podium mix 9/8/1/0, so full production moves two podium places from FW to MF
without changing winners or compressing the upper rating points. Keep r24, its 240 cap, assist term,
class, eligibility, honours and ties. No `BALLON_DOR_CONFIG.rating` edit is indicated.

The requested baseline table in the 24-world measurement has selected-index pooled means
6.170–6.807, overall maxima 6.543–7.912, DF maxima 6.543–7.175 and GK maxima 6.385–7.252.
The new screen is directionally higher and brings ordinary means into target, while DF and GK
maxima still miss parts of their 7.5–7.9 target. The first lift candidate (all upper weights
0.75/0.75/0.85/0.95) made the synthetic two-goal and hat-trick fixtures both clamp to 10.0. The
retained candidate lowers only FW's upper weight to 0.50; its fixture scores are 9.7 and 10.0,
preserving separation. These are not paired grade deltas: the retained
baseline report has summary rows, not raw per-appearance values for the selected indexes. T1124
owns the full replay and final cohort assessment.

Raw result SHA-256 values: index 2 `91ee9f69bbc18a4e6f54b4cef5884d313086cd314370a4b48ffbfccd117e72f5`,
7 `1038a1aae278ce58a34a7d4e5fb43598829f7ee57d1c2f04116fd05f21d1bc3c`,
10 `9636b4bf2fea16be9682ec5627a092dfb7dfc3d53627b8d417552890f7bf7d78`,
12 `4c85e5c8fcdaf7efb1680a3992a52b73e770b8e7f21ae541ad138af4c89d40c3`,
17 `c12f6453f168d52e0a4112f01d96a7cdec1dc657c8fb48634dd585ceed24ee58`,
21 `6f3d090983be61e95a7f3d46111b847dc17d0045bd55107abd22e23a98b33dad`.

| Measure | Observed | Target / note |
| --- | ---: | --- |
| Appearance-weighted mean | 6.355 | 6.6–6.9, miss |
| Minute-weighted pooled mean | 6.421 | diagnostic |
| Starter median (1,350+ minutes, majority starts) | 6.440 | 6.6–7.1, miss |
| Starter middle half | 6.208–6.672 | middle 50% of 274 player-seasons |
| Top-flight maximum, across 24 worlds | 6.543–7.912 | around 7.7–8.3; several cases miss |
| DF maximum, 1,350+ league minutes | 6.518–7.175 | around 7.5–7.9, miss |
| GK maximum, 1,350+ league minutes | 6.197–7.252 | around 7.5–7.9, miss |
| Candidate podium ratings in 7.5–8.3 band | 44/72 (61.1%) | 28 below 7.5, none above 8.3 |

Candidate award share results over 24 seasons: FW/MF/DF/GK winners `18/5/1/0`; podium places
`56/13/3/0`. The 0.25 production-share variant on the same current match records elected
`17/5/2/0`, with podium places `56/12/4/0`. T1090's retained MATCH@72 / PLAYER@23 result was
`18/5/1/0`; its retained output does not contain match-by-match grades, so no paired rating delta
is available. Of 28 candidate podiums below 7.5, positions were ST 11, RW 7, RM 3, LW/CM/LM 2 each
and CB 1; no podium exceeded 8.3.

Each world's pooled mean, maximum rated league mean, and DF/GK maximum at 1,350 rated league minutes:

| Seed | Mean | Top-flight max | DF max | GK max |
| --- | ---: | ---: | ---: | ---: |
| 1962-1 | 6.435 | 6.863 | 6.518 | 6.395 |
| 1962-2 | 6.568 | 7.282 | 6.598 | 6.844 |
| 1962-3 | 6.363 | 6.897 | 6.573 | 6.853 |
| 1962-4 | 6.352 | 6.705 | 6.705 | 6.485 |
| 1962-5 | 6.400 | 7.169 | 7.169 | 6.271 |
| 1962-6 | 6.252 | 6.831 | 6.831 | 6.445 |
| 1962-7 | 6.456 | 7.017 | 7.017 | 6.617 |
| 1962-8 | 6.807 | 7.912 | 6.679 | 6.385 |
| 1988-1 | 6.348 | 6.636 | 6.636 | 6.300 |
| 1988-2 | 6.463 | 6.990 | 6.757 | 6.197 |
| 1988-3 | 6.170 | 6.543 | 6.543 | 6.439 |
| 1988-4 | 6.485 | 7.019 | 7.019 | 6.495 |
| 1988-5 | 6.405 | 7.577 | 6.557 | 6.734 |
| 1988-6 | 6.401 | 7.054 | 7.054 | 6.756 |
| 1988-7 | 6.358 | 6.900 | 6.900 | 6.860 |
| 1988-8 | 6.466 | 7.162 | 6.914 | 6.369 |
| 2024-1 | 6.308 | 6.797 | 6.797 | 6.532 |
| 2024-2 | 6.597 | 7.252 | 6.744 | 7.252 |
| 2024-3 | 6.377 | 7.163 | 7.163 | 6.789 |
| 2024-4 | 6.440 | 6.877 | 6.877 | 6.737 |
| 2024-5 | 6.304 | 7.175 | 7.175 | 6.969 |
| 2024-6 | 6.329 | 6.705 | 6.705 | 6.660 |
| 2024-7 | 6.325 | 6.945 | 6.709 | 6.945 |
| 2024-8 | 6.695 | 7.273 | 7.051 | 6.971 |

The 2024/25 real-league leaders provide individual examples only, not a pooled-mean target: Salah
7.78, Kimmich 7.91 and Zaccagni 7.34 ([Sofascore's published list](https://www.sofascore.com/news/sofascore-player-of-the-season-2024-25-full-list-of-winners)).
The eight 2024 cohort's highest game FW mean was 7.273; DF maxima were 6.705–7.175 and GK maxima
6.532–7.252. The earlier T1075 two-seed controls (FW 7.289/7.456, DF 7.225/7.254) are different
seeds and remain context, not a paired comparison.

Recommendation: retain the current coefficients provisionally and do not retune in this task. The
measured means and starter/podium bands miss their stated ranges, while the required matched
MATCH@72 / PLAYER@23 rating baseline and actual slot-line minutes are absent. Route both gaps to the
host before release; any coefficient change needs SSOT planning. This is partial calibration evidence,
not a full combined release recommendation.
