"""Add a watched league match and helper fallback probes to the traced waits driver."""

from pathlib import Path
import sys

driver = Path(sys.argv[1]) / "scripts/perf/waits.ts"
source = driver.read_text()


def replace(before, after):
    global source
    if source.count(before) != 1:
        raise ValueError(f"Changed waits landmark: {before}")
    source = source.replace(before, after)


replace(
    "const { worldFacts } = await load<any>('apps/web/src/adapters/worldRows.ts');",
    """const { worldFacts } = await load<any>('apps/web/src/adapters/worldRows.ts');
const { ownMatchById } = await load<any>('packages/engine/src/own-matches.ts');""",
)
replace(
    "let n = 0;",
    """const fallbackCases = [];
if (host.helpers && process.env.T1158_FALLBACK === '1') {
  const run = host.helpers.run.bind(host.helpers);
  host.helpers.run = (copy, jobs, revision) => run(copy, jobs, revision).then((results) => {
    if (!results || results.length < 3) throw new Error('t1158-fallback-probe-jobs');
    if (host.world.round === 2) {
      const answers = results.slice();
      delete answers[0];
      answers[1] = { ...results[1], squads: [[results[1].record.away], results[1].squads[1]] };
      answers[2] = { ...results[2], record: { ...results[2].record, id: results[1].record.id } };
      fallbackCases.push({ day: currentDay(host.world), missing: jobs[0].fixture.id,
        unusableRoster: jobs[1].fixture.id, wrongFixture: jobs[2].fixture.id });
      return answers;
    }
    if (host.world.round === 3) {
      fallbackCases.push({ day: currentDay(host.world), allMissing: results.length });
      return undefined;
    }
    return results;
  });
}
const watched = [];
const digest = (value) => createHash('sha256').update(canonical(value)).digest('hex');
let n = 0;""",
)
replace(
    """  const command =
    daysUntilNextMatch(world) === 1 ? { type: 'advance-days', days: 1 } : { type: 'next-event' };""",
    """  const eve = daysUntilNextMatch(world) === 1;
  const watch = eve && world.round === 0;
  const command = watch ? { type: 'next-match' } :
    eve ? { type: 'advance-days', days: 1 } : { type: 'next-event' };""",
)
replace(
    "  const saved = await measure('save', { type: 'save' });",
    """  if (watch) {
    const playback = advanced.reply.playback;
    if (!playback?.script || !playback.record.material)
      throw new Error('t1158-watch-script-material');
    watched.push({ id: playback.record.id, day: currentDay(host.world),
      script: digest(playback.script), material: digest(playback.record.material) });
  }
  const saved = await measure('save', { type: 'save' });""",
)
replace(
    "const exported = await measure('export-game', { type: 'export-game', gameId: 'g' });",
    """if (watched.length !== 1) throw new Error('t1158-watch-count');
for (const match of watched)
  if (digest(ownMatchById(host.world, match.id)?.material ?? null) !== match.material)
    throw new Error('t1158-reopened-material');
const exported = await measure('export-game', { type: 'export-game', gameId: 'g' });""",
)
replace(
    "  rows,\n};",
    "  rows,\n  watched,\n  fallbackCases,\n};",
)
driver.with_name("waits-parity.ts").write_text(source)
