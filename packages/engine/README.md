# Run a tournament without a game world

After [installing the workspace dependencies](../../README.md), run the
[tournament example](examples/tournament.ts) from the repository root.

```sh
pnpm exec tsx packages/engine/examples/tournament.ts
```

Five synthetic teams play every opponent once. The JSON output contains five rounds, ten matches
and twelve training slots. Each pair lists the home team first. With the default seed `cup`, the
first round has E hosting B and A hosting C. D has the bye. Teams A through E receive 7, 2, 1, 1
and 1 training slots respectively. Pass a different seed as the last argument to try another draw.

## Reuse the helpers

This example imports internal TypeScript files in the private engine package. These paths can
change with the implementation. Importing the package root also loads the game simulation.

- [`random(seed)`](src/primitives.ts) returns a function that draws values in `[0, 1)`. Create
  one stream per purpose and pass it to the helpers. The example uses `cup:draw` and `cup:slots`
  so an extra draw for the schedule leaves training slots unchanged.
- [`shuffleInPlace`](src/shuffle.ts) permutes its input. Copy the team IDs before shuffling to
  preserve the order that maps weights to teams.
- [`forEachRoundRobinPair`](src/league-fixtures.ts) calls the visitor with home, away, round,
  slot and total rounds. Round and slot indices start at zero. A bye skips a slot. Set the
  second argument to `true` to add the reverse fixtures.
- [`multinomialDraw`](src/aggregate/draws.ts) returns counts in weight order. Use a nonnegative
  integer total and nonnegative weights with at least one positive entry. To reuse memory,
  `multinomialInto` takes a separate output array of the same length. It clears the array on
  each call, so keep it distinct from the weights and copy results you need to retain.

## Reproduce the random stream in another language

Check the [portable vectors](src/tests/fixtures/portable-rng.json) against your implementation.
Each seed has an unsigned hash and the first five unsigned words. The vectors cover the random
stream alone, independently of catalogs and saved games.

1. Start at `2166136261`. For each UTF-16 code unit `u` in order, set
   `h = ((h XOR u) * 16777619) mod 2^32`. Preserve the original units without normalization.
   The trophy in `cup:🏆` contributes two units, `0xD83C` and `0xDFC6`.
2. Initialize `x` to the hash, substituting `1` for a zero hash. The seed `sXbssr` exercises
   this case.
3. For each draw, apply xorshift32 in order, keeping the low 32 bits after **each** step.
   Apply `x ^= x << 13`, then `x ^= x >>> 17` (zero-fill right shift), then `x ^= x << 5`.
   Keep the updated state for the next draw.
4. Compare the unsigned word before scaling. Divide it by `4294967296` to obtain the draw.
