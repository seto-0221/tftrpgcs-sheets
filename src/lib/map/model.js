// 作戦図（戦闘用マップ）のデータ。四角マス、階ごとにマスの中身と文字を持つ
//   cell: { t: "wall" } 遮蔽：通れず射線も通らない
//         { t: "door", open } 扉：閉じていると射線が通らない。開けると通れて射線も通る
//         { t: "stairs", dir: "up" | "down", to } 階段：上下階への通路
export const LIMIT = { min: 3, max: 60 };
export const DEFAULT_SIZE = { w: 20, h: 10 };
export const TOOLS = {
  select: { n: "選択", key: "1", d: "ドラッグで範囲を選び、中をドラッグで移動。コピー・切り取り・貼り付け・削除もできる" },
  wall: { n: "遮蔽", key: "2", d: "通れず、射線も通らない" },
  door: { n: "扉", key: "3", d: "置いた扉を押すと開閉。向きは右の欄かRキーで変える" },
  stairs: { n: "階段", key: "4", d: "上る向きに矢印。置いた階段を押すと向きが回る。同じ向きで並べるとつながる" },
  label: { n: "文字", key: "5", d: "部屋の名前などを書く" },
  erase: { n: "消す", key: "6", d: "なぞったマスの中身や文字を消す" },
  pan: { n: "移動", key: "7", d: "盤面を動かす（スマホ向け）" },
};
// 階段の上る向き（n=上 e=右 s=下 w=左）
export const DIRS = ["n", "e", "s", "w"];
export const DIR_NAME = { n: "上", e: "右", s: "下", w: "左" };
export const CELL_PX = [48, 96, 128]; // 書き出しの1マス。96pxをココフォリアの4マス分として既定にする

const uid = () => (crypto.randomUUID?.() || String(Date.now() + Math.random())).replace(/-/g, "").slice(0, 12);
export const key = (x, y) => `${x},${y}`;
export const parseKey = (k) => k.split(",").map(Number);

export function newFloor(name) {
  return { id: uid(), name, cells: {}, labels: [], under: null };
}
export function newMap(name = "無題の作戦図") {
  return { id: uid(), name, w: DEFAULT_SIZE.w, h: DEFAULT_SIZE.h, floors: [newFloor("1F")], cellPx: 96, created: Date.now(), updated: Date.now() };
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

// 古い形式（上り／下り）も読めるように
export const fixDir = (d) => (DIRS.includes(d) ? d : d === "down" ? "s" : "n");

// 読み込んだファイルが作戦図として使えるか確かめ、足りないところを補う
export function normalize(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.floors) || !raw.floors.length) return null;
  const w = clampSize(raw.w), h = clampSize(raw.h);
  const okCell = (c) => c && (c.t === "wall" || c.t === "door" || c.t === "stairs");
  const floors = raw.floors.slice(0, 20).map((f, i) => ({
    id: typeof f.id === "string" ? f.id.slice(0, 40) : uid(),
    name: String(f.name || `${i + 1}F`).slice(0, 12),
    cells: Object.fromEntries(Object.entries(f.cells || {}).filter(([k, c]) => /^\d+,\d+$/.test(k) && okCell(c)).map(([k, c]) => [k, {
      t: c.t, ...(c.t === "door" ? { open: !!c.open, axis: c.axis === "v" ? "v" : "h", flip: !!c.flip } : {}), ...(c.t === "stairs" ? { dir: fixDir(c.dir) } : {}),
    }])),
    labels: (Array.isArray(f.labels) ? f.labels : []).slice(0, 300).map((l) => ({ id: uid(), x: Number(l.x) | 0, y: Number(l.y) | 0, text: String(l.text || "").slice(0, 30) })).filter((l) => l.text),
    under: f.under && typeof f.under.src === "string" && f.under.src.startsWith("data:image/") ? { src: f.under.src, opacity: Number(f.under.opacity) || 0.5, fit: f.under.fit === "contain" ? "contain" : "stretch" } : null,
  }));
  return resize({ id: uid(), name: String(raw.name || "読み込んだ作戦図").slice(0, 40), w, h, floors, cellPx: CELL_PX.includes(raw.cellPx) ? raw.cellPx : 96, created: Date.now(), updated: Date.now() }, w, h);
}

// ── 範囲選択：切り出し・書き込み・消去 ──
export const normRect = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 });
export const inRect = (r, p) => !!r && !!p && p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;
export function takeRect(f, r) {
  const cells = {}, labels = [];
  for (const [k, c] of Object.entries(f.cells)) { const [x, y] = parseKey(k); if (inRect(r, { x, y })) cells[key(x - r.x, y - r.y)] = { ...c }; }
  for (const l of f.labels) if (inRect(r, l)) labels.push({ text: l.text, dx: l.x - r.x, dy: l.y - r.y });
  return { w: r.w, h: r.h, cells, labels };
}
export function clearRect(f, r) {
  return { ...f, cells: Object.fromEntries(Object.entries(f.cells).filter(([k]) => { const [x, y] = parseKey(k); return !inRect(r, { x, y }); })), labels: f.labels.filter((l) => !inRect(r, l)) };
}
// 書き込む：重なるところは上書き。盤面の外に出た部分は捨てる
export function putClip(f, clip, x0, y0, map) {
  const r = { x: x0, y: y0, w: clip.w, h: clip.h };
  const base = clearRect(f, r);
  const cells = { ...base.cells };
  for (const [k, c] of Object.entries(clip.cells)) { const [dx, dy] = parseKey(k); const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < map.w && y < map.h) cells[key(x, y)] = { ...c }; }
  const labels = [...base.labels, ...clip.labels.map((l) => ({ id: uid(), text: l.text, x: x0 + l.dx, y: y0 + l.dy })).filter((l) => l.x >= 0 && l.y >= 0 && l.x < map.w && l.y < map.h)];
  return { ...base, cells, labels };
}
