
export function scopePath() {
  try {
    const base = globalThis.document?.baseURI || globalThis.location?.href;
    if (base) return new URL('./', base).pathname;
  } catch {}
  return '/';
}
function localStore() {
  const ls = globalThis.localStorage;
  if (!ls) throw new Error('localStorage unavailable');
  return ls;
}
export function lsGet(key) {
  return localStore().getItem(key);
}
export function lsSet(key, value) {
  localStore().setItem(key, value);
}
export function lsRemove(key) {
  try { localStore().removeItem(key); } catch {}
}
export function watchStorage(settingsKey, stateKey, onChange) {
  try {
    globalThis.addEventListener?.('storage', (event) => {
      const k = event?.key ?? null;
      if (k === null || k === settingsKey || k === stateKey) {
        onChange(k === null || k === settingsKey, k === null || k === stateKey);
      }
    });
  } catch {}
}
let persistAsked = false;
export function requestPersist() {
  if (persistAsked) return;
  persistAsked = true;
  try {
    const st = globalThis.navigator?.storage;
    if (!st || typeof st.persist !== 'function') return;
    const ask = () => Promise.resolve(st.persist()).catch(() => {});
    if (typeof st.persisted === 'function') {
      Promise.resolve(st.persisted()).then((yes) => { if (!yes) ask(); }).catch(() => {});
    } else {
      ask();
    }
  } catch {}
}
let dbPromise = null;
function openDb(name) {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let idb;
    try { idb = globalThis.indexedDB; } catch (e) { reject(e); return; }
    if (!idb) { reject(new Error('IndexedDB unavailable')); return; }
    let req;
    try { req = idb.open(name, 1); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('signatures')) db.createObjectStore('signatures');
      if (!db.objectStoreNames.contains('stamps')) db.createObjectStore('stamps');
    };
    req.onblocked = () => reject(new Error('IndexedDB open blocked'));
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  }).catch((e) => { dbPromise = null; throw e; });
  return dbPromise;
}
function readAllStore(tx, name) {
  return new Promise((resolve, reject) => {
    const out = [];
    const req = tx.objectStore(name).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        out.push([cursor.key, cursor.value]);
        cursor.continue();
      } else {
        resolve(out);
      }
    };
    req.onerror = () => reject(req.error ?? new Error('IndexedDB cursor failed'));
  });
}
export async function idbLoadAll(name) {
  const db = await openDb(name);
  const tx = db.transaction(['signatures', 'stamps'], 'readonly');
  const [signatures, stamps] = await Promise.all([
    readAllStore(tx, 'signatures'),
    readAllStore(tx, 'stamps'),
  ]);
  return { signatures, stamps };
}
let writeQueue = Promise.resolve();
export function idbCommit(name, storeName, puts, deletes) {
  const run = async () => {
    const db = await openDb(name);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
      try {
        for (const [key, value] of puts) store.put(value, key);
        for (const key of deletes) store.delete(key);
      } catch (e) {
        try { tx.abort(); } catch {}
        reject(e);
      }
    });
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.catch(() => {});
  return next;
}
