// 予算・余暇の記録（人物だけ）。自動で見つけることはせず、PLが書いた数字を足し引きするだけ
//   獲得：任務歴（played_scenarios）の獲得予算・獲得余暇の合計
//   使用：装備・特技の各項目に書いた「予算」の合計 ＋ 使用記録（spending）に書いた予算・余暇
//   spending：[{ date, memo, budget, leisure }]。得た分は負の数で書ける（任務以外で増えたときの調整用）
import { totals } from "./scenarios";

// 項目に予算を書ける一覧（狩衣＝防性祭具）
export const BUDGET_LISTS = [["支給装備", "supply_equipment"], ["攻性祭具", "offensive_implements"], ["防性祭具", "defensive_implements"], ["特技", "skills"]];
export const BUDGET_KEYS = BUDGET_LISTS.map(([, k]) => k);
export const blankSpend = () => ({ date: "", memo: "", budget: 0, leisure: 0 });

const n = (v) => (v === undefined || v === null || v === "" ? 0 : Number(v) || 0);
// 全角の数字・マイナスも受け付ける。途中の「-」だけは入力中として残す
export const numIn = (v, neg = false) => {
  const s = String(v).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[ー－−]/g, "-").replace(neg ? /[^0-9-]/g : /[^0-9]/g, "");
  if (neg && s === "-") return "-";
  return s === "" ? "" : Number(s.replace(/(?!^)-/g, ""));
};
export const hasBudget = (it) => it?.budget !== undefined && it?.budget !== null && it?.budget !== "";

// 項目ごとの予算の合計（一覧ごとの内訳つき）
export function itemBudget(r) {
  const by = BUDGET_LISTS.map(([label, k]) => {
    const xs = (r?.[k] || []).filter(hasBudget);
    return { k, label, n: xs.length, sum: xs.reduce((a, it) => a + n(it.budget), 0) };
  });
  return { by, sum: by.reduce((a, b) => a + b.sum, 0) };
}

// 集計。見られない部分があるときは、その値を null にする（台帳の検索で「わからない」を外すため）
//   r._hid.log：任務歴が見られない → 獲得が不明。r._hid.budget：予算・余暇の欄が見られない → 使用が不明
export function budgetOf(r) {
  const hid = r?._hid || {};
  const got = hid.log ? null : totals(r?.played_scenarios);
  const items = hid.budget ? null : itemBudget(r);
  const log = hid.budget ? null : (Array.isArray(r?.spending) ? r.spending : []).reduce((a, s) => ({ budget: a.budget + n(s.budget), leisure: a.leisure + n(s.leisure) }), { budget: 0, leisure: 0 });
  const usedB = items && log ? items.sum + log.budget : null;
  const usedL = log ? log.leisure : null;
  return {
    got, items, log,
    budget: { got: got?.budget ?? null, used: usedB, left: got && usedB != null ? got.budget - usedB : null },
    leisure: { got: got?.leisure ?? null, used: usedL, left: got && usedL != null ? got.leisure - usedL : null },
  };
}
