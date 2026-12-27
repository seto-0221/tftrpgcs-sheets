// シナリオはこの端末のブラウザ（IndexedDB）にだけ保存する。サーバーには送らない
const DB = "tfcs-scenarios", STORE = "scenarios", IMAGES = "images", SNAPS = "snapshots";
let dbp;
function db() {
  dbp ||= new Promise((ok, ng) => {
    const req = indexedDB.open(DB, 3);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: "id" });
      if (!d.objectStoreNames.contains(IMAGES)) d.createObjectStore(IMAGES); // 挿入した画像（Blob）。キーは画像のid
      if (!d.objectStoreNames.contains(SNAPS)) d.createObjectStore(SNAPS, { keyPath: "id" }).createIndex("sid", "sid"); // 版の履歴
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

// 版の履歴：{ id, sid（シナリオのid）, at, label, auto, data（その時点のシナリオ）}
// 1つのシナリオにつき、自動の版は新しい20件、手動の版は新しい30件まで残す
const KEEP = { auto: 20, manual: 30 };
export const listSnapshots = async (sid) => ((await tx("readonly", (s) => s.index("sid").getAll(sid), SNAPS)) || []).sort((a, b) => b.at - a.at);
export async function putSnapshot(scn, label, auto = false) {
  const { updated, ...data } = scn;
  const list = await listSnapshots(scn.id);
  const same = list[0] && JSON.stringify(list[0].data) === JSON.stringify(data);
  if (same && auto) return null; // 直前の版と同じ中身なら自動では残さない
  const snap = { id: `${scn.id}-${Date.now()}`, sid: scn.id, at: Date.now(), label, auto, data: structuredClone(data) };
  await tx("readwrite", (s) => s.put(snap), SNAPS);
  const old = list.filter((x) => x.auto === auto).slice(auto ? KEEP.auto - 1 : KEEP.manual - 1);
  for (const x of old) await tx("readwrite", (s) => s.delete(x.id), SNAPS);
  return snap;
}
export const deleteSnapshot = (id) => tx("readwrite", (s) => s.delete(id), SNAPS);
export async function deleteSnapshotsOf(sid) { for (const x of await listSnapshots(sid)) await deleteSnapshot(x.id); }
