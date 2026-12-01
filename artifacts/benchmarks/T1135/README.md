# Permanent careers before and after takeover

## Final transfer ranking

The shipped calibration is commit `6e071d0d8`. A club buying for a starting
place weighs the fee and three seasons of wages more heavily when comparing the
players it can afford. The existing value weight changed from 0.50 to 0.75.
The same football and financial rules apply to every player.

| Four generated histories, 105 closed seasons and 87 awards per version | Released baseline | First candidate | Final calibration |
| --- | ---: | ---: | ---: |
| Distinct winners | 75 | 77 | 73 |
| One observed permanent employer | 53 | 22 | 15 |
| Eight or more observed permanent employers | 1 | 15 | 6 |
| At least one five-season spell | 71 | 66 | 61 |
| Moves in successive seasons at any age | 13 | 37 | 31 |
| Moves in at least three consecutive seasons at ages 24–30 | 0 | 2 | 2 |
| Moved at ages 24–30 into a club where they won | 1 | 16 | 23 |
| Won for multiple clubs / repeat winners | 0/6 | 1/10 | 3/12 |

In the final calibration 15 winners had one observed employer, 11 had two and
47 had three or more. The one same-window paid resale among 164,236 paid
moves in generated history was a required financial sale. The three owned
seasons at `POR:0:0:3` had three distinct winners, each with a five-season
spell, and zero same-window resales among 3,927 NPC paid moves. Archived clubs
matched all 261 generated and nine owned podium places. These are observed
careers, including players still active or already senior when observation began.

In the production-founding world `tr01-lived`, `BEL:0:0:8:y:1962:2` won in
1965/66 for his Belgian club. He moved for fees at ages 21 and 22 and won again
in 1969/70 for `ENG:0:0:13`. The four `tuned-tr01-*.json` files retain the
complete comparison and its acquisition histories from the committed source
`6e071d0d8`. All phase records, including the three owned seasons, matched the
trial on `b2e52581e` with the one weight override. The earlier `candidate-*.json`
files and findings below describe the first candidate at weight 0.50.

A fifth world, `tr01-held-out`, was run after selecting the weight. From the
normal 1930 founding through the opening of 1985 it closed 48 seasons and
awarded 30 trophies in each version. The baseline had 16 of 22 winners with one
observed employer and zero of seven repeat winners with multiple award clubs.
The selected calibration had eight of 23 with one employer, 22 of 23 with a
five-season spell and one of six repeat winners with multiple award clubs.
Three of its winners had at least eight employers.
`held-out-baseline.json` and `held-out-final.json` preserve both replays.

A separate market sample used `scripts/market-seasons.ts`, fresh starts in 1965
and 1995, two burn-in seasons, two measured seasons and seeds 0–1 in each era.
At weights 0.50 and 0.75 the earlier era recorded 210 and 222 loans, respectively,
and the later era recorded 399 and 438. Each recorded loan had a corresponding
return. Among 3,612 lower-division top-three player observations per era, moves
up a division changed from 147 to 171 and from 336 to 325. Both versions fell
below the long-term WORLD-16 targets in this short sample. The largest transfer
values relative to the record varied from 2.02 to 2.83 across these runs.


T1135 measures the combined changes in T1132 (same-window resale protection), T1133
(funded starting-XI upgrades) and T1134 (award-time attribution). Each pair uses the same
seed, era, closing season, released match-model selection and owner choices.

## Effect on recorded career fixtures

In the 2024 `season-archive` test, the preceding release and the changed market
start with identical player registrations. After the first round, 418 and 553
players respectively had switched from one club to another. The 40 matches
sampled before the window produced the same record digest, `f0452be8164f4b3a`.
The first two played rounds produced `2e8b03f9addc8e4d` on the preceding
release and `14528e7702116700` on the changed market.

Restoring only `npc-market.ts` and `npc-listings.ts` from `9cc8c50f2` on
candidate `dcc3c5e4c` reproduced the previous registrations, two-round digest
and all six preceding portable fixtures. The canonical fixture recorder on the
changed market updated four expected outputs. The six scenario inputs were identical.

## Replay

