// アカウントの削除：本人のシート（非公開メモも）、本人が上げた立ち絵、旧サイトから移した立ち絵、ログイン情報を消す。
// ログイン中の本人の鍵で呼ばれたときだけ動く
import { createClient } from "jsr:@supabase/supabase-js@2";
import { legacyPathOf, removeUnusedLegacy, urlsOf } from "../_shared/legacy-images.ts";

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
  if (body?.confirm !== "削除") return res(400, { error: "confirm" });
  const uid = who.user.id;

  // 消す前に、本人のシートが使っている旧サイト分の立ち絵を控えておく
  const { data: mine, error: e0 } = await admin.from("sheets").select("u:data->avatar_urls, a:data->avatar_url").eq("owner_id", uid);
  if (e0) return res(500, { error: "sheets" });
  const legacy = mine.flatMap(urlsOf).map(legacyPathOf).filter((p): p is string => !!p);

  // 立ち絵（本人のフォルダ）を消す
  const bucket = admin.storage.from("avatars");
  for (;;) {
    const { data: files, error } = await bucket.list(uid, { limit: 1000 });
    if (error || !files?.length) break;
    const { error: e2 } = await bucket.remove(files.map((f) => `${uid}/${f.name}`));
    if (e2) return res(500, { error: "storage" });
    if (files.length < 1000) break;
  }
  // シート（非公開メモと旧サイトの対応表は連動して消える）
  const { error: e3 } = await admin.from("sheets").delete().eq("owner_id", uid);
  if (e3) return res(500, { error: "sheets" });
  // 旧サイト分の立ち絵は、ほかのシート（複製など）が使っていなければ消す。
  // 失敗しても画像が残るだけなので、記録してアカウントの削除は続ける
  await removeUnusedLegacy(admin, legacy).catch((e) => console.error("legacy images", e));
  const { error: e4 } = await admin.auth.admin.deleteUser(uid);
  if (e4) return res(500, { error: "user" });
  return res(200, { ok: true });
});
