/**
 * Time per function of a V8 CPU profile (`profile.mjs`).
 *
 * The profile format (Chrome DevTools Protocol `Profiler.Profile`): `samples[i]` is the id of the
 * node on top of the stack at sample i, and `timeDeltas[i]` is the microseconds between the
 * previous sample and sample i, the first relative to `startTime`. So sample i is taken at
 * `startTime + timeDeltas[0] + … + timeDeltas[i]` and stands until the next sample; the last one
 * stands until `endTime`. Samples are not evenly spaced, so a count of samples is not a time.
 */
import { basename } from 'node:path';

export interface ProfileNode {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number };
  children?: number[];
}

export interface CpuProfile {
  nodes: ProfileNode[];
  startTime: number;
  endTime: number;
  samples?: number[];
  timeDeltas?: number[];
}

export interface ProfileTimes {
  /** Microseconds with the function on top of the stack. */
  self: Map<string, number>;
  /** Microseconds with the function anywhere on the stack, once per stack however often it recurs. */
  inclusive: Map<string, number>;
  /** Microseconds of all non-idle samples: the sum of `self`. */
  total: number;
  /** The number of non-idle samples. */
  samples: number;
}

/** A function's table key: its name and, for script code, where it is defined. */
export function keyOf(node: ProfileNode): string {
  const f = node.callFrame;
  const fn = f.functionName || '(anonymous)';
  return f.url ? `${fn} ${basename(f.url)}:${f.lineNumber + 1}` : fn;
}

/**
 * Self and inclusive time per function, `(idle)` samples left out.
 *
 * V8 can record a negative delta when samples reach the profile out of order; the samples are put
 * in time order first, so every interval is the non-negative gap to the next sample in time. A last
 * sample stamped after `endTime` gets no time.
 */
export function profileTimes(profile: CpuProfile): ProfileTimes {
  const samples = profile.samples ?? [];
  const deltas = profile.timeDeltas ?? [];
  if (deltas.length !== samples.length)
    throw new Error(`profile has ${samples.length} samples but ${deltas.length} time deltas`);
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map<number, ProfileNode>();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n);

  let clock = profile.startTime;
  const stamped = samples.map((id, i) => ({ id, at: (clock += deltas[i]!), i }));
  stamped.sort((a, b) => a.at - b.at || a.i - b.i);

  const self = new Map<string, number>(),
    inclusive = new Map<string, number>();
  let total = 0,
    counted = 0;
  stamped.forEach(({ id, at }, i) => {
    const node = byId.get(id);
    if (!node) throw new Error(`profile sample names unknown node ${id}`);
    if (node.callFrame.functionName === '(idle)') return;
    const took = Math.max(0, (stamped[i + 1]?.at ?? profile.endTime) - at);
    counted++;
    total += took;
    const key = keyOf(node);
    self.set(key, (self.get(key) ?? 0) + took);
    const seen = new Set<string>();
    for (
      let n: ProfileNode | undefined = node;
      n && n.callFrame.functionName !== '(root)';
      n = parent.get(n.id)
    ) {
      const k = keyOf(n);
      if (seen.has(k)) continue;
      seen.add(k);
      inclusive.set(k, (inclusive.get(k) ?? 0) + took);
    }
  });
  return { self, inclusive, total, samples: counted };
}
