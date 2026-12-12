import { multinomialDraw } from '../src/aggregate/draws';
import { forEachRoundRobinPair } from '../src/league-fixtures';
import { random } from '../src/primitives';
import { shuffleInPlace } from '../src/shuffle';

const seed = process.argv[2] ?? 'cup';
const weights = { A: 3, B: 2, C: 2, D: 1, E: 1 };
const teams = Object.keys(weights);

// Shuffle a copy so that the weights keep their original team order.
const order = [...teams];
shuffleInPlace(order, random(`${seed}:draw`));
const rounds: [string, string][][] = [];
forEachRoundRobinPair(order, false, (home, away, round) => {
  (rounds[round] ??= []).push([home, away]);
});
const schedule = rounds.map((pairs) => {
  const playing = new Set(pairs.flat());
  return { pairs, bye: teams.find((id) => !playing.has(id)) };
});

const slots = multinomialDraw(random(`${seed}:slots`), 12, Object.values(weights));
const trainingSlots = Object.fromEntries(teams.map((id, i) => [id, slots[i]]));
console.log(JSON.stringify({ schedule, trainingSlots }));
