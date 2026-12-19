import { supabase, SUPABASE_URL } from "@/lib/supabase";

// 立ち絵の置き場。Supabase Storage の容量と転送量を節約するため、
// 送る前にブラウザでWebPに縮めて、本体と一覧用の小さい画像の2枚を置く。
const BUCKET = "avatars";
const MAIN = { w: 1200, h: 1600, target: 200 * 1024 }; // 本体：この枠に収め、200KB以下を目指す
const THUMB = { w: 240, h: 320, target: 24 * 1024 };    // 一覧・切り替えボタン用
const QUALITIES = [0.86, 0.8, 0.72, 0.64, 0.56];

const base = () => supabase.storage.from(BUCKET).getPublicUrl("x").data.publicUrl.slice(0, -1);
const ownPath = (url) => (typeof url === "string" && url.startsWith(base()) ? url.slice(base().length) : null);

// 自分の置き場の本体なら、一覧用の小さい画像のURLを返す。外部URLや旧形式はそのまま
export function thumbOf(url) {
  const p = ownPath(url);
  return p && /\.m\.webp$/.test(p) ? url.replace(/\.m\.webp$/, ".t.webp") : url;
}

async function decode(file) {
  if ("createImageBitmap" in window) {
    try { return await createImageBitmap(file); } catch { /* 下の方法で読む */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(src, box) {
  const sw = src.width, sh = src.height;
  const k = Math.min(1, box.w / sw, box.h / sh);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw * k));
  c.height = Math.max(1, Math.round(sh * k));
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

const toBlob = (c, q) => new Promise((ok) => c.toBlob(ok, "image/webp", q));

// WebPで書き出せないブラウザ（古いSafari）は、必要なときだけ変換用の部品を読み込む
let jsq;
async function encodeFallback(c, q) {
  jsq ||= import("@jsquash/webp");
  const { encode } = await jsq;
  const data = c.getContext("2d").getImageData(0, 0, c.width, c.height);
  const buf = await encode(data, { quality: Math.round(q * 100) });
  return new Blob([buf], { type: "image/webp" });
}

async function encode(c, target) {
  let last;
  for (const q of QUALITIES) {
    let b = await toBlob(c, q);
    if (!b || b.type !== "image/webp") b = await encodeFallback(c, q);
    last = b;
    if (b.size <= target) break;
  }
  return last;
}

// 1枚を本体と一覧用の2枚に縮める
export async function shrink(file) {
  const src = await decode(file);
  const main = await encode(draw(src, MAIN), MAIN.target);
  const thumb = await encode(draw(src, THUMB), THUMB.target);
  src.close?.();
  return { main, thumb };
}

// 1枚を縮めて置き、本体のURLを返す
export async function uploadImage(file, uid) {
  const { main, thumb } = await shrink(file);
  const id = crypto.randomUUID();
  const opt = { contentType: "image/webp", cacheControl: "31536000", upsert: false };
  const s = supabase.storage.from(BUCKET);
  const a = await s.upload(`${uid}/${id}.m.webp`, main, opt);
  if (a.error) throw a.error;
  const b = await s.upload(`${uid}/${id}.t.webp`, thumb, opt);
  if (b.error) throw b.error;
  return s.getPublicUrl(`${uid}/${id}.m.webp`).data.publicUrl;
}

// シートから外した画像を置き場からも消す。自分の置き場のもので、
// 複製したシートなど自分の他のシートが使っていないものだけ。失敗しても保存や削除は止めない
export async function removeImages(urls) {
  try {
    const mine = urls.filter((u) => ownPath(u));
    if (!mine.length) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase.from("sheets").select("data->avatar_urls, data->avatar_url").eq("owner_id", user.id);
    if (error) return;
    const used = new Set(data.flatMap((r) => [...(r.avatar_urls || []), r.avatar_url]).filter(Boolean));
    const free = mine.filter((u) => !used.has(u));
    // 旧サイトから移した画像（legacy/…）は本人には消せないので、サーバー側に片付けを頼む
    const isLegacy = (u) => ownPath(u).startsWith("legacy/");
    const paths = free.filter((u) => !isLegacy(u)).map(ownPath)
      .flatMap((p) => (/\.m\.webp$/.test(p) ? [p, p.replace(/\.m\.webp$/, ".t.webp")] : [p]));
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
    const legacy = free.filter(isLegacy);
    if (legacy.length) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await fetch(`${SUPABASE_URL}/functions/v1/release-images`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}`, "content-type": "application/json" },
          body: JSON.stringify({ urls: legacy }),
        });
      }
    }
  } catch { /* 画像が残るだけなので黙って続ける */ }
}

// 外部URLが画像として表示できるか確かめる
export function probeUrl(url) {
  return new Promise((ok) => {
    let u;
    try { u = new URL(url.trim()); } catch { return ok(false); }
    if (u.protocol !== "https:") return ok(false);
    const img = new Image();
    const t = setTimeout(() => ok(false), 10000);
    img.onload = () => { clearTimeout(t); ok(img.naturalWidth > 0); };
    img.onerror = () => { clearTimeout(t); ok(false); };
    img.referrerPolicy = "no-referrer";
    img.src = u.href;
  });
}
