// 公開範囲：公開／鍵付き／非公開。シート全体（is_public）とは別に、欄・項目・名前や説明ごとに付ける
// 隠すのは画面の上だけで、データとしては公開シートと一緒に配られる（厳密な秘密の受け渡しには使わない前提）
//   r.vis = { profile: "locked", "profile.age": "private", spec: ..., "spec.body": ..., skills: ..., log: ... }
//   項目：item.vis = { self, name, description }
//   背景の欄：{ content, is_public, locked }（非公開は今まで通り private_notes に分けて保存）
//   鍵付きのパスワード：r.lock（シートのidと合わせたSHA-256）。何度でも試せる
export const LEVELS = [
  { key: "public", label: "公開" },
  { key: "locked", label: "鍵付き" },
  { key: "private", label: "非公開" },
];
const RANK = { public: 0, locked: 1, private: 2 };
export const MSG = { private: "機密情報:閲覧権限が不足しています", locked: "機密情報:パスワードを入力してください" };

// いくつかの公開範囲のうち、いちばん狭いもの
export const lv = (...xs) => xs.reduce((a, x) => (RANK[x] > RANK[a] ? x : a), "public");
export const secLv = (r, key) => r?.vis?.[key] || "public";
export const fieldLv = (r, sec, key) => lv(secLv(r, sec), r?.vis?.[`${sec}.${key}`]);
export const itemLv = (r, sec, it, part) => lv(secLv(r, sec), it?.vis?.self, part ? it?.vis?.[part] : "public");
export const bgLv = (s) => (s?.is_public === false ? "private" : s?.locked ? "locked" : "public");

// 見る人の立場：持ち主なら全部、鍵を開けていれば鍵付きまで
export const canSee = (level, ctx) => level === "public" || !!ctx?.owner || (level === "locked" && !!ctx?.open);

export async function hashPw(id, pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${id}:${pw}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 隠しているところがあるか（鍵付きがあるのにパスワードがない、の確認に使う）
export function usesLevel(r, level, secs) {
  if (Object.values(r?.vis || {}).includes(level)) return true;
  const lists = ["supply_equipment", "offensive_implements", "defensive_implements", "exorcism", "skills", "secret_techniques", "ritual_seal", "attack_abilities", "special_abilities"];
  if (lists.some((k) => (r?.[k] || []).some((it) => Object.values(it?.vis || {}).includes(level)))) return true;
  return (secs || r?.background_sections || []).some((s) => bgLv(s) === level);
}

// 見られない部分を取り除いたコピー（コマ出力・JSON・台帳の検索と表示に使う）
const PROFILE = ["player_name", "catchphrase", "age", "gender", "build_method", "classification", "classification_custom", "affiliation", "affiliation_custom", "rank", "alternate_form_url"];
const SPEC = ["body", "spirit", "dexterity", "magic", "hp", "spiritual_power", "mobility", "evasion_dice", "armor", "fortitude", "defilement"];
const LISTS = ["supply_equipment", "offensive_implements", "defensive_implements", "exorcism", "skills", "secret_techniques", "ritual_seal", "attack_abilities", "special_abilities"];
const specKeys = (k) => (k === "armor" ? ["armor_modifier"] : [k, `${k}_modifier`]);
export function redact(r, ctx) {
  if (!r || ctx?.owner) return r;
  const see = (l) => canSee(l, ctx);
  const o = { ...r, _hid: {} };
  for (const k of PROFILE) {
    const base = k.replace(/_custom$/, "");
    if (!see(fieldLv(r, "profile", base))) { delete o[k]; o._hid[base] = true; }
  }
  for (const k of SPEC) if (!see(fieldLv(r, "spec", k))) { specKeys(k).forEach((x) => delete o[x]); o._hid[k] = true; }
  for (const k of LISTS) {
    if (!Array.isArray(r[k])) continue;
    o[k] = r[k].filter((it) => see(itemLv(r, k, it))).map((it) => {
      const c = { ...it };
      if (!see(itemLv(r, k, it, "name"))) c.name = "";
      if (!see(itemLv(r, k, it, "description"))) c.description = "";
      return c;
    });
  }
  if (!see(secLv(r, "log"))) { o.played_scenarios = []; o._hid.log = true; }
  // 予算・余暇の欄：使用記録と、各項目に書いた予算をまとめて隠す
  if (!see(secLv(r, "budget"))) {
    delete o.spent_total;
    o._hid.budget = true;
    for (const k of ["supply_equipment", "offensive_implements", "defensive_implements", "skills"]) {
      if (Array.isArray(o[k])) o[k] = o[k].map((it) => { if (it?.budget === undefined) return it; const c = { ...it }; delete c.budget; return c; });
    }
  }
  o.background_sections = (r.background_sections || []).filter((s) => see(bgLv(s)));
  return o;
}
