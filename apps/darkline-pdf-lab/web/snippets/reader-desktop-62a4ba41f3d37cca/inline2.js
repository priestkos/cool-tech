
let queue = [];
let loading = null;
const push = (event) => {
  queue.push(event);
  try {
    globalThis.__readerOcrWake?.();
  } catch {}
};
const bridge = () => globalThis.__readerOcr;
const failure = (error) => ({ code: error?.code ?? 'error', message: String(error?.message ?? error) });

export function readerOcrLoad() {
  if (globalThis.__readerOcr) {
    push({ type: 'loaded' });
    return;
  }
  if (loading) return;
  loading = import(new URL('./ocr/ocr-bridge.js', document.baseURI).href)
    .then((module) => {
      globalThis.__readerOcr ??= module.createOcrBridge();
      push({ type: 'loaded' });
    })
    .catch((error) => {
      loading = null;
      push({ type: 'loadFailed', message: String(error?.message ?? error) });
    });
}

export function readerOcrProfile() {
  const b = bridge();
  return b ? JSON.stringify(b.profile) : '';
}

export function readerOcrCheckCached(pack) {
  const b = bridge();
  if (!b) return void push({ type: 'loadFailed', message: 'the module is not loaded' });
  b.checkCached(pack).then(
    (cached) => push({ type: 'cached', cached: Boolean(cached) }),
    (error) => push({ type: 'cached', cached: false, ...failure(error) }),
  );
}

export function readerOcrEstimate(pack) {
  const b = bridge();
  if (!b) return void push({ type: 'loadFailed', message: 'the module is not loaded' });
  b.estimateDownloadBytes(pack).then(
    (bytes) => push({ type: 'estimate', bytes }),
    (error) => push({ type: 'loadFailed', ...failure(error) }),
  );
}

export function readerOcrPrepare(pack, gen) {
  const b = bridge();
  if (!b) return void push({ type: 'prepareFailed', gen, code: 'error', message: 'the module is not loaded' });
  b.prepare({ pack, onProgress: ({ loaded, total }) => push({ type: 'progress', gen, loaded, total }) }).then(
    () => push({ type: 'prepared', gen }),
    (error) => push({ type: 'prepareFailed', gen, ...failure(error) }),
  );
}

export function readerOcrRecognize(message, rgba) {
  const b = bridge();
  const job = JSON.parse(message);
  if (!b) {
    push({ type: 'error', jobId: job.jobId, code: 'error', message: 'the module is not loaded' });
    return;
  }
  b.recognize({
    jobId: job.jobId,
    priority: job.priority,
    width: job.width,
    height: job.height,
    rgba,
    options: job.options,
    transform: job.transform,
    kind: job.kind,
  }).then(
    (result) => push({ type: 'result', jobId: job.jobId, json: result.json, memoryBytes: result.memoryBytes ?? 0 }),
    (error) => push({ type: 'error', jobId: job.jobId, ...failure(error) }),
  );
}

export function readerOcrCancel(jobId) {
  bridge()?.cancelJob(typeof jobId === 'bigint' ? Number(jobId) : jobId);
}

export function readerOcrCancelAll() {
  bridge()?.cancelAll();
}


export function readerOcrCancelDownload() {
  bridge()?.cancelDownload();
}

export function readerOcrTakeEvents() {
  return JSON.stringify(queue.splice(0));
}

export function readerOcrLater(ms) {
  setTimeout(() => {
    try {
      globalThis.__readerOcrWake?.();
    } catch {}
  }, ms);
}

export function readerOcrInstallHook() {
  globalThis.__readerOcrApp = {
    state: () => globalThis.__readerOcrAppCall('state', 0),
    recognizeAll: () => void globalThis.__readerOcrAppCall('recognizeAll', 0),
    acceptDownload: () => void globalThis.__readerOcrAppCall('acceptDownload', 0),
    getTextPage: (page) => globalThis.__readerOcrAppCall('text', page),
  };
}
