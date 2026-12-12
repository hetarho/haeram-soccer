# REVIEW staging-geometry-261212
> st:converted@261212 | scope:packages/engine/src/staging scripts/lib/architecture.test.ts | at:35dec9f | base:ARCH@56

## summary
- Let the staging pitch and shape calculations use the isolated geometry from T1173.

## findings

- F1 [o] P3 `packages/engine/src/staging/pitch.ts:3–4`, `shape.ts:2–10` and `frame-events.ts:6` consume numeric exports through the label module. ← standalone position and shape calculations reach the message catalog, and leaf.test.ts:38 permits only the combined entry →T1180

## notes
- Independent reviewer qr16 and Codex scout_staging at 35dec9fc52608c28751373f7e62d3f8488f1b1bc. The coordinator confirmed the cited imports, match/pitch.ts:2–8, match/pitch-geometry.ts:1–6 and the allowlist and architecture tests. ARCH-33 requires the dependency boundary. It does not tie the numeric import to the label entry. There are no conflicting PRs. Serialize after T1174, which also owns scripts/lib/architecture.test.ts.
- This proposal falls within the delegated single cycle to 23:00 KST on 261212. Preserve actual commentary and message use in frame-events.ts:3,5. The two math modules can avoid message resources. Full staging still needs them. No runtime speed or bundle size claim.
- Approve F1 within the linked five files only. Replace one allowed direct entry by its numeric dependency, never permit both. Retain all other restrictions and add transitive message and orchestration checks for pitch and shape. Require identical full and first-minute staging hashes, direct API parity and actual dependency measurements. Roll back the whole unit for a conflict or unexplained difference. No new rules, version policy, saves, package exports or user strings.
- Use ARCH-30 task tier and independent review before session integration. Limit the unit to 60 minutes, individual commands to 15 minutes and reserve the last 90 minutes for the shared host. Include this change in the comparison and release preparation after the remaining tasks.
