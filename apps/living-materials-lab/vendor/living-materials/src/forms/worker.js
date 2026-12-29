// Form building off the main thread. One message in, one message out.
import { buildForm, pairAnchors } from './build.js';

self.onmessage = ({ data: { id, job, args } }) => {
  try {
    const result = job === 'build' ? buildForm(...args) : pairAnchors(...args), move = new Set();
    const collect = (o) => {
      if (ArrayBuffer.isView(o)) move.add(o.buffer);
      else if (o && typeof o === 'object') Object.values(o).forEach(collect);
    };
    collect(result);
    self.postMessage({ id, result }, [...move]);
  } catch (e) {
    self.postMessage({ id, error: e.message || String(e) });
  }
};
