// 作戦図（戦闘用マップ）のデータ。四角マス、階ごとにマスの中身と文字を持つ
//   cell: { t: "wall" } 遮蔽：通れず射線も通らない
//         { t: "door", open } 扉：閉じていると射線が通らない。開けると通れて射線も通る
//         { t: "stairs", dir: "up" | "down", to } 階段：上下階への通路
export const LIMIT = { min: 3, max: 60 };
export const DEFAULT_SIZE = { w: 20, h: 10 };
export const TOOLS = {
  wall: { n: "遮蔽", key: "1", d: "通れず、射線も通らない" },
  door: { n: "扉", key: "2", d: "置いた扉を押すと開閉。閉じていると射線が通らない" },
  stairs: { n: "階段", key: "3", d: "上下階への通路" },
  label: { n: "文字", key: "4", d: "部屋の名前などを書く" },
  erase: { n: "消す", key: "5", d: "マスの中身や文字を消す" },
  pan: { n: "移動", key: "6", d: "盤面を動かす（スマホ向け）" },
};

const uid = () => (crypto.randomUUID?.() || String(Date.now() + Math.random())).replace(/-/g, "").slice(0, 12);
export const key = (x, y) => `${x},${y}`;
export const parseKey = (k) => k.split(",").map(Number);

export function newFloor(name) {
  return { id: uid(), name, cells: {}, labels: [], under: null };
}
export function newMap(name = "無題の作戦図") {
  return { id: uid(), name, w: DEFAULT_SIZE.w, h: DEFAULT_SIZE.h, floors: [newFloor("1F")], cellPx: 50, created: Date.now(), updated: Date.now() };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const clampSize = (v) => clamp(Math.round(Number(v) || 0), LIMIT.min, LIMIT.max);

// 盤面の大きさを変える。はみ出したマスと文字は捨てる
export function resize(map, w, h) {
  w = clampSize(w); h = clampSize(h);
  const floors = map.floors.map((f) => ({
    ...f,
    cells: Object.fromEntries(Object.entries(f.cells).filter(([k]) => { const [x, y] = parseKey(k); return x < w && y < h; })),
    labels: f.labels.filter((l) => l.x < w && l.y < h),
  }));
  return { ...map, w, h, floors };
}

// 扉の向き：左右が遮蔽なら横の扉（上下に通る）、上下が遮蔽なら縦の扉
export function doorAxis(cells, x, y) {
  const solid = (dx, dy) => ["wall", "door"].includes(cells[key(x + dx, y + dy)]?.t);
  const h = solid(-1, 0) + solid(1, 0), v = solid(0, -1) + solid(0, 1);
  return v > h ? "v" : "h";
}

// 列の記号：A..Z, AA..
export function colName(i) {
  let s = "";
  i += 1;
  while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); }
  return s;
}

// 読み込んだファイルが作戦図として使えるか確かめ、足りないところを補う
export function normalize(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.floors) || !raw.floors.length) return null;
  const w = clampSize(raw.w), h = clampSize(raw.h);
  const okCell = (c) => c && (c.t === "wall" || c.t === "door" || c.t === "stairs");
  const floors = raw.floors.slice(0, 20).map((f, i) => ({
    id: typeof f.id === "string" ? f.id.slice(0, 40) : uid(),
    name: String(f.name || `${i + 1}F`).slice(0, 12),
    cells: Object.fromEntries(Object.entries(f.cells || {}).filter(([k, c]) => /^\d+,\d+$/.test(k) && okCell(c)).map(([k, c]) => [k, {
      t: c.t, ...(c.t === "door" ? { open: !!c.open } : {}), ...(c.t === "stairs" ? { dir: c.dir === "down" ? "down" : "up", to: String(c.to || "").slice(0, 12) } : {}),
    }])),
    labels: (Array.isArray(f.labels) ? f.labels : []).slice(0, 300).map((l) => ({ id: uid(), x: Number(l.x) | 0, y: Number(l.y) | 0, text: String(l.text || "").slice(0, 30) })).filter((l) => l.text),
    under: f.under && typeof f.under.src === "string" && f.under.src.startsWith("data:image/") ? { src: f.under.src, opacity: Number(f.under.opacity) || 0.5, fit: f.under.fit === "contain" ? "contain" : "stretch" } : null,
  }));
  return resize({ id: uid(), name: String(raw.name || "読み込んだ作戦図").slice(0, 40), w, h, floors, cellPx: [32, 50, 64, 100].includes(raw.cellPx) ? raw.cellPx : 50, created: Date.now(), updated: Date.now() }, w, h);
}
