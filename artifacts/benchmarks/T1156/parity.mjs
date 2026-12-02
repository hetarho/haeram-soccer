import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const [reference, patch, scratch] = process.argv.slice(2);
assert.ok(
  reference && patch && scratch,
  'pass the baseline ref, patch and a new scratch directory',
);
const files = ['packages'];
const archive = execFileSync('git', ['archive', reference, ...files], {
  cwd: root,
  maxBuffer: 64 * 1024 * 1024,
});

function replaceOnce(source, original, replacement) {
  assert.equal(source.split(original).length, 2, original);
  return source.replace(original, replacement);
}

const audit = {
  name: 'attribution-pairing-audit',
  setup(builder) {
    builder.onLoad({ filter: /\/aggregate\/(players|timeline)\.ts$/ }, ({ path }) => {
      let contents = readFileSync(path, 'utf8');
      if (path.endsWith('/players.ts')) {
        const chooser = '(weights) => weightedIndex(r, weights),';
        let count = 0;
        const kinds = ['winsConditionalDraws', 'recoveriesConditionalDraws'];
        contents = contents.replaceAll(chooser, () => {
          const kind = kinds[count++];
          return `(weights) => weightedIndex(() => { globalThis.t1156Coverage.${kind}++; return r(); }, weights),`;
        });
        assert.equal(count, kinds.length);
      } else if (contents.includes('function canPairInLineOrder(')) {
        contents = replaceOnce(
          contents,
          'if (actorLeft === 0 || recipientLeft === 0) return actorLeft === recipientLeft;',
          `if (actorLeft === 0 || recipientLeft === 0) {
            if (actorLeft !== recipientLeft) return false;
            const original = pairParticipants(actors, recipients, actorSpans, recipientSpans, [], () => {
              throw new Error('a certified input would have used the conditional chooser');
            });
            const actorTally = actors.map(() => 0), recipientTally = recipients.map(() => 0);
            let unequalSpells = false;
            for (const { actor, other } of original) {
              actorTally[actor]++;
              recipientTally[other]++;
              const a = actorSpans[actor], b = recipientSpans[other];
              const span = commonSpan(a, b);
              if (!(span.to > span.from)) throw new Error('the original pair has no common time');
              unequalSpells ||= a.from !== b.from || a.to !== b.to;
            }
            if (actors.some((count, line) => count !== actorTally[line]) ||
                recipients.some((count, line) => count !== recipientTally[line]))
              throw new Error('a certified input changed a marginal');
            globalThis.t1156Coverage.certified++;
            if (unequalSpells) globalThis.t1156Coverage.certifiedUnequalSpells++;
            return true;
          }`,
        );
      }
      return { contents, loader: 'ts', resolveDir: dirname(path) };
    });
  },
};

const outputs = {};
for (const side of ['base', 'candidate']) {
  const tree = join(resolve(scratch), side);
  mkdirSync(tree, { recursive: true });
  execFileSync('tar', ['-xf', '-', '-C', tree], { input: archive });
  if (side === 'candidate') execFileSync('git', ['apply', resolve(patch)], { cwd: tree });
  const bundle = join(tree, 'parity.mjs');
  const sourceDir = join(tree, 'artifacts', 'benchmarks', 'T1156');
  mkdirSync(sourceDir, { recursive: true });
  await build({
    absWorkingDir: tree,
    stdin: {
      contents: readFileSync(join(here, 'parity.ts'), 'utf8'),
      sourcefile: 'parity.ts',
      resolveDir: sourceDir,
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    nodePaths: [join(root, 'node_modules')],
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
    },
    plugins: [audit],
    outfile: bundle,
  });
  outputs[side] = JSON.parse(
    execFileSync(process.execPath, [bundle], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    }),
  );
}
const { certified, certifiedUnequalSpells, ...unchangedCoverage } = outputs.candidate.coverage;
assert.ok(certified > 0 && certifiedUnequalSpells > 0);
assert.deepEqual(outputs.candidate.hashes, outputs.base.hashes);
assert.deepEqual(outputs.base.coverage, {
  certified: 0,
  certifiedUnequalSpells: 0,
  ...unchangedCoverage,
});
console.log(JSON.stringify(outputs, null, 2));
