// シナリオに挿入する画像。ファイルは端末の中（IndexedDB）に縮めて保存し、作戦図はその場で描く
import { useEffect, useState } from "react";
import { getImage, putImage } from "./store";
import { getMap } from "@/lib/map/store";
import { drawBoard } from "@/lib/map/render";

const loadImg = (src) => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = src; });
const toBlob = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));
export const blobToDataUrl = (b) => new Promise((ok, ng) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ng; r.readAsDataURL(b); });
export const dataUrlToBlob = async (u) => (await fetch(u)).blob();

// 大きすぎる画像は長い辺2000pxまで縮める。透過は保ったまま
export async function saveImageFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    let b = await toBlob(c, "image/webp", 0.88);
    if (!b || b.type !== "image/webp") b = await toBlob(c, "image/png");
    return putImage(b);
  } finally { URL.revokeObjectURL(url); }
}

// 作戦図のある階を画像にする（1マス48px）
export async function renderMapFloor(mapId, floorId, cell = 48) {
  const m = await getMap(mapId);
  if (!m) return null;
  const f = m.floors.find((x) => x.id === floorId) || m.floors[0];
  const under = f.under?.src ? await loadImg(f.under.src).catch(() => null) : null;
  const c = document.createElement("canvas");
  c.width = m.w * cell; c.height = m.h * cell;
  drawBoard(c.getContext("2d"), m, f, cell, { underImg: under });
  return { url: c.toDataURL("image/png"), name: `${m.name} ${f.name}` };
}

// 画像ブロックの表示用URL
export async function imageUrlOf(b) {
  if (b.src === "file" && b.img) { const blob = await getImage(b.img); return blob ? URL.createObjectURL(blob) : ""; }
  if (b.src === "map" && b.map) return (await renderMapFloor(b.map, b.floor))?.url || "";
  if (b.src === "url" && b.url) return b.url;
  return "";
}
// 書き出し用：どこでも開けるよう data URL にする（外部URLの画像はそのまま）
export async function imageDataOf(b) {
  if (b.src === "file" && b.img) { const blob = await getImage(b.img); return blob ? blobToDataUrl(blob) : ""; }
  if (b.src === "map" && b.map) return (await renderMapFloor(b.map, b.floor))?.url || "";
  if (b.src === "url" && b.url) {
    // シートの立ち絵も中身を取り込んでおく（印刷で確実に出し、ファイルを別の端末で開いても見られるように）
    try { const r = await fetch(b.url, { mode: "cors", referrerPolicy: "no-referrer" }); if (r.ok) return blobToDataUrl(await r.blob()); } catch { /* 取れなければURLのまま */ }
    return b.url;
  }
  return "";
}
export function useImageUrl(b) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let alive = true, made = "";
    imageUrlOf(b).then((u) => { if (!alive) { if (u.startsWith("blob:")) URL.revokeObjectURL(u); return; } made = u; setUrl(u); }, () => setUrl(""));
    return () => { alive = false; if (made.startsWith("blob:")) URL.revokeObjectURL(made); };
  }, [b.src, b.img, b.map, b.floor, b.url]);
  return url;
}
// シナリオ中の画像をまとめて data URL に（印刷・ファイル書き出し用）
export async function collectImages(s) {
  const out = {};
  if (s.thumb?.src) { try { const u = await imageDataOf(s.thumb); if (u) out.__thumb = u; } catch { /* 飛ばす */ } }
  for (const c of s.chapters) for (const b of c.blocks) if (b.t === "image") { try { const u = await imageDataOf(b); if (u) out[b.id] = u; } catch { /* 読めない画像は飛ばす */ } }
  return out;
}
// 読み込んだファイルに入っていた画像を、この端末に保存して差し替える
export async function restoreImages(raw) {
  const imgs = raw?.images || {};
  if (raw?.thumb) {
    const u = imgs.__thumb;
    if (typeof u === "string" && u.startsWith("data:image/")) { try { raw.thumb = { src: "file", img: await putImage(await dataUrlToBlob(u)), url: "", map: "", floor: "" }; } catch { raw.thumb = {}; } }
    else if (raw.thumb.src !== "url") raw.thumb = {};
  }
  for (const c of raw?.chapters || []) for (const b of c.blocks || []) {
    if (b.t !== "image") continue;
    const u = imgs[b.id];
    if (typeof u === "string" && u.startsWith("data:image/")) {
      try { b.img = await putImage(await dataUrlToBlob(u)); b.src = "file"; } catch { b.src = ""; }
    } else if (b.src !== "url") { b.src = ""; b.img = ""; }
    b.map = ""; b.floor = "";
  }
  return raw;
}
