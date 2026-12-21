const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("AnimeAvatarStudio", 1);
  request.onupgradeneeded = () =>
    request.result.createObjectStore("characters", { keyPath: "id" });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function transact(mode, action) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const t = db.transaction("characters", mode);
    const req = action(t.objectStore("characters"));
    t.oncomplete = () => resolve(req.result);
    t.onabort = () => reject(t.error);
  });
}
export async function recent() {
  const rows = await transact("readonly", (s) => s.getAll());
  return rows.sort((a, b) => b.time - a.time);
}
export function forget(id) {
  return transact("readwrite", (s) => s.delete(id));
}
export function remember(id, recipe, portrait) {
  return transact("readwrite", (s) =>
    s.put({ id, recipe, portrait, time: Date.now() }),
  );
}
export function download(data, name) {
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/octet-stream" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name.replace(/[<>:"/\\|?*]/g, "-");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function encoded(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
