// 人物照会DB v2：ココフォリアのコマ出力と選択の保持
import { useEffect, useState } from "react";
import { toCcfoliaCharacter, getDefaultCommandSelection, buildCommands, presetCommandUnits } from "@/lib/ccfolia";
import { loadCustomCommandUnits } from "@/lib/customCommandUnits";
import { encodeTfcsMemo } from "@/lib/tfcsData";
import { sheetUrl, tagNames, keyOf } from "@/lib/sheets";
import { deriveHuman } from "@/lib/calc";
import { isSiteSheetUrl } from "./links";

// 人物の副能力値（分類の補正込み＋個別の補正）。シートの表示とコマで同じ値を使う
export function humanSecondary(r) {
  const d = deriveHuman(r);
  const v = (k) => d[k] + (r[`${k}_modifier`] || 0);
  return { hp: v("hp"), spiritual_power: v("spiritual_power"), mobility: v("mobility"), evasion_dice: v("evasion_dice"), armor: r.armor_modifier || 0 };
}

// プリセットと自作のコマンドユニット（自作はこの端末に保存されている）
export const unitsFor = (t) =>
  [...presetCommandUnits, ...loadCustomCommandUnits()].filter((u) => u.scope === "both" || u.scope === t);

// シートごとのコマ出力設定（この端末に覚えておく）
const optKey = (t, id) => `v2koma:${keyOf(t, id)}`;
export function loadKomaOpt(t, r) {
  try {
    const s = JSON.parse(localStorage.getItem(optKey(t, r.id)) || "null");
    if (s?.selected?.basic) return s;
  } catch { /* 読めなければ初期値 */ }
  return { selected: getDefaultCommandSelection(r, t), customText: "", memoText: "" };
}
export function saveKomaOpt(t, id, opt) {
  try { localStorage.setItem(optKey(t, id), JSON.stringify(opt)); } catch { /* 保存できなくても出力はできる */ }
}

/**
 * コマを1体分つくる。
 * externalUrl は元シートのURL、メモの TFCS_LINK は別形態リンク専用（空なら出さない）。
 * コマンドには自作ユニットも含める。
 */
export function buildPawn(t, r, suffix = "", opt = loadKomaOpt(t, r)) {
  const units = unitsFor(t);
  const valid = new Set(units.map((u) => u.id));
  const selected = { ...opt.selected, units: (opt.selected.units || []).filter((id) => valid.has(id)) };
  const pawn = toCcfoliaCharacter(r, t, selected, opt.customText, opt.memoText);
  pawn.data.commands = buildCommands(t, selected, opt.customText, r, units);
  pawn.data.memo = encodeTfcsMemo(opt.memoText || defaultMemo(t, r), {
    type: t === "kaii" ? "KAII" : "HUMAN",
    tags: tagNames(r.tags),
    link: isSiteSheetUrl(r.alternate_form_url) ? r.alternate_form_url.trim() : "",
  });
  if (t === "human") {
    const s = humanSecondary(r);
    const fix = { 体力: s.hp, 霊力: s.spiritual_power, 回避ダイス: s.evasion_dice };
    pawn.data.status = pawn.data.status.map((x) => (x.label in fix ? { ...x, value: fix[x.label], max: fix[x.label] } : x));
    pawn.data.params = pawn.data.params.map((x) => (x.label === "機動力" ? { ...x, value: String(s.mobility) } : x));
  }
  pawn.data.externalUrl = sheetUrl(t, r.id);
  if (suffix) pawn.data.name = `${pawn.data.name} ${suffix}`;
  return pawn;
}

// メモ欄の既定：人物は祓魔術（極式つき）・式法絶印・奥義・特技、界異は攻撃能力・特殊能力の名前を並べる
const names = (xs) => (xs || []).map((x) => (x?.name || "").trim()).filter(Boolean);
export function defaultMemo(t, r) {
  const part = (label, xs) => (xs.length ? `【${label}】\n${xs.join("\n")}` : "");
  const parts = t === "kaii"
    ? [part("攻撃能力", names(r.attack_abilities)), part("特殊能力", names(r.special_abilities))]
    : [
      part("祓魔術", (r.exorcism || []).filter((x) => (x?.name || "").trim()).map((x) => x.name.trim() + (x.kyokushiki?.name ? `（極式：${x.kyokushiki.name.trim()}）` : ""))),
      part("式法絶印", names(r.ritual_seal)),
      part("奥義", names(r.secret_techniques)),
      part("特技", names(r.skills)),
    ];
  return parts.filter(Boolean).join("\n\n");
}

export const suffixOf = (i, n) => (n > 1 ? String.fromCharCode(65 + i) : "");

export async function copyPawn(t, r, suffix, opt) {
  await navigator.clipboard.writeText(JSON.stringify(buildPawn(t, r, suffix, opt)));
}

// 選択は台帳を移動しても消えないよう sessionStorage に持つ
const KEY = "v2sel";
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || "[]"); } catch { return []; } };
const subs = new Set();
let sel = read();
const emit = () => { try { sessionStorage.setItem(KEY, JSON.stringify(sel)); } catch { /* 保存できなくても続ける */ } subs.forEach((f) => f(sel)); };

export const selection = {
  has: (k) => sel.includes(k),
  toggle: (k) => { sel = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k]; emit(); },
  addAll: (ks) => { sel = [...new Set([...sel, ...ks])]; emit(); },
  clear: () => { sel = []; emit(); },
};

export function useSelection() {
  const [s, set] = useState(sel);
  useEffect(() => { subs.add(set); return () => subs.delete(set); }, []);
  return s;
}
