# REVIEW entry-size-261223
> st:converted@261223 | scope:apps/web/src apps/web/vite.config.ts packages/contracts/src/messages.ts | at:e3f12c9 | base:ARCH@57

## summary

- The production entry (JavaScript and CSS declared by index.html) is 566,933 gzip bytes (level 9) at e3f12c9, against ARCH-28's 256,000. Move code that the first screen does not run out of the entry and stop downloading the Korean text twice.

## findings

- F1 [o] P2 `apps/web/src/main.tsx`, `apps/web/src/runtime/protocol.ts:20`, `packages/contracts/src/source-messages.ts`: the entry preloads the source message resource (172 KiB compressed), about 118 KiB of engine and contract code, 34 KiB of zod and 123 KiB of application code, and then fetches the default locale pack (173 KiB) that carries the same prose. Load what the first screen does not need as its own chunks and remove duplicate text transfer where the loading contract allows it. →T1237

## notes

- Owner approval 261223: the performance scope only, three candidates, at most ten assignments and three hours in total. Game rules, screens and save formats do not change.
- Attribution by module is estimated from source-map content sizes within each chunk; the entry total is measured.
- Outcome 261223, T1237, reviewed at 139e689bb by a separate session: the coordinator rebuilt both sides with Node 24.24.0 and Vite 8.3.3. Declared entry JavaScript and CSS fell from 566,933 to 396,446 gzip-9 bytes (30.1%). The compared engine worker bundle is byte-identical. 232 presentation and app unit tests pass.
- Still open: the entry is 140,446 bytes over ARCH-28's budget. No browser run and no `verify:batch` was made. The page now receives its source text with the default pack, a loading contract that ARCH-32 does not state yet; record it when the owner selects this candidate.
