// 作戦図の描画。編集画面も書き出しも同じ関数で描く（見た目がずれないように）
import { key, parseKey, doorAxis, colName } from "./model";

export const INK = "#16181d";
const WALL = "#23262d", HATCH = "#3d414b", GRID = "#c9ccd4", GRID5 = "#9aa0ab", SUB = "#5c6070";
const FONT_JP = '"Noto Sans JP", system-ui, sans-serif';
const FONT_MONO = '"Share Tech Mono", ui-monospace, monospace';

// 図面（共有用）の外枠の大きさ
export function frameBox(map, cell) {
  const pad = Math.max(34, Math.round(cell * 0.8));
  const foot = 104;
  return { pad, foot, w: pad * 2 + map.w * cell, h: pad * 2 + map.h * cell + foot };
}

function drawUnder(g, img, under, W, H) {
  if (!img || !under) return;
  g.save();
  g.globalAlpha = under.opacity ?? 0.5;
  if (under.fit === "contain") {
    const k = Math.min(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  } else g.drawImage(img, 0, 0, W, H);
  g.restore();
}

function drawWall(g, x, y, c) {
  // 無地で塗る（隣どうしが継ぎ目なく1つの塊に見えるように）
  g.fillStyle = WALL;
  g.fillRect(x, y, c, c);
}

function drawDoor(g, x, y, c, open, axis, flip) {
  const lw = Math.max(2, c * 0.12), jamb = c * 0.12;
  g.save();
  g.translate(x + c / 2, y + c / 2);
  if (axis === "v") g.rotate(Math.PI / 2);
  if (flip) g.scale(1, -1); // 開く側を反対に
  g.fillStyle = WALL;
  g.fillRect(-c / 2, -lw, jamb, lw * 2);
  g.fillRect(c / 2 - jamb, -lw, jamb, lw * 2);
  g.fillStyle = INK;
  if (!open) {
    // 閉：枠のあいだを太い板でふさぐ
    g.fillRect(-c / 2 + jamb, -lw / 2, c - jamb * 2, lw);
  } else {
    // 開：板を90度ひらき、軌跡の弧を点線で
    const r = c - jamb * 2;
    g.fillRect(-c / 2 + jamb, -r, lw, r);
    g.strokeStyle = INK; g.lineWidth = Math.max(1, c / 36);
    g.setLineDash([Math.max(2, c / 16), Math.max(2, c / 16)]);
    g.beginPath(); g.arc(-c / 2 + jamb, 0, r, -Math.PI / 2, 0); g.stroke();
  }
  g.restore();
}

// 階段：上る向きを上にして描く。同じ向きの階段が隣にあれば、踏み板と手すりをつなげる
const ROT = { n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 };
const FWD = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
function drawStairs(g, x, y, c, dir = "n", cells = {}, cx = 0, cy = 0) {
  const [fx, fy] = FWD[dir] || FWD.n;
  const same = (dx, dy) => { const o = cells[key(cx + dx, cy + dy)]; return o?.t === "stairs" && (o.dir || "n") === dir; };
  const fwd = same(fx, fy), back = same(-fx, -fy), left = same(fy, -fx), right = same(-fy, fx);
  const h = c / 2, m = c * 0.1;
  g.save();
  g.translate(x + h, y + h);
  g.rotate(ROT[dir] ?? 0);
  g.strokeStyle = INK; g.lineWidth = Math.max(1, c / 30);
  const xl = left ? -h : -h + m, xr = right ? h : h - m;
  const yt = fwd ? -h : -h + m, yb = back ? h : h - m;
  // 踏み板：マスの境目をまたいでも同じ間隔になるよう、半段ずらして4本
  g.beginPath();
  for (let i = 0; i < 4; i++) { const yy = -h + c / 8 + (c / 4) * i; if (yy > yt && yy < yb) { g.moveTo(xl, yy); g.lineTo(xr, yy); } }
  // 手すり（外側だけ）と、上端・下端
  if (!left) { g.moveTo(xl, yt); g.lineTo(xl, yb); }
  if (!right) { g.moveTo(xr, yt); g.lineTo(xr, yb); }
  if (!fwd) { g.moveTo(xl, yt); g.lineTo(xr, yt); }
  if (!back) { g.moveTo(xl, yb); g.lineTo(xr, yb); }
  g.stroke();
  // 上る向きの矢印：つながっていれば線を通し、上端のマスにだけ矢じり
  g.lineWidth = Math.max(1.5, c / 16);
  const top = fwd ? -h : -h + m * 2.6, bot = back ? h : h - m * 2;
  g.beginPath(); g.moveTo(0, bot); g.lineTo(0, top); g.stroke();
  if (!fwd) {
    const s = c * 0.14;
    g.fillStyle = INK;
    g.beginPath(); g.moveTo(0, -h + m * 1.2); g.lineTo(-s, -h + m * 1.2 + s * 1.4); g.lineTo(s, -h + m * 1.2 + s * 1.4); g.closePath(); g.fill();
  }
  g.restore();
}

function drawLabel(g, l, c) {
  const size = Math.max(11, Math.round(c * 0.42));
  g.save();
  g.font = `700 ${size}px ${FONT_JP}`;
  g.textAlign = "left"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = Math.max(3, size / 4); g.strokeStyle = "#fff";
  const tx = l.x * c + c * 0.12, ty = l.y * c + c / 2;
  g.strokeText(l.text, tx, ty);
  g.fillStyle = INK; g.fillText(l.text, tx, ty);
  g.restore();
}

// 選んだ範囲の枠（点線）
export function drawSelection(g, r, cell, floating) {
  if (!r) return;
  g.save();
  g.lineWidth = 2;
  g.strokeStyle = "#fff"; g.strokeRect(r.x * cell + 1, r.y * cell + 1, r.w * cell - 2, r.h * cell - 2);
  g.strokeStyle = "#c8282e"; g.setLineDash([6, 4]);
  g.strokeRect(r.x * cell + 1, r.y * cell + 1, r.w * cell - 2, r.h * cell - 2);
  if (floating) { g.fillStyle = "rgba(200,40,46,.06)"; g.fillRect(r.x * cell, r.y * cell, r.w * cell, r.h * cell); }
  g.restore();
}

// 盤面だけ（原点は盤面の左上）。opt.grid=false で格子を描かない
export function drawBoard(g, map, floor, cell, opt = {}) {
  const W = map.w * cell, H = map.h * cell;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  drawUnder(g, opt.underImg, floor.under, W, H);
  // 塗り（下敷きの上、マス目の下）
  const pa = Number(map.paintAlpha) || 1;
  g.globalAlpha = pa;
  for (const [k, c] of Object.entries(floor.paint || {})) { const [x, y] = parseKey(k); g.fillStyle = c; g.fillRect(x * cell, y * cell, cell, cell); }
  g.globalAlpha = 1;
  if (opt.grid !== false) {
    g.lineWidth = 1;
    for (let i = 0; i <= map.w; i++) { g.strokeStyle = i % 5 === 0 ? GRID5 : GRID; g.beginPath(); g.moveTo(i * cell + 0.5, 0); g.lineTo(i * cell + 0.5, H); g.stroke(); }
    for (let j = 0; j <= map.h; j++) { g.strokeStyle = j % 5 === 0 ? GRID5 : GRID; g.beginPath(); g.moveTo(0, j * cell + 0.5); g.lineTo(W, j * cell + 0.5); g.stroke(); }
  }
  for (const [k, c] of Object.entries(floor.cells)) {
    const [x, y] = parseKey(k);
    if (c.t === "wall") drawWall(g, x * cell, y * cell, cell);
  }
  for (const [k, c] of Object.entries(floor.cells)) {
    const [x, y] = parseKey(k);
    if (c.t === "door") drawDoor(g, x * cell, y * cell, cell, c.open, c.axis || doorAxis(floor.cells, x, y), c.flip);
    if (c.t === "stairs") drawStairs(g, x * cell, y * cell, cell, c.dir || "n", floor.cells, x, y);
  }
  for (const l of floor.labels) drawLabel(g, l, cell);
  // 外周
  g.strokeStyle = INK; g.lineWidth = 2;
  g.strokeRect(1, 1, W - 2, H - 2);
}

// 図面（共有用）：座標・表題欄つき
export function drawFrame(g, map, floor, cell, opt = {}) {
  const { pad, foot, w, h } = frameBox(map, cell);
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  g.save(); g.translate(pad, pad);
  drawBoard(g, map, floor, cell, opt);
  g.restore();
  // 座標
  g.fillStyle = SUB;
  g.font = `${Math.round(Math.min(18, Math.max(11, cell * 0.32)))}px ${FONT_MONO}`;
  g.textAlign = "center"; g.textBaseline = "middle";
  for (let i = 0; i < map.w; i++) { const cx = pad + i * cell + cell / 2; g.fillText(colName(i), cx, pad / 2); g.fillText(colName(i), cx, pad + map.h * cell + pad / 2); }
  for (let j = 0; j < map.h; j++) { const cy = pad + j * cell + cell / 2; g.fillText(String(j + 1), pad / 2, cy); g.fillText(String(j + 1), pad + map.w * cell + pad / 2, cy); }
  // 表題欄
  const y0 = pad * 2 + map.h * cell;
  g.fillStyle = INK; g.fillRect(0, y0, w, foot);
  g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.font = `800 30px ${FONT_JP}`;
  const title = `${map.name}　${floor.name}`;
  g.fillText(title, 28, y0 + 48);
  g.fillStyle = "#c9ccd4"; g.font = `14px ${FONT_MONO}`;
  const d = new Date();
  g.fillText(`OPERATION MAP ── ${map.w}×${map.h} CELLS ── ${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`, 28, y0 + 78);
  g.textAlign = "right";
  g.font = `700 14px ${FONT_JP}`; g.fillStyle = "#fff";
  g.fillText("環境庁 神祇部　作戦図", w - 28, y0 + 44);
  g.font = `12px ${FONT_MONO}`; g.fillStyle = "#c9ccd4";
  g.fillText("TACTICAL EXORCIST TRPG / UNOFFICIAL ── env-zingidb.jp", w - 28, y0 + 74);
  // 凡例
  const lg = [["遮蔽", "wall"], ["扉（閉）", "door0"], ["扉（開）", "door1"], ["階段", "stairs"]];
  g.font = `800 30px ${FONT_JP}`;
  const tw = g.measureText(title).width;
  let lx = Math.max(28 + tw + 60, w * 0.36);
  if (lx + 400 > w - 330) return; // 狭い図面では凡例を省く
  g.textAlign = "left"; g.font = `500 13px ${FONT_JP}`;
  for (const [n, t] of lg) {
    const s = 26, ly = y0 + (foot - s) / 2;
    g.fillStyle = "#fff"; g.fillRect(lx, ly, s, s);
    if (t === "wall") drawWall(g, lx, ly, s);
    else if (t === "stairs") drawStairs(g, lx, ly, s, "n");
    else drawDoor(g, lx, ly, s, t === "door1", "h");
    g.fillStyle = "#fff"; g.fillText(n, lx + s + 8, ly + s / 2 + 5);
    lx += s + 8 + g.measureText(n).width + 22;
  }
}

export const cellAt = (map, px, py, cell) => {
  const x = Math.floor(px / cell), y = Math.floor(py / cell);
  return x >= 0 && y >= 0 && x < map.w && y < map.h ? { x, y } : null;
};
export { key };
