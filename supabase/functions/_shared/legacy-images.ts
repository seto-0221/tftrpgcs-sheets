// 旧サイトから移した立ち絵（avatars/legacy/<旧シートID>/<名前>.m.webp と一覧用の .t.webp）の片付け。
// 利用者は自分のフォルダの画像しか消せないので、旧サイト分はここ（サーバー側）で消す。
// どのシートからも使われていない画像だけを消す（複製したシートが同じ画像を使っていることがあるため）
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";

const PREFIX = "/storage/v1/object/public/avatars/";
const LEGACY = /^legacy\/([A-Za-z0-9_-]+)\/[A-Za-z0-9_-]+\.m\.webp$/;
const host = new URL(Deno.env.get("SUPABASE_URL")!).host;

// このプロジェクトの置き場にある旧サイト分の本体画像なら、置き場の中の場所を返す
export function legacyPathOf(url: unknown): string | null {
  if (typeof url !== "string") return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.host !== host || !u.pathname.startsWith(PREFIX)) return null;
  const p = decodeURIComponent(u.pathname.slice(PREFIX.length));
  return LEGACY.test(p) ? p : null;
}

// 画像を取り出したときの旧シートID（legacy_id）
export const legacyIdOf = (path: string) => path.match(LEGACY)![1];

// シートの立ち絵のURL一覧
export const urlsOf = (r: { u?: unknown; a?: unknown }) =>
  [...(Array.isArray(r.u) ? r.u : []), r.a].filter((x): x is string => typeof x === "string");

// いま、どれかのシートが使っている旧サイト分の画像
export async function legacyPathsInUse(admin: SupabaseClient): Promise<Set<string>> {
  const used = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("sheets").select("u:data->avatar_urls, a:data->avatar_url").order("id").range(from, from + 999);
    if (error) throw error;
    for (const r of data) for (const url of urlsOf(r)) { const p = legacyPathOf(url); if (p) used.add(p); }
    if (data.length < 1000) break;
  }
  return used;
}

// 候補のうち、どのシートも使っていないものを本体と一覧用の2枚ずつ消す。消した本体の数を返す
export async function removeUnusedLegacy(admin: SupabaseClient, candidates: Iterable<string>): Promise<number> {
  const set = new Set(candidates);
  if (!set.size) return 0;
  const used = await legacyPathsInUse(admin);
  const gone = [...set].filter((p) => !used.has(p));
  if (!gone.length) return 0;
  const { error } = await admin.storage.from("avatars").remove(gone.flatMap((p) => [p, p.replace(/\.m\.webp$/, ".t.webp")]));
  if (error) throw error;
  return gone.length;
}
