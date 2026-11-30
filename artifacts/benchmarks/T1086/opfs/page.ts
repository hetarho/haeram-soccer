// T1086: starts the OPFS replay worker and hands its report to the driver (`opfs.ts`).
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const params = new URLSearchParams(location.search);
worker.postMessage({ capture: params.get('capture'), runs: Number(params.get('runs') ?? 3) });
worker.onmessage = (event) => {
  (window as unknown as { report: unknown }).report = event.data;
};
worker.onerror = (event) => {
  (window as unknown as { report: unknown }).report = { error: String(event.message) };
};