Run from this checkout with dependencies already prepared. Use the same Node and tsx
installation for both sides. The first argument selects the sample below. The optional
third argument labels the source of a Git archive with its full SHA. Measured on
Intel Xeon Silver 4214 under shared host load with Node 24.22.1 and tsx 4.23.15.
The candidate ran from the task worktree and the baseline from an archive of its
packages. Both used match revision `scripted-aggregate-11`. Wall times in the JSON
are for replay accounting and vary with contention.

```sh
baseline=93e8ed00d7039a1eacc8af8cd4633032a2890c4d
candidate=4f9d58d3822b5623173117ba2afc7f49e64244be
runner="$PWD/node_modules/.bin/tsx"
out="$(mktemp -d)"
mkdir -p "$out/base/scripts" "$out/candidate/scripts"
git archive "$baseline" packages | tar -xf - -C "$out/base"
git archive "$candidate" package.json packages | tar -xf - -C "$out/candidate"
cp scripts/measure-transfer-careers.ts "$out/base/scripts/"
cp scripts/measure-transfer-careers.ts "$out/candidate/scripts/"
ln -s "$PWD/node_modules" "$out/base/node_modules"
ln -s "$PWD/node_modules" "$out/candidate/node_modules"
for seed in tr01-a tr01-b tr01-c tr01-lived; do
  "$runner" "$out/base/scripts/measure-transfer-careers.ts" "$seed" "$out/baseline-$seed.json" "$baseline"
  "$runner" "$out/candidate/scripts/measure-transfer-careers.ts" "$seed" "$out/candidate-$seed.json" "$candidate"
done
```

| Seed | Founding | Ownerless played seasons | Owned played seasons |
|---|---:|---|---|
| tr01-a | 1996 | 1996–2015 (20) | — |
| tr01-b | 1966 | 1966–1985 (20) | — |
| tr01-c | 1986 | 1986–2017 (32) | — |
| tr01-lived | 1930 | 1930–1938 and 1946–1969 (33) | 1970–1972 (3) |

Season numbers are starting years. The three fresh worlds have no buildup before
founding. The lived world has the production founding and the 1939–1945 wartime break.
The replay advances the ordinary day loop up to the final round, reads registrations,
and advances the close. Ownerless matches use results-only fixtures. After takeover the
ordinary match path supplies match ratings. Both paths read the natural archived award.

The 1970 takeover requests `POR:0:0:3` with oil wealth, no traits, default direction
and all seven responsibilities delegated. There are no injections, dividends or
business stake. The JSON records the actual club. A replacement is needed only if
the preferred club is unavailable or unaffordable.

## Reading the data

- Each JSON file carries its source SHA, runtime, catalog, match-model metadata,
  season list, cohorts and all podium places. For winners it preserves their stable
  IDs, every observed win, ordered employers at each win and at the end, permanent
  moves, spells and bid outcomes. Dates use the season year and days from 1 August.
- A senior employer is the parent while a player is on loan. The census reads first
  teams at founding, season opening and immediately before each close. A move observed
  by both the transfer and free-agent callbacks is counted once. A release ends the
  spell, and a later signing with an earlier employer starts a new spell. A change
  found only by the census specifies the first date observed at the new club and
  stays out of dated-move metrics.
- Founding squads start left-censored. A census-only spell start is the first
  observed date. An open spell is right-censored at the phase boundary. If a player
  leaves active play without a retained retirement date, the last close and next
  opening bound the retirement. The war gap has no playing observations. A player
  retained at both ends can have elapsed tenure across the gap, during which there
  are no transfers. A five-season spell is at least five elapsed season anniversaries
  from the known or observed start. Unknown end dates from a census-only move give
  no duration for that spell.
- The phase denominator for NPCs is distinct players observed at an NPC permanent
  employer during that phase. For the owned phase, employers and spells include
  each cohort member's observed pre-takeover career. Successive-season moves and
  resales count inside the reported phase. The NPC-wide transaction counters exclude
  deals involving the owner's club. The winner rows include their full observed
  careers, including owner-club moves if any.
- A same-window paid resale is a paid permanent arrival followed by a paid permanent
  departure from the acquiring club during the same summer or winter window.
  `forcedResales` counts sell-down and forced-sale listing reasons among those
  departures. Successive-season movers had a dated permanent employer change in both
  of two adjacent season years. A prime arrival into an award club is a dated
  permanent move at age 24–30 into a club where the player subsequently wins while
  still registered under that permanent employer.
