---
gusta-kind: ssot
gusta-parent: WEB
gusta-first: [1]
---
# BLIND Unfinished fixture rows
> r1 | Preserve the suspense when an owner checks the league schedule in the middle of a match.

## decisions
- BLIND-1 [o] In shared league fixture rows for the current watch, show a compact neutral indicator and an accessible watching label until presentation ends or the owner explicitly reveals the result (→!WEB-22/50/65). Reveal no final score or post-match links in the row, including accessible names, during that time.
- BLIND-2 [o] Apply this only to the observed own fixture of the active world, including the brief handoff to its presentation. Preserve unrelated fixtures, historical rows and scope, real schedule facts, filters, order, club links and all other navigation (→!WEB-26/58/83). Do not mark the watched game as upcoming.
- BLIND-3 [o] At reveal, restore the ordinary score and any report or material shortcuts on that row without new requests (→!WEB-84). No calendar, simulation, stored record or watch control changes.

## flow
- Watch a match → visit the league fixture list → see a neutral watch marker → reveal or finish → see score and analysis links.

## chg
- r1 261222 initial
