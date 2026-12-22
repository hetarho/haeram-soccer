# REVIEW facility-shortfall-261220
> st:converted@261220 | scope:apps/web/src/pages/club/ui/FacilityWork.tsx apps/web/src/pages/club/ui/FacilityWork.test.ts | at:f98c417 | base:ARCH@57

## summary
- When the club cannot afford the next facility work, the board states its cost and the cash it would leave, instead of a sentence without an amount behind a disabled button.

## findings
- F1 [o] P2 apps/web/src/pages/club/ui/FacilityWork.tsx:317,342-346,378-384: the start button is disabled while `!preview.affordable`; its note copy.InvestmentView.59cd37be3b says only that cash is short, and the automatic continuation's `facility.auto.awaitingFunds` note says the same without an amount. The next step's cost (`next.cost`) and `preview.cashAfter` appear only in the quote dialog, which opens only from that disabled button; no other facility surface shows them. WEB-37 asks actions to state their consequence before commit and WEB-102 asks unavailable choices to state the actual guard. ← the owner is told he is short but not by how much, and has no way to find out →T1210

## notes
- The owner invoked gusta-yammy for six hours at product scope (tag yh20k6q3, base f98c417714768ff27bb805257cfc73fa840b8cf8, deadline 2026-12-20T20:02:22Z). The coordinator adopts this bounded UX change as candidate 4 only. No release or integration into main without the owner's selection.
- Evidence: a read-only UX scout read the cited code and ran `pnpm exec vitest run apps/web/src/pages/club/ui/FacilityWork.test.ts` (3 passed); the coordinator confirmed FacilityWork.tsx:310-350 and 374-388 and WEB-37/WEB-102 at f98c417.
- Allowed change: when the next work is unaffordable, and when the continuation is awaiting funds, render the quote's existing cost and cash-after rows (copy.InvestmentView.8195d755b6 and 5f3f7a7be9) under the note, from one small component shared with the quote dialog. No new copy, command, engine or rule change; the button stays disabled and the quote → confirm flow and ECON-43 manual first start stay.
- Expected effect: with cash below the next cost, the facility row shows the cost and a negative cash-after. Measure by a FacilityWork component case that fails before and passes after.
- Verification: ARCH-30 task checks via `vibe check --tier task`, then `pnpm run verify:batch` on the integrated candidate. Roll back by omitting this candidate.
- T1210 result. With cash below the next training-ground step's cost, the facility control now shows 공사비 and 재정 · 구단 잔고 as cash before → after (negative) under the existing note, through one shared `WorkFinances` component that also renders the quote dialog's rows with the same props. Two new FacilityWork cases (no continuation and `awaiting-funds`) fail on the unmodified source and pass after; the existing affordable case now asserts no amounts appear. No message, command or engine change. Diff: 2 files, 86 insertions and 23 deletions.
- Independent review by claude-yr04 (Claude Sonnet) of codex-yw05's (gpt-6.1-terra) submission 7d3fb3098, approved: the dialog renders the same rows, the disabled condition, quote → confirm flow and commands are unchanged.
- ARCH-30 task checks passed at submission; integration ran spec lint and FacilityWork.test.ts. `pnpm run verify:batch` passed on the integrated candidate d338cdc3e491ea544c1a6f47b2a33dc7afde2c63: 588 files, 4904 tests passed, 3 skipped, 0 failures, 616 s.
- Remaining limits. No browser or E2E run; the extra rows' fit on a 360-wide board card was not observed.
