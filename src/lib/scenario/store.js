// シナリオはこの端末のブラウザ（IndexedDB）にだけ保存する。サーバーには送らない
const DB = "tfcs-scenarios", STORE = "scenarios", IMAGES = "images";
let dbp;
function db() {
  dbp ||= new Promise((ok, ng) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: "id" });
      if (!d.objectStoreNames.contains(IMAGES)) d.createObjectStore(IMAGES); // 挿入した画像（Blob）。キーは画像のid
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ng(req.error);
  });
  return dbp;
}
const tx = async (mode, fn, store = STORE) => {
  const d = await db();
  return new Promise((ok, ng) => {
    const t = d.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => ok(r?.result);
    t.onerror = () => ng(t.error);
  });
};
export const listScenarios = async () => ((await tx("readonly", (s) => s.getAll())) || []).sort((a, b) => b.updated - a.updated);
export const getScenario = (id) => tx("readonly", (s) => s.get(id));
export const putScenario = (m) => tx("readwrite", (s) => s.put({ ...m, updated: Date.now() }));
export const deleteScenario = (id) => tx("readwrite", (s) => s.delete(id));

export const putImage = async (blob, id = (crypto.randomUUID?.() || String(Date.now())).replace(/-/g, "").slice(0, 16)) => { await tx("readwrite", (s) => s.put(blob, id), IMAGES); return id; };
export const getImage = (id) => tx("readonly", (s) => s.get(id), IMAGES);
export const deleteImage = (id) => tx("readwrite", (s) => s.delete(id), IMAGES);
