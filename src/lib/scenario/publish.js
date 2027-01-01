// 作戦立案のシナリオをサイトで公開する。端末の中のシナリオを写して置く（GMメモと下書き欄は外す）
import { supabase } from "@/lib/supabase";
import { uploadImage, removeImages } from "@/lib/images";
import { imageDataOf } from "./images";
import { normalize } from "./model";

const TABLE = "public_scenarios";
const MAX_IMAGES = 30;
const LIST_COLS = "id,title,author,summary,thumb_url,listed,updated_at";

async function dataUrlToFile(u, name) {
  const blob = await (await fetch(u)).blob();
  return new File([blob], name, { type: blob.type || "image/png" });
}

// 公開する中身：GMメモのブロックと、テーマ・プロット・相関図の下書き欄を外す
function strip(s) {
  const c = structuredClone(s);
  delete c.plot;
  delete c.updated;
  c.chapters = c.chapters.map((ch) => ({ ...ch, blocks: ch.blocks.filter((b) => b.t !== "memo") }));
  return c;
}

export const countImages = (s) => (s.thumb?.src ? 1 : 0) + s.chapters.reduce((n, c) => n + c.blocks.filter((b) => b.t === "image" && b.src && b.t !== "memo").length, 0);

// 画像はサイトの置き場に写す（端末の中の画像・作戦図・シートの立ち絵、どれも公開後に消えないように）
async function uploadAll(c, uid, onStep) {
  const ups = [];
  const one = async (b, name) => {
    const d = await imageDataOf(b);
    if (!d) return null;
    if (!d.startsWith("data:")) return { url: d }; // 中身を読めない外部の画像は、URLのまま
    const url = await uploadImage(await dataUrlToFile(d, name), uid);
    ups.push(url);
    return { url };
  };
  const total = countImages(c);
  if (total > MAX_IMAGES) throw new Error(`画像は${MAX_IMAGES}枚までです（今は${total}枚）`);
  let n = 0;
  try {
    if (c.thumb?.src) { onStep?.(++n, total); const r = await one(c.thumb, "thumb.png"); c.thumb = r ? { src: "url", url: r.url, img: "", map: "", floor: "" } : { src: "" }; }
    for (const ch of c.chapters) for (const b of ch.blocks) if (b.t === "image" && b.src) {
      onStep?.(++n, total);
      const r = await one(b, "image.png");
      Object.assign(b, r ? { src: "url", url: r.url, img: "", map: "", floor: "" } : { src: "", url: "" });
    }
  } catch (e) { await removeImages(ups).catch(() => {}); throw e; }
  return ups;
}

export async function getMine(localId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from(TABLE).select(LIST_COLS + ",images").eq("owner_id", user.id).eq("local_id", localId).maybeSingle();
  return data || null;
}

// 公開中の版の中身（自分のもの）
export async function getMineData(localId) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from(TABLE).select("title,data").eq("owner_id", user.id).eq("local_id", localId).maybeSingle();
  if (error) throw error;
  return data || null;
}

// 公開中の版を、端末の下書きに重ねる。公開していないもの（GMメモ、テーマ・プロット・相関図）と、端末の中の画像は下書きのものを残す
export function mergePublic(local, pub) {
  const d = pub?.data;
  if (!d || !Array.isArray(d.chapters)) return null;
  const chapters = d.chapters.map((c) => {
    const old = local.chapters.find((x) => x.id === c.id)?.blocks || [];
    const blocks = (c.blocks || []).map((b) => {
      const o = b.t === "image" && old.find((x) => x.id === b.id && x.t === "image" && x.src);
      return o ? { ...b, src: o.src, img: o.img, map: o.map, floor: o.floor, url: o.url } : b;
    });
    old.forEach((m, i) => { // GMメモは、下書きで直前にあったブロックの後ろへ
      if (m.t !== "memo") return;
      let at = 0;
      for (let k = i - 1; k >= 0; k--) { const n = blocks.findIndex((b) => b.id === old[k].id); if (n >= 0) { at = n + 1; break; } }
      blocks.splice(at, 0, m);
    });
    return { ...c, blocks };
  });
  return { ...local, ...d, id: local.id, created: local.created, plot: local.plot, title: pub.title || local.title, thumb: local.thumb?.src ? local.thumb : d.thumb || local.thumb, chapters };
}

export async function publish(s, { listed, author }, onStep) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.id) throw new Error("公開するにはログインしてください");
  if (!s.title.trim()) throw new Error("シナリオ名を入れてください");
  const prev = await getMine(s.id);
  const c = strip(s);
  const ups = await uploadAll(c, user.id, onStep);
  const row = {
    owner_id: user.id, local_id: s.id, title: s.title.trim().slice(0, 120), author: (author || "").trim().slice(0, 40) || null,
    summary: (s.trailer || "").replace(/\s+/g, " ").trim().slice(0, 400) || null,
    thumb_url: c.thumb?.src === "url" && /^https:\/\/fxqowrieftxkxluybjwg\.supabase\.co\/storage\/v1\/object\/public\/avatars\//.test(c.thumb.url) ? c.thumb.url : null,
    listed: !!listed, data: c, images: ups,
  };
  const { data, error } = await supabase.from(TABLE).upsert(row, { onConflict: "owner_id,local_id" }).select(LIST_COLS).single();
  if (error) { await removeImages(ups).catch(() => {}); throw new Error(/2000000|octet/.test(error.message) ? "シナリオが大きすぎて公開できません" : "公開できませんでした"); }
  if (prev?.images?.length) await removeImages(prev.images.filter((u) => !ups.includes(u))).catch(() => {}); // 前の版の画像を片付ける
  return data;
}

export async function setListed(id, listed) {
  const { error } = await supabase.from(TABLE).update({ listed }).eq("id", id);
  if (error) throw error;
}

export async function unpublish(localId) {
  const prev = await getMine(localId);
  if (!prev) return;
  const { error } = await supabase.from(TABLE).delete().eq("id", prev.id);
  if (error) throw error;
  await removeImages(prev.images || []).catch(() => {});
}

export async function listPublic() {
  const { data, error } = await supabase.from(TABLE).select(LIST_COLS).eq("listed", true).order("updated_at", { ascending: false }).limit(200);
  if (error) throw error;
  return data || [];
}

export async function getPublic(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || "")) return null;
  const { data, error } = await supabase.rpc("get_public_scenario", { sid: id });
  if (error) throw error;
  const r = Array.isArray(data) ? data[0] : data;
  if (!r) return null;
  return { ...r, s: normalize({ ...r.data, title: r.title }) };
}

export const publicPath = (id) => `/scenarios?id=${id}`;
