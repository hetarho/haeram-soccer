"""Add phase clocks to a disposable baseline or candidate tree for the T1155 waits run."""

from argparse import ArgumentParser
from pathlib import Path

parser = ArgumentParser()
parser.add_argument("tree", type=Path)
args = parser.parse_args()


def read(path):
    file = args.tree / path
    return file, file.read_text()


def replace(source, before, after):
    if source.count(before) != 1:
        raise ValueError("source-landmark-count", before, source.count(before))
    return source.replace(before, after)


def clock(label, start):
    return f"globalThis.__t1155.{label} = performance.now() - {start};"


file, source = read("packages/engine/src/fixture-copy.ts")
source = replace(
    source, "  const copy: Partial<Record<FixtureReadKey, unknown>> = {};",
    "  const copyStart = performance.now();\n  const copy: Partial<Record<FixtureReadKey, unknown>> = {};",
)
source = replace(source, "  return copy as FixtureReadCopy;", f"  {clock('readCopy', 'copyStart')}\n  return copy as FixtureReadCopy;")
file.write_text(source)

file, source = read("apps/web/src/runtime/fixtureReplica.ts")
source = replace(source, "    const clubs = copy.clubs.map", "    let phase = performance.now();\n    const clubs = copy.clubs.map")
source = replace(
    source,
    "    if (clubTexts.size !== clubs.length)",
    f"    {clock('rowFingerprints', 'phase')}\n    phase = performance.now();\n    if (clubTexts.size !== clubs.length)",
)
source = replace(
    source,
    "    const profiles = new Map<string, string>();",
    f"    {clock('rosterContext', 'phase')}\n    phase = performance.now();\n    const profiles = new Map<string, string>();",
)
source = replace(
    source,
    "    let patch: string | undefined;",
    f"    {clock('squadProfiles', 'phase')}\n    phase = performance.now();\n    let patch: string | undefined;",
)
source = replace(source, "      patch = JSON.stringify({", "      const packet = {")
source = replace(
    source,
    "      } satisfies Patch);",
    f"      }} satisfies Patch;\n      {clock('patchAssembly', 'phase')}\n"
    f"      phase = performance.now();\n      patch = JSON.stringify(packet);\n      {clock('patchStringify', 'phase')}",
)
snapshot = (
    "snapshotText(copy, clubTexts, peopleTexts, squadTexts)"
    if "function snapshotText(" in source
    else "JSON.stringify(copy)"
)
source = replace(
    source,
    f"      snapshot: () => (snapshot ??= {snapshot}),",
    "      snapshot: () => {\n"
    "        if (snapshot !== undefined) return snapshot;\n"
    "        const started = performance.now();\n"
    f"        snapshot = {snapshot};\n"
    f"        {clock('snapshotStringify', 'started')}\n"
    "        return snapshot;\n"
    "      },",
)
file.write_text(source)

file, source = read("scripts/perf/waits.ts")
source = replace(
    source,
    "const spent: Record<string, number> = {};",
    "const spent: Record<string, number> = {};\nObject.assign(globalThis, { __t1155: spent });",
)
file.write_text(source)
