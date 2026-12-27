// シナリオはこの端末のブラウザ（IndexedDB）にだけ保存する。サーバーには送らない
const DB = "tfcs-scenarios", STORE = "scenarios";
let dbp;
function db() {
  dbp ||= new Promise((ok, ng) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ng(req.error);
  });
  return dbp;
}
const tx = async (mode, fn) => {
  const d = await db();
  return new Promise((ok, ng) => {
    const t = d.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(r?.result);
    t.onerror = () => ng(t.error);
  });
};
export const listScenarios = async () => ((await tx("readonly", (s) => s.getAll())) || []).sort((a, b) => b.updated - a.updated);
export const getScenario = (id) => tx("readonly", (s) => s.get(id));
export const putScenario = (m) => tx("readwrite", (s) => s.put({ ...m, updated: Date.now() }));
export const deleteScenario = (id) => tx("readwrite", (s) => s.delete(id));
