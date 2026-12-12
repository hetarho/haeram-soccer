# REVIEW portable-example-261212
> st:converted@261212 | scope:packages/engine/src/primitives.test.ts scripts/lib | at:7a2bc37 | base:ARCH@56

## summary
- Keep the two independent checks of the toolkit example that currently live only in the T1174 receipt.

## findings

- F1 [o] P3 `packages/engine/src/primitives.test.ts:7–20` checks one vector at a time and compares two same-seed generators separately. ← the permanent suite does not interleave the different seed streams while checking each word against the portable vector →T1181
- F2 [o] P3 `packages/engine/README.md:10–13` quotes the default seed's first round and training allocation from `examples/tournament.ts:6–25`. ← the example command could drift from the guide even with component tests and a clean dependency graph →T1181

## notes
- Separate Claude reviewer qr17 proposed both checks on 97d9f2d0b, integrated at 7a2bc3717f864274b877ad7809ec95e8b69acc7a. The coordinator confirmed the cited evidence and T1174's verify.ts:14–27 and recorded output. Same-seed replay already detects some shared state errors. The additional property is reproducible words under interleaving across distinct inputs. Both proposals extend the same behavior-preserving toolkit cycle delegated to 23:00 KST on 261212. No conflicting task or PR.
- Approve F1 and F2 together for two unit test files only. Keep existing checks and exercise the real example without editing engine code or forcing a browser or campaign startup. Use the linked task's fixed inputs, ARCH-30 task verification and independent review. Limit the work to 60 minutes, each command to 15 minutes. Preserve the final 90 minutes for the shared gate. No additional runtime path, dependency, display, save or contract changes.
