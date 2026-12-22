# REVIEW ticket-popover-gate-261220
> st:converted@261220 | scope:apps/web/src/entities/office/ui/ClubSettingControl.tsx apps/web/src/entities/office/index.ts apps/web/src/pages/club/ui/StrategyBoard.tsx apps/web/src/pages/club/ui/StrategyBoard.test.ts | at:f98c417 | base:ARCH@57

## summary
- The board's ticket-price popover states the home crowd and gate income forecast for the drafted price, the same rows the topic page's ticket editor shows.

## findings
- F1 [o] P2 apps/web/src/pages/club/ui/StrategyBoard.tsx:629-643: the ticket `CardControl.preview` returns the step's summary words only ("the gate forecast stays on the topic page", a T1184 implementation note). The topic page's editor, apps/web/src/entities/office/ui/ClubSettingControl.tsx:574-597, shows 예상 홈 관중 low–high and 예상 홈 수입 low–high from `office.ticketGates[price]` for the same draft. WEB-116 requires the popover to state what the drafted step does as the topic page's editor shows it, and the popover sends the change once the choice is pressed. ← the one direct lever on match income applies without its income consequence →T1209

## notes
- The owner invoked gusta-yammy for six hours at product scope (tag yh20k6q3, base f98c417714768ff27bb805257cfc73fa840b8cf8, deadline 2026-12-20T20:02:22Z). The coordinator adopts this bounded UX change as candidate 2 only. No release or integration into main without the owner's selection.
- Evidence: a read-only UX scout read the cited code; the coordinator confirmed StrategyBoard.tsx:625-643, ClubSettingControl.tsx:570-600, WEB-116 (spec/ssot/WEB.md:199-203) and the T1184 note at f98c417.
- Allowed change: extract the two forecast rows into one shared entities/office component, used by the topic editor (same markup and IDs) and returned as the ticket popover's `facts`. Reuse copy.ClubSettingControl.02739c722e, af70cdc2c5 and 34a401372c; no new copy. Commit timing, the absence of a cost row for the ticket, the WEB-119 dimming and legacy custom tickets stay as they are.
- Expected effect: drafting a ticket step in the popover shows 예상 홈 관중 and 예상 홈 수입 for that price. Measure by a StrategyBoard component case that fails before and passes after.
- Verification: ARCH-30 task checks via `vibe check --tier task`, then `pnpm run verify:batch` on the integrated candidate. Roll back by omitting this candidate.
- T1209 result. The new StrategyBoard case drafts ticket step 0 and expects 예상 홈 관중 and 예상 홈 수입 with the `officeRead(w).ticketGates` figures; on the pre-change files it fails (the popover states no forecast rows) and it passes after. One shared `TicketGateRows` component in entities/office renders the rows for the topic editor and as the popover's `facts`; copy IDs are reused and no message was added. Diff: 4 code/test files, 61 insertions and 21 deletions.
- Independent review by claude-yr02 (Claude Sonnet) of codex-yw02's submission, approved: commit timing, take-back warning, WEB-119 dimming, legacy custom tickets and the absent ticket cost row are untouched. The first worker dispatch left the fail-before unobserved and the acceptance open; the coordinator committed its unchanged edits as WIP 024326c9e so the same attempt could resume, and the worker then observed and recorded it.
- ARCH-30 task checks (typecheck, lint, format, i18n, 22 affected unit files with 285 tests) passed at submission; integration ran spec lint and StrategyBoard.test.ts. `pnpm run verify:batch` passed on the integrated candidate 490ea972a8bafa4c27aede0bc99d40511b31fb44: 588 files, 4903 tests passed, 3 skipped, 0 failures, 617 s.
- Remaining limits. No browser or E2E run; the popover's height at 360×740 (WEB-63) was not observed, and the popover scrolls.
