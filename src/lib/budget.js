// 予算・余暇（人物だけ）。自動で見つけることはせず、PLが書いた数字を足し引きするだけ
//   獲得：任務歴（played_scenarios）の獲得予算・獲得余暇の合計。任務依頼票で承認されると、GMが決めた報酬がここに入る
//   消費：成長の履歴の各記録に書いた「消費した予算・余暇」の合計。データベースが数え直して data.spent_total に入れる
//   残り：獲得 − 消費
//   各項目の「予算」は、その項目に使った予算の控え。合計には足さず、成長の履歴で消費を書くときの目安に出す
import { totals } from "./scenarios";

// 項目に予算を書ける一覧（狩衣＝防性祭具）
export const BUDGET_LISTS = [["支給装備", "supply_equipment"], ["攻性祭具", "offensive_implements"], ["防性祭具", "defensive_implements"], ["特技", "skills"]];
export const BUDGET_KEYS = BUDGET_LISTS.map(([, k]) => k);

const n = (v) => (v === undefined || v === null || v === "" ? 0 : Number(v) || 0);
// 全角の数字・マイナスも受け付ける。途中の「-」だけは入力中として残す
export const numIn = (v, neg = false) => {
  const s = String(v).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[ー－−]/g, "-").replace(neg ? /[^0-9-]/g : /[^0-9]/g, "");
  if (neg && s === "-") return "-";
  return s === "" ? "" : Number(s.replace(/(?!^)-/g, ""));
};
export const hasBudget = (it) => it?.budget !== undefined && it?.budget !== null && it?.budget !== "";

// 成長の履歴の1件で、足した項目・予算を増やした項目の予算（消費を書くときの目安）
export function addedBudget(before, after) {
  let sum = 0; const names = [];
  for (const [label, k] of BUDGET_LISTS) {
    if (!(k in (after || {}))) continue;
    const xs = Array.isArray(before?.[k]) ? before[k] : [], ys = Array.isArray(after[k]) ? after[k] : [];
    for (const it of ys) {
      if (!hasBudget(it)) continue;
      const old = xs.find((x) => (x?.name || "") === (it.name || ""));
      const d = n(it.budget) - (old ? n(old.budget) : 0);
      if (d > 0) { sum += d; names.push(`${label}「${it.name || "名前なし"}」${d}`); }
    }
  }
  return { sum, names };
}

// 集計。見られない部分があるときは、その値を null にする（台帳の検索で「わからない」を外すため）
//   r._hid.log：任務歴が見られない → 獲得が不明。r._hid.budget：予算・余暇の欄が見られない → 消費が不明
export function budgetOf(r) {
  const hid = r?._hid || {};
  const got = hid.log ? null : totals(r?.played_scenarios);
  const sp = hid.budget ? null : { budget: n(r?.spent_total?.budget), leisure: n(r?.spent_total?.leisure) };
  return {
    got, spent: sp,
    budget: { got: got?.budget ?? null, used: sp?.budget ?? null, left: got && sp ? got.budget - sp.budget : null },
    leisure: { got: got?.leisure ?? null, used: sp?.leisure ?? null, left: got && sp ? got.leisure - sp.leisure : null },
  };
}
