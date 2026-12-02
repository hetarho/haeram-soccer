"""Save one generated takeover as input for clean waits processes of the same era and seed."""

from pathlib import Path
import sys

driver = Path(sys.argv[1]) / "scripts/perf/waits.ts"
source = driver.read_text()
source = "import { readFileSync, writeFileSync } from 'node:fs';\n" + source
begin = source.index("const generated = await host.handle(")
end = source.index("const created = await measure('create-game'", begin)
setup = source[begin:end]
normal = setup[:setup.index("// The e2e journeys")]
configuration = setup[setup.index("// The e2e journeys"):]
source = source[:begin] + """const checkpoint = process.env.T1157_READ_CHECKPOINT;
if (checkpoint) {
  host.world = JSON.parse(readFileSync(checkpoint, 'utf8'));
  if (host.world.seed !== seed || host.world.year !== decade)
    throw new Error('fixture-helper-checkpoint-input');
  n = 2;
} else {
""" + normal + "}\n" + configuration + """const writeCheckpoint = process.env.T1157_WRITE_CHECKPOINT;
if (writeCheckpoint) {
  writeFileSync(writeCheckpoint, JSON.stringify(w) + '\\n');
  process.exit(0);
}
""" + source[end:]
driver.write_text(source)
