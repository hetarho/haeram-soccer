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

Pending: exact recipe commit and hashes must be reviewed independently before the full cohort run.

## Measurements

Pending execution. No unseen cases are counted as passes.
