
export function takeWebAsset(name) {
  const assets = globalThis.__webAssets;
  if (!assets || assets[name] == null) return null;
  const value = assets[name];
  assets[name] = null;
  return value;
}
export function takeWebAssetLocale() {
  const assets = globalThis.__webAssets;
  if (!assets || !assets.locale) return null;
  const value = assets.locale;
  assets.locale = null;
  return value;
}
export function webAssetsReady() {
  const assets = globalThis.__webAssets;
  if (!assets || !assets.ready) return Promise.resolve();
  const ready = assets.ready;
  assets.ready = null;
  return ready;
}
export function readerImport(path) {
  return import(new URL(path, document.baseURI).href);
}
export function readerFetchBytes(url) {
  return fetch(new URL(url, document.baseURI)).then((response) => {
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return response.arrayBuffer();
  }).then((buffer) => new Uint8Array(buffer));
}
