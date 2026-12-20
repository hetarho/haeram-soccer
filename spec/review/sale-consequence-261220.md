# REVIEW sale-consequence-261220
> st:converted@261220 | scope:apps/web/src/widgets/event-center/ui/EventCenter.tsx packages/contracts/src/source-messages.ts apps/web/public/presentation/locales apps/web/src/pages/club/ui/EventCenter.test.ts | at:f98c417 | base:ARCH@57

## summary
- An incoming bid's card states what accepting it does to the squad, the manager's XI and the club's cash before the owner presses 수락하고 매각.

## findings
- F1 [o] P2 apps/web/src/widgets/event-center/ui/EventCenter.tsx:84-205,514-530: the incoming-bid card (also the 결재함 review, apps/web/src/pages/club/ui/Rich.tsx:339-340) shows the player, buyer, fee, current terms and any coach release cost, and its accept button sends `respond-bid` at once. It does not state the squad size after the sale, whether he is in the manager's current XI, or the cash after the sale, although the engine's sale (packages/engine/src/transfers.ts:425-463) credits the fee, ends a playing-coach role at its release cost, and opens a manager need when he was a starter or the squad drops under 20. WEB-37 asks a player sale to confirm spend, departures, tactic and squad-size changes. ← the owner sells a starter without being told he is one →T1214

## notes
- The owner invoked gusta-yammy for six hours at product scope (tag yh20k6q3, base f98c417714768ff27bb805257cfc73fa840b8cf8, deadline 2026-12-20T20:02:22Z). The coordinator adopts this bounded UX change as a candidate on its own. No release or integration into main without the owner's selection.
- Evidence: a read-only UX scout read the cited code; the coordinator confirmed transfers.ts:425-465 and EventCenter.tsx:510-532 and WEB-37 (spec/ssot/WEB.md:185) at f98c417.
- Allowed change: for a pending incoming permanent bid, add rows for cash after acceptance (fee minus any coach release cost), squad size before → after, and whether he is in the current XI, using the same predicates the sale uses (`activePlayers`, `ownStarters`, `playingCoachDepartureCost`). New copy only as message IDs with named parameters in every pack; reuse an existing ID where one already says the same thing. No command, answer, delegation, loan or outgoing-bid change.
- Expected effect: the card of a bid for a starter reads the starter status, squad n → n−1 and cash after. Measure by extending the EventCenter component case that reads our player's terms; it fails before and passes after.
- Verification: ARCH-30 task checks via `vibe check --tier task` (lint and validate:i18n included), then `pnpm run verify:batch` on the integrated candidate. Roll back by omitting this candidate.