- The independent closing registration read keeps actual playing club and permanent
  parent as separate columns. If a podium player is absent from the playing rosters,
  the comparison uses his most league appearances for one team with stable club ID
  as the tie-break. `expected` records the comparison club separately from the
  archive's `club`. A later transfer or loan return does not enter this comparison.

The samples are descriptive. They include few repeat winners, particularly in the
three owned seasons. The task's UEFA awards history and CIES tenure census provide
context for cross-club wins and long spells. Neither defines a quota for a seeded
simulation or an expected prevalence for the full NPC cohort.

## Matched results

Each cell reads baseline → candidate. Career groups count distinct players per world.
The winner employer count is shown in one/two/three-or-more order and sums to its denominator.

| Sample | Winner employers | Five-season spells | Successive-season movers | Same-window paid resellers | Repeat winners with multiple award clubs / all repeat winners | Prime arrivals at later award club |
| --- | --- | --- | --- | --- | --- | --- |
| 1996–2015 fresh | 14/2/4 → 7/1/11 | 19/20 → 16/19 | 4/20 → 9/19 | 2/20 → 0/19 | 0/0 → 0/1 | 0/20 → 2/19 |
| 1966–1985 fresh | 14/1/2 → 7/1/11 | 15/17 → 15/19 | 1/17 → 7/19 | 0/17 → 0/19 | 0/3 → 0/1 | 0/17 → 5/19 |
| 1986–2017 fresh | 14/4/7 → 7/1/17 | 24/25 → 23/25 | 6/25 → 14/25 | 4/25 → 0/25 | 0/2 → 1/7 | 1/25 → 5/25 |
| 1930–1969 lived | 11/0/2 → 1/4/9 | 13/13 → 12/14 | 2/13 → 7/14 | 1/13 → 0/14 | 0/1 → 0/1 | 0/13 → 4/14 |
| 1970–1972 owned | 1/1/0 → 1/0/2 | 2/2 → 2/3 | 0/2 → 0/3 | 0/2 → 0/3 | 0/1 → 0/0 | 0/2 → 1/3 |

NPC-only transaction metrics exclude the owner’s club. All figures count players except the last two columns.

| Sample | NPCs | NPC employers (one/two/three-or-more) | Five-season spells | Successive-season movers | Same-window paid resellers | Resale events / paid moves | Forced or sell-down resale events |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1996–2015 fresh | 38,992 → 37,874 | 31,132/3,429/4,431 → 24,234/4,749/8,891 | 14,550/38,992 → 12,348/37,874 | 2,547/38,992 → 6,253/37,874 | 1,979/38,992 → 2/37,874 | 4,073/18,372 → 2/40,135 | 0 → 2 |
| 1966–1985 fresh | 38,589 → 37,787 | 31,735/3,697/3,157 → 26,472/4,956/6,359 | 15,105/38,589 → 13,463/37,787 | 1,694/38,589 → 4,123/37,787 | 995/38,589 → 1/37,787 | 1,823/10,536 → 1/23,804 | 0 → 1 |
| 1986–2017 fresh | 55,326 → 53,540 | 43,697/5,140/6,489 → 33,901/6,485/13,154 | 23,393/55,326 → 20,040/53,540 | 3,936/55,326 → 9,587/53,540 | 2,687/55,326 → 1/53,540 | 5,940/28,473 → 1/67,515 | 0 → 1 |
| 1930–1969 lived | 58,725 → 57,728 | 47,232/6,679/4,814 → 40,243/8,396/9,089 | 28,114/58,725 → 26,646/57,728 | 2,464/58,725 → 5,473/57,728 | 1,329/58,725 → 0/57,728 | 2,232/14,858 → 0/32,280 | 0 → 0 |
| 1970–1972 owned | 15,468 → 15,538 | 11,920/2,039/1,509 → 9,726/2,614/3,198 | 6,357/15,468 → 5,730/15,538 | 240/15,468 → 603/15,538 | 153/15,468 → 0/15,538 | 224/1,495 → 0/3,370 | 0 → 0 |

Career-status cells show retired without a founding censor / retired with a founding censor /
still active or unattached at the boundary / interval missing or bounded. The last count can
overlap another category. The JSON also gives the founding-censored total.

