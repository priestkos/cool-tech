
const recentsScope = (() => { try { return new URL('./', globalThis.document?.baseURI || globalThis.location?.href || '/').pathname; } catch { return '/'; } })();
let recentsDbPromise = null;
function recentsDb() {
  if (recentsDbPromise) return recentsDbPromise;
  return recentsDbPromise = new Promise((resolve, reject) => {
    let idb, req;
    try { idb = globalThis.indexedDB; if (!idb) throw new Error('IndexedDB unavailable'); req = idb.open('reader-mobile-recents:' + recentsScope + ':v1', 1); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => { const db = req.result; for (const s of ['meta', 'files']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); };
    req.onblocked = () => reject(new Error('IndexedDB open blocked'));
    req.onsuccess = () => { const db = req.result; db.onversionchange = () => { db.close(); recentsDbPromise = null; }; resolve(db); };
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  }).catch((e) => { recentsDbPromise = null; throw e; });
}
let recentsQueue = Promise.resolve();
function recentsRun(job) { const next = recentsQueue.then(job, job); recentsQueue = next.catch(() => {}); return next; }
function recentsTx(db, stores, mode, work) {
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(stores, mode); work(tx); } catch (e) { try { tx?.abort(); } catch {} reject(e); return; }
    tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted')); tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
  });
}
const recentsMaxDocs = 8, recentsMaxTotal = 64 << 20, recentsMaxSingle = 32 << 20;
function recentsRecord(id, name, page, px, py, zoom, timestamp, size) {
  return { id: String(id), name: String(name), page: Number(page) || 0, point: [Number(px) || 0, Number(py) || 0], zoom: Number(zoom) || 1, timestamp: Number(timestamp) || 0, size: Number(size) || 0 };
}
export function mobileRecentsList() {
  return recentsRun(async () => {
    const db = await recentsDb(), rows = [];
    await recentsTx(db, 'meta', 'readonly', (tx) => {
      const req = tx.objectStore('meta').openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (c) { const v = c.value || {}, p = Array.isArray(v.point) ? v.point : [0, 0]; rows.push([String(c.key), String(v.name ?? ''), Number(v.page) || 0, Number(p[0]) || 0, Number(p[1]) || 0, Number(v.zoom) || 1, Number(v.timestamp) || 0, Number(v.size) || 0]); c.continue(); }
      };
    });
    rows.sort((a, b) => b[6] - a[6]); return rows;
  });
}
export function mobileRecentsGet(id) {
  return recentsRun(async () => {
    const db = await recentsDb();
    let found = null;
    await recentsTx(db, 'files', 'readonly', (tx) => { const req = tx.objectStore('files').get(String(id)); req.onsuccess = () => { found = req.result ? new Uint8Array(req.result) : null; }; });
    return found;
  });
}
export function mobileRecentsPut(id, name, page, px, py, zoom, timestamp, size, bytes) {
  return recentsRun(async () => {
    const db = await recentsDb(), key = String(id), data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const keep = data.byteLength > 0 && data.byteLength <= recentsMaxSingle, meta = keep ? recentsRecord(key, name, page, px, py, zoom, timestamp, data.byteLength) : null;
    await recentsTx(db, ['meta', 'files'], 'readwrite', (tx) => {
      const metas = tx.objectStore('meta'), files = tx.objectStore('files');
      if (!keep) { metas.delete(key); files.delete(key); return; }
      metas.put(meta, key); files.put(data, key);
      const rows = [], req = metas.openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) {
          rows.push([key, meta.timestamp, data.byteLength]); rows.sort((a, b) => a[1] - b[1]);
          let count = rows.length, total = rows.reduce((n, r) => n + r[2], 0);
          while (rows.length > 1 && (count > recentsMaxDocs || total > recentsMaxTotal)) { const [old, , oldSize] = rows.shift(); metas.delete(old); files.delete(old); count--; total -= oldSize; }
          return;
        }
        const v = c.value || {};
        if (String(c.key) !== key) rows.push([String(c.key), Number(v.timestamp) || 0, Number(v.size) || 0]);
        c.continue();
      };
    });
  });
}
export function mobileRecentsPosition(id, name, page, px, py, zoom, timestamp, size) {
  return recentsRun(async () => {
    const db = await recentsDb(), key = String(id);
    await recentsTx(db, 'meta', 'readwrite', (tx) => { const metas = tx.objectStore('meta'), req = metas.get(key); req.onsuccess = () => { const old = req.result; if (old) metas.put(recentsRecord(key, name || old.name, page, px, py, zoom, timestamp, old.size ?? size), key); }; });
  });
}
export function mobileRecentsRemove(id) {
  return recentsRun(async () => {
    const db = await recentsDb(), key = String(id);
    await recentsTx(db, ['meta', 'files'], 'readwrite', (tx) => { tx.objectStore('meta').delete(key); tx.objectStore('files').delete(key); });
  });
}
export function mobileRecentsClear() {
  return recentsRun(async () => {
    const db = await recentsDb();
    await recentsTx(db, ['meta', 'files'], 'readwrite', (tx) => { tx.objectStore('meta').clear(); tx.objectStore('files').clear(); });
  });
}
