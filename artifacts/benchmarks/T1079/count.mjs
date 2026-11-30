import { readFileSync } from 'node:fs';
import v8 from 'node:v8';
for (const f of process.argv.slice(2)) {
  const w = v8.deserialize(readFileSync(f));
  const people = Object.values(w.people ?? {});
  const records = Object.values(w.playerRecords ?? {});
  console.log(JSON.stringify({ file: f.split('/').at(-1), year: w.year, people: people.length,
    historic: people.filter((p) => p.historic).length,
    retired: people.filter((p) => p.playing === 'retired').length,
    playerRecords: records.length, retiredRecords: records.filter((r) => r.retired).length }));
}
