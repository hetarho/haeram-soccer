# REVIEW plain-message-validation-261219
> st:converted@261219 | scope:apps/web/src/presentation/contracts.ts apps/web/src/presentation/registry.test.ts | at:526b430 | base:ARCH@57

## summary
- Reduce validation cost for plain locale messages while preserving every parameter check and error.

## findings
- F1 [o] P2 apps/web/src/presentation/contracts.ts:268-277,281,342 parses every template with a Set, substitution and sorting, even for the 62,964 plain messages among 85,212 registered entries. ← ARCH-32/34 require unchanged validation and evidence beyond noise. →T1206

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 10 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 62 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Before and after, use all registered packs (SHA-256 of raw index.json then each resource in registry order 8fd98a04db8b7bc445610930662c69136bcacba60b0fb00dd1e1c6331d47be91). Preparse JSON then validate the baseline and all 12 packs against it. Hash every validated result outside the timer. Include empty, plain, parameterized, plural, orphan brace, invalid name, repeated parameter and mismatched pack checks.
- Use identical bundling for base and candidate. Pin the temporary measurement script before editing production. Eight serial processes alternate load order and AB/BA pairs, one warm-up pair and five measured pairs each. Primary is main-thread CPU. Report paired wall time too. Use scripts/perf/stats.ts verdict on per-process median log ratios. Accept only upper 95% bound below 1 with matching outputs and errors. Stop on mismatch or inconclusive result.
- Retain environment, workload and harness hashes, raw values, timestamps, commands, SHAs and outputs. ARCH-30 task and batch plus independent review. No claims for overall startup or full task latency.
- As scripts/perf/ab.mjs has no locale workload, reproduce its paired execution contract with a short external driver. Keep both trees on the same Node and dependency versions and use scripts/perf/stats.ts for the unchanged decision rule. Include the initial control observations before considering the change.
