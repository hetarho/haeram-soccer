import binary from './place-fit.wasm.json' with { type: 'json' };

interface FitExports {
  memory: WebAssembly.Memory;
  fit: (players: number, groups: number, rows: number, iterations: number) => void;
}
interface FitKernel extends FitExports {
  scratch: Float64Array<ArrayBuffer>;
  slots: Uint32Array<ArrayBuffer>;
}

const WASM_PAGE_BYTES = 65_536;
const MAX_U32 = 0xffff_ffff;
// One private memory per engine realm. A device or CSP which rejects SIMD is probed once.
let kernel: FitKernel | null | undefined;

function loadKernel(): FitKernel | null {
  try {
    const bytes = Uint8Array.from(atob(binary), (c) => c.charCodeAt(0));
    const { memory, fit } = new WebAssembly.Instance(new WebAssembly.Module(bytes))
      .exports as unknown as FitExports;
    return {
      memory,
      fit,
      scratch: new Float64Array(memory.buffer),
      slots: new Uint32Array(memory.buffer),
    };
  } catch {
    return null;
  }
}

/** Reserve the fit's workspace and copy its two inputs which JS ordinarily reads by reference. */
export function preparePlaceFit(
  players: number,
  scratchLength: number,
  rows: readonly (readonly number[])[],
  slots: readonly number[],
  iterations: number,
): FitKernel | undefined {
  // The scalar loop accepts fractional and negative lab overrides. The kernel takes a u32.
  if (
    kernel === null ||
    !players ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_U32
  )
    return;
  const slotsAt = scratchLength + rows.length * players;
  const bytes =
    slotsAt * Float64Array.BYTES_PER_ELEMENT + slots.length * Uint32Array.BYTES_PER_ELEMENT;
  if (bytes > MAX_U32 || !rows.every((row) => row.length === players)) return;
  if (kernel === undefined) kernel = loadKernel();
  if (!kernel) return;
  if (kernel.scratch.byteLength < bytes) {
    try {
      kernel.memory.grow(Math.ceil((bytes - kernel.scratch.byteLength) / WASM_PAGE_BYTES));
    } catch {
      // A smaller fit still works in the existing memory.
      return;
    }
    kernel.scratch = new Float64Array(kernel.memory.buffer);
    kernel.slots = new Uint32Array(kernel.memory.buffer);
  }
  for (let r = 0; r < rows.length; r++) kernel.scratch.set(rows[r]!, scratchLength + r * players);
  kernel.slots.set(
    slots,
    (slotsAt * Float64Array.BYTES_PER_ELEMENT) / Uint32Array.BYTES_PER_ELEMENT,
  );
  return kernel;
}
