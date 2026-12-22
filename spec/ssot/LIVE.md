---
gusta-kind: ssot
gusta-parent: WEB
gusta-first: [1]
---
# LIVE Live league table during a watched match
> r2 | Let the owner feel the whole round while watching his own league match: his position moves as goals go in here and at the other grounds.

## decisions
- LIVE-1 [o] While the owner watches an own league match of the current round (→!WEB-50, →!MATCH-7), one compact strip in the theatre reads his club's live position, the change from its position before the round, and the latest goal in his division that moved something. It is an addition to →WEB-50's stack and never covers the pitch, score, commentary or the two actions, nor breaks →WEB-17's phone bounds.
  - the live table is the division's table before the round, plus every match of the round in the same division at its score at the presented minute, ordered by the settled league rule including point deductions (→!LEAGUE-3).
  - our own match counts with the score the scoreboard presents, never the settled one.
- LIVE-2 [o] Nothing of the future is shown. No text, accessible label, colour or table row states a goal, score or position later than the presented minute, and nothing says that a settled result exists. Moving the presentation back restores the earlier table. A goal-scene replay (→WEB-105) neither moves nor restarts the live table.
  - goals elsewhere carry minute precision. A goal elsewhere shows from the minute it is recorded in; added time of a half counts at that half's last minutes. The order inside one minute between our goal and another ground's is not claimed.
- LIVE-3 [o] A goal elsewhere that changes our position, or moves a club directly around us, is called once as it happens, naming the scoring club, that match's score and what it does to us. Crossing into or out of a promotion, play-off or relegation place, or taking or losing first place, is marked stronger. Goals which move nothing near us are not called. Several in one minute are summed into one call. The clock never stops for a call. Reduced motion shows the same facts without animation.
- LIVE-4 [o] The strip opens a table dialog: the live rows around our club and the first place, each with live points and goal difference, and the round's other matches in the division with their live scores. It holds the match still while open like the other match dialogs (→WEB-50). Until the match ends, club names in the strip and this dialog are plain text, an exception to →WEB-58, because a team sheet reads the settled round.
- LIVE-5 [o] When the match ends, by playing out or by an explicit result, the after-match area shows how our position moved from kick-off to the final whistle: a step line over the match minutes with the goals that moved us, and one sentence with the best and the final position and how long we held the best one. Penalties applied after the round belong to the settled table beside it and are never presented as a goal's effect.
- LIVE-6 [o] The other grounds' goals travel with the watched playback only. They are read from the matches the round already settled, never re-simulated, change no draw, result or rule, and are not stored in the world, a save or an export. When they are absent (a cup or European tie, a played-through match, an archived replay, or a resumed older playback) the theatre is exactly as before.

## flow
- kick-off with the table before the round → goals here and elsewhere move our position → calls and the table dialog → final whistle → how our position moved

## chg
- r1 261222 initial
- r2 261222 LIVE-4✎ club names linked to team sheets (WEB-58)→plain until the match ends (WEB-58 exception)
