# REVIEW shot-map-captions-261219
> st:converted@261219 | scope:apps/web/src/entities/match/lib/materialView.ts apps/web/src/entities/match/lib/materialView.test.ts apps/web/src/entities/match/ui/MaterialPitch.tsx apps/web/src/features/match-viewer/ui/MatchMaterial.tsx apps/web/src/features/match-viewer/ui/MatchMaterial.test.ts packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:526b430 | base:ARCH@57

## summary
- Translate the selected shot and its tooltip from recorded facts in the active locale, keeping names verbatim and formatting expected goals consistently.

## findings
- F1 [o] P2 apps/web/src/entities/match/lib/materialView.ts:93-112 combines a player, cell, xG value and outcome into one source string. MatchMaterial.tsx:65-73,107-124 and MaterialPitch.tsx:79-87,156 localize that string after composition. The savedRecord fixture shows “페널티 스폿 Division 근” in en-GB and “페널티 스폿 . Liga근” alongside 0.45 in German. ← WEB-84/90 and ARCH-32 require localized shot detail and intact names. →T1203

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 7 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 132 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Compare the materialView savedRecord fixture in ko-KR, en-GB and de-DE. Require a translated cell and outcome, exact name, correct decimals and current selection on language change. Test shots for each team and preserve geometry.
- Reject a change to engine labels, shot facts, layout, generic localization or playback. Unit checks, ARCH-30 gates, real-pack regression tests and independent review. Roll back by dropping this proposal.
