// 作戦図の書き出し：画像（盤面のみ／図面）、ユドナリウム系の部屋データ（zip）、作戦図ファイル（JSON）
import { drawBoard, drawFrame, frameBox } from "./render";

const loadImg = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const fontsReady = async () => {
  try { await Promise.all(['700 20px "Noto Sans JP"', '800 30px "Noto Sans JP"', '20px "Share Tech Mono"'].map((f) => document.fonts.load(f))); } catch { /* 読めなくても描く */ }
};
const safe = (s) => String(s || "作戦図").replace(/[\\/:*?"<>|\s]+/g, "").slice(0, 40) || "作戦図";
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const toBlob = (c) => new Promise((ok) => c.toBlob(ok, "image/png"));

export async function renderFloor(map, floor, cell, framed) {
  await fontsReady();
  const underImg = await loadImg(floor.under?.src);
  const c = document.createElement("canvas");
  if (framed) { const b = frameBox(map, cell); c.width = b.w; c.height = b.h; drawFrame(c.getContext("2d"), map, floor, cell, { underImg }); }
  else { c.width = map.w * cell; c.height = map.h * cell; drawBoard(c.getContext("2d"), map, floor, cell, { underImg }); }
  return c;
}

// 盤面のみ：1マス＝cell px ちょうどで、余白なし（ココフォリア等の背景に）
export async function exportBoardPng(map, floor, cell) {
  download(await toBlob(await renderFloor(map, floor, cell, false)), `${safe(map.name)}_${safe(floor.name)}_${map.w}x${map.h}.png`);
}
// 図面：座標と表題欄つき（共有・ハンドアウト用）
export async function exportFramePng(map, floor, cell) {
  download(await toBlob(await renderFloor(map, floor, cell, true)), `${safe(map.name)}_${safe(floor.name)}_図面.png`);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
async function sha256(buf) {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// ユドナリウム系（ユドナリウム・ユドナリウムAxe など）の部屋データ。階ごとに1枚のテーブルになる
// 画像は中身のSHA-256を名前と識別子にする（ユドナリウムが画像を見分ける方法と同じ）
export async function exportRoomZip(map) {
  const { zipSync, strToU8 } = await import("fflate");
  const files = {};
  const tables = [];
  const cell = 50; // ユドナリウムの1マスは50px
  for (const [i, f] of map.floors.entries()) {
    const c = await renderFloor(map, f, cell, false);
    const buf = new Uint8Array(await (await toBlob(c)).arrayBuffer());
    const id = await sha256(buf);
    files[`${id}.png`] = buf;
    tables.push(`<game-table name="${esc(`${map.name} ${f.name}`)}" width="${map.w}" height="${map.h}" gridSize="${cell}" imageIdentifier="${id}" backgroundImageIdentifier="" backgroundFilterType="" selected="${i === 0}" gridType="0" gridColor="#000000e6"></game-table>`);
  }
  files["data.xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<room>${tables.join("")}</room>`);
  download(new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }), `${safe(map.name)}_部屋データ.zip`);
}

// 作戦図ファイル（あとで読み込んで続きを作れる。人に渡すこともできる）
export function exportMapJson(map) {
  const { id, created, updated, ...rest } = map; // 端末ごとの管理用の値は入れない
  download(new Blob([JSON.stringify({ format: "tfcs-map", version: 1, ...rest })], { type: "application/json" }), `${safe(map.name)}.tfmap.json`);
}

// 下敷き画像：大きすぎる画像は縮めて、端末の中にだけ持つ
export async function readUnderlay(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    if (!img) throw new Error("bad image");
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.86);
  } finally { URL.revokeObjectURL(url); }
}
