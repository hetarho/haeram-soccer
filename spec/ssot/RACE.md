---
gusta-kind: ssot
gusta-parent: WEB
gusta-first: [1]
---
# RACE League scenarios
> r1 | Let an owner find the scoreline needed to climb the table and see how a rival can spoil it.

## decisions
- RACE-1 [o] In the live own league’s 일정·결과, an optional scenario opens for the earliest round with unplayed fixtures, even when the results list is showing a different round (→!WEB-65). Keep actual scores, round controls and official standings intact.
- RACE-2 [o] Show that round’s opponents. Let the owner set, change and clear exact home and away goals independently per pending game and reset the whole scenario. An untouched game stays unplayed. Explicit 0–0 counts as a draw. A bye and a settled fixture take no input.
- RACE-3 [o] Label the exercise and all projections as hypothetical. For the owner, compare current and projected rank, net points and division zone immediately as scores change. Show where rivals would stand so a change is traceable. Rank from actual standings including deductions with the official tiebreaks and zones (→!LEAGUE-1/2/16). Never claim a final promotion or relegation.
- RACE-4 [o] Keep this a local scratchpad, with no simulation, saved change or progression effect. Discard stale projections on world, year, division, roster of fixtures, results or standing changes. Hide it when there is no valid round or the table is unavailable.

## flow
- League 일정·결과 → try the next round → set a score → compare ranks → change a rival result or reset.

## chg
- r1 261221 initial
