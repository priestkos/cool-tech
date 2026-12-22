
const mobileRecoveryScope = (() => {
  try { return new URL('./', globalThis.document?.baseURI || globalThis.location?.href || '/').pathname; } catch { return '/'; }
})();
const mobileRecoveryFallbackTab = 't' + Math.random().toString(16).slice(2) + Date.now().toString(16);
let mobileRecoveryTabId = null;
function mobileRecoveryTab() {
  if (mobileRecoveryTabId) return mobileRecoveryTabId;
  try {
    const storage = globalThis.sessionStorage;
    const key = 'reader-mobile-recovery-tab';
    let id = storage.getItem(key);
    if (!id || !/^[a-f0-9]{16,}$/.test(id)) {
      try {
        id = globalThis.crypto?.randomUUID?.().replace(/-/g, '');
      } catch {}
      if (!id) id = 't' + Math.random().toString(16).slice(2) + Date.now().toString(16);
      storage.setItem(key, id);
    }
    mobileRecoveryTabId = id;
  } catch {
    mobileRecoveryTabId = mobileRecoveryFallbackTab;
  }
  return mobileRecoveryTabId;
}
let mobileRecoveryDbPromise = null, mobileRecoveryDbName = null;
function mobileRecoveryDb() {
  const name = 'reader-mobile-recovery:' + mobileRecoveryScope + ':v1';
  if (mobileRecoveryDbPromise && mobileRecoveryDbName === name) return mobileRecoveryDbPromise;
  mobileRecoveryDbName = name;
  mobileRecoveryDbPromise = new Promise((resolve, reject) => {
    let idb;
    try { idb = globalThis.indexedDB; } catch (e) { reject(e); return; }
    if (!idb) { reject(new Error('IndexedDB unavailable')); return; }
    let req;
    try { req = idb.open(name, 1); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('recovery')) db.createObjectStore('recovery');
    };
    req.onblocked = () => reject(new Error('IndexedDB open blocked'));
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); mobileRecoveryDbPromise = null; mobileRecoveryDbName = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  }).catch((e) => { mobileRecoveryDbPromise = null; mobileRecoveryDbName = null; throw e; });
  return mobileRecoveryDbPromise;
}
let mobileRecoveryQueue = Promise.resolve();
function mobileRecoveryRun(job) {
  const next = mobileRecoveryQueue.then(job, job);
  mobileRecoveryQueue = next.catch(() => {});
  return next;
}
export function mobileRecoveryLoad() {
  return mobileRecoveryRun(async () => {
    const db = await mobileRecoveryDb();
    const tab = mobileRecoveryTab();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('recovery', 'readonly');
      const store = tx.objectStore('recovery');
      const baseReq = store.get(tab + ':base');
      const journalReq = store.get(tab + ':journal');
      tx.oncomplete = () => {
        const base = baseReq.result, journal = journalReq.result;
        if (!base || !journal || base.name !== journal.name || !(base.bytes?.byteLength > 0) || !(journal.bytes?.byteLength > 0)) resolve(null);
        else resolve([base.name, new Uint8Array(base.bytes), new Uint8Array(journal.bytes)]);
      };
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    });
  });
}
const mobileRecoveryMaxTabs = 8;
const mobileRecoveryMaxBytes = 64 << 20;
export function mobileRecoverySave(name, base, journal) {
  return mobileRecoveryRun(async () => {
    const db = await mobileRecoveryDb();
    const tab = mobileRecoveryTab();
    const now = Date.now();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('recovery', 'readwrite');
      const store = tx.objectStore('recovery');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
      try {
        if (base.byteLength > 0) store.put({ name, bytes: base, at: now }, tab + ':base');
        store.put({ name, bytes: journal, at: now }, tab + ':journal');
        const entries = [];
        const cursor = store.openCursor();
        cursor.onerror = () => reject(cursor.error ?? new Error('IndexedDB cursor failed'));
        cursor.onsuccess = () => {
          const c = cursor.result;
          if (c) {
            entries.push([String(c.key), c.value]);
            c.continue();
            return;
          }
          const groups = new Map();
          for (const [key, value] of entries) {
            const id = key.replace(/:(base|journal)$/, '');
            const g = groups.get(id) ?? { at: 0, bytes: 0 };
            g.at = Math.max(g.at, value.at || 0);
            g.bytes += value.bytes?.byteLength || 0;
            groups.set(id, g);
          }
          const old = [...groups.entries()].filter(([id]) => id !== tab).sort((a, b) => a[1].at - b[1].at);
          let count = groups.size;
          let total = [...groups.values()].reduce((n, g) => n + g.bytes, 0);
          while (old.length && (count > mobileRecoveryMaxTabs || total > mobileRecoveryMaxBytes)) {
            const [id, g] = old.shift();
            store.delete(id + ':base');
            store.delete(id + ':journal');
            count--;
            total -= g.bytes;
          }
        };
      } catch (e) { try { tx.abort(); } catch {} reject(e); }
    });
  });
}
export function mobileRecoveryClear() {
  return mobileRecoveryRun(async () => {
    const db = await mobileRecoveryDb();
    const tab = mobileRecoveryTab();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('recovery', 'readwrite');
      const store = tx.objectStore('recovery');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
      try { store.delete(tab + ':base'); store.delete(tab + ':journal'); } catch (e) { try { tx.abort(); } catch {} reject(e); }
    });
  });
}
