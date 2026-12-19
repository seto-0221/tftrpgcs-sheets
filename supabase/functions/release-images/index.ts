// シートの削除や立ち絵の差し替えで使われなくなった、旧サイトから移した立ち絵を片付ける。
// 利用者は旧サイト分の画像を自分では消せないので、ここで代わりに消す。
// 消せるのは、元のシートが本人のもの（または、もう消えている）で、どのシートも使っていない画像だけ
import { createClient } from "jsr:@supabase/supabase-js@2";
import { legacyIdOf, legacyPathOf, removeUnusedLegacy } from "../_shared/legacy-images.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return res(405, { error: "method" });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who, error: e1 } = await admin.auth.getUser(token);
  if (e1 || !who?.user) return res(401, { error: "login required" });
  const body = await req.json().catch(() => ({}));
  const urls: unknown[] = Array.isArray(body?.urls) ? body.urls.slice(0, 50) : [];
  const paths = [...new Set(urls.map(legacyPathOf).filter((p): p is string => !!p))];
  if (!paths.length) return res(200, { removed: 0 });

  // 元のシートの持ち主を確かめる。まだ誰も引き継いでいないシートや、他人のシートの画像は消さない
  const ids = [...new Set(paths.map(legacyIdOf))];
  const { data: rows, error: e2 } = await admin.from("sheets").select("legacy_id, owner_id").in("legacy_id", ids);
  if (e2) return res(500, { error: "sheets" });
  const owner = new Map(rows.map((r) => [r.legacy_id, r.owner_id]));
  const allowed = paths.filter((p) => !owner.has(legacyIdOf(p)) || owner.get(legacyIdOf(p)) === who.user.id);
  try {
    return res(200, { removed: await removeUnusedLegacy(admin, allowed) });
  } catch (e) {
    console.error("legacy images", e);
    return res(500, { error: "storage" });
  }
});
