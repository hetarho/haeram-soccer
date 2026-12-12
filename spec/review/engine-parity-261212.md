# REVIEW engine-parity-261212
> st:converted@261212 | scope:packages/engine manifests packages/contracts/src/versions.ts | at:ef7af50 | base:ARCH@56

## summary
- Finish the shared shuffle, protect observable player attribution in two cases identified by reviewers and prepare the required compatible version after assembling the retained changes.

## findings

- F1 [o] P3 `packages/engine/src/script/touches.ts:37–45` repeats the reverse shuffle used by shuffle.ts:1–9. ← maintenance can change the draw sequence in one caller and leave the others behind →T1177
- F2 [o] P3 `packages/engine/src/aggregate/players.unit.test.ts:169–211` pins the only free kick attempt. The offside lookup at players.ts:913–924 also needs coverage across destination bands. ← a misplaced fallback at players.ts:885–895 or an alias in full-pitch lookups can evade a fixture that never distinguishes the two outcomes →T1178
- F3 [o] P2 `AGENTS.md` Release preparation, SAVE-10 at revision 78 and `packages/contracts/src/versions.ts:5–9`. ← retained engine changes must reach verification with the current compatible rules label and all workspace versions aligned →T1179

## notes
- Codex scout_parity at ef7af50c5719de14f792da53c3a151dcca039e29 confirmed the suggestions from independent reviews qr09, qr10 and qr12. The coordinator checked the cited evidence, current task scope and open PRs. The owner delegated one cycle of behavior-preserving work to 23:00 KST on 261212. F3 follows the project release rule and the same preparation procedure as T1159. No change to behavior, model, save schema, external interfaces, browser coverage or deployment authority.
- Production script write.ts:171, validate.ts:231 and count.ts:193 use dealFixed. The repeated loop belongs to dealMinutes in touches.test.ts:65,113. This is a consistency improvement only. Leave conditional draws in expand.ts:149–156 alone. Use actual observable trace results for F2, without exporting hidden helpers. Each proposed test must distinguish a relevant fault.
- Approve F1 for one existing helper and its test. Require the same permutations, labels and copies. Approve F2 only for discriminating regression tests with temporary negative controls and no production changes. Approve F3 for the six existing version files and the prescribed release command after the final main sync.
- See the linked task scopes for allowed files. Preserve random streams, game facts and API. Use ARCH-30 task checks and fresh independent review per submission, with the shared batch on the prepared candidate. Cap each unit at 60 minutes and each command at 15 minutes. Reserve the last 90 minutes for integration, publication under SETTINGS and CI. No speed claim for these three units.