| Sample | Winner career status | NPC career status | Podium clubs matching independent read | Rated podium places | Unattached places | Places playing for a loan club |
| --- | --- | --- | --- | --- | --- | --- |
| 1996–2015 fresh | 1/11/8/6 → 0/12/7/5 | 17,207/9,891/11,894/4,172 → 15,555/9,880/12,439/4,496 | 60/60 → 60/60 | 0 → 0 | 0 → 0 | 0 → 0 |
| 1966–1985 fresh | 0/13/4/9 → 2/14/3/8 | 16,995/9,898/11,696/3,688 → 15,976/9,894/11,917/3,902 | 60/60 → 60/60 | 0 → 0 | 0 → 0 | 0 → 0 |
| 1986–2017 fresh | 5/13/7/8 → 5/12/8/8 | 33,610/9,922/11,794/5,744 → 31,307/9,922/12,311/6,697 | 96/96 → 96/96 | 0 → 0 | 0 → 0 | 0 → 0 |
| 1930–1969 lived | 5/0/8/4 → 7/0/7/0 | 37,313/9,922/11,490/7,815 → 36,110/9,922/11,696/8,197 | 45/45 → 45/45 | 0 → 0 | 0 → 0 | 0 → 0 |
| 1970–1972 owned | 1/0/1/1 → 0/0/3/0 | 3,932/0/11,536/275 → 3,683/0/11,855/327 | 9/9 → 9/9 | 9 → 9 | 0 → 0 | 0 → 0 |

## Findings

The generated samples contain 87 awards on each side. Five-season spells were
observed for 71/75 baseline winners and 66/77 candidate winners. One observed
employer fell from 53/75 to 22/77 and successive-season movers rose from 13/75
to 37/77. Prime moves into a later award club rose from 1/75 to 16/77.
Same-window NPC resale events fell from 14,068 of 72,239 paid moves to 4 of 163,734.
All four remaining resales had the forced-sale or sell-down exception. There were
no same-window paid resales among the 77 candidate winners.

Five or more observed employers rose from 7/75 winners to 29/77. Eight or more
rose from 1/75 to 15/77, with a maximum of 15 on the candidate. Each sample
included 38 winners observed since youth intake. Within that group one employer
fell from 30 to 6 and eight or more rose from 0 to 11. Careers still active at
the boundary can acquire further employers. Using only permanent moves at ages
24–30, 2/77 candidate winners moved in three or more consecutive seasons,
compared with 0/75 on the baseline. One candidate winner moved in six.

- In the production 1930–1970 history, `ITA:0:0:0:y:1954:2` played for one club
  throughout 5,844 observed days. `GER:0:0:5:y:1960:0` moved for a fee at age 25 in
  August 1967 from `GER:0:0:5` to `GER:0:0:12` and won there that season.
- Across the generated candidate worlds, one of ten repeat winners won for more
  than one club, compared with zero of six baseline repeat winners. The candidate
  `GER:0:0:9:y:2005:0` won in 2012/13 for `FRA:0:0:12` and 2017/18 for `ITA:0:0:11`,
  after a paid winter arrival at each, aged 24 and 29. This is also the high-turnover
  end of the sample. He had ten observed employers and his longest observed spell
  was 1,235 days.
- Both sides took over `POR:0:0:3` and closed all three owned seasons. The candidate
  `FRA:0:0:2:y:1959:2` moved from `POR:0:0:6` to `POR:0:0:15` for a fee at 30 as a
  sell-down and won there that season. The candidate
  `ITA:0:0:14:y:1958:2` remained at one observed club for 5,479 days. Owned-phase
  NPC resale events fell from 224 in 1,495 paid moves to zero in 3,370. The three
  candidate owned winners were distinct and all three careers were still active
  or unattached at the cutoff.
- The independent registration read matched all 261 generated and all nine owned
  podium places on each side. The sampled podiums included no borrower or unattached
  player. T1134's focused regressions cover the attribution cases the sample missed.

NPC paid moves more than doubled in every pair, while the fraction of NPCs who
moved in successive seasons also rose. More funded buyers considering a real XI
upgrade provides a plausible cause. Seeded play also changes who wins and who is
available, so these matched paths cannot apportion that increase among the
T1132–T1134 changes. The four histories and one short takeover are insufficient
to estimate a realistic population rate or select a narrower tuning change.
Keep the measured market settings and record the heavy-mover tail for review.
