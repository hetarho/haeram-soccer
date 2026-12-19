# REVIEW league-selector-bounds-261219
> st:converted@261219 | scope:apps/web/src/entities/league/lib/league.ts apps/web/src/entities/league/lib/league.test.ts | at:526b430 | base:ARCH@57

## summary
- Resolve unsupported league selectors through the existing missing-selector fallback so a stale link still opens the season page.

## findings
- F1 [o] P2 apps/web/src/entities/league/lib/league.ts:133-135 accepts KOR.0.0, ENG.4.0 and ITA.2.3 despite absent catalog groups. LeaguePicker.tsx:40,107 uses country(), which throws for the unsupported code in packages/catalogs/src/index.ts:167-170. ← WEB-40 and WEB-65 support catalog leagues and default to our division for an absent selection. →T1205

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 9 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 81 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Reproduce with competitionRoute on /leagues?league=KOR.0.0&view=teams and parseLeague. Expect undefined for invalid selectors with valid ITA.2.1 unchanged. Check every catalog group before and after. Reject loss of any supported group or changes to leagueParam.
- Run league, competition navigation, affected unit and batch gates. The fix can be omitted independently.
