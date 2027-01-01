// 台帳の条件検索：能力値の下限と、持っている要素で絞る（人物だけ。界異は条件をかけると外れる）
// URL：ab=body:5,magic:3 ／ f=kyoku,proto ／ bd=bg:20-80,ll:1-（予算・余暇の範囲。片側だけでもよい）
import { budgetOf } from "./budget";
export const AB_KEYS = [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]];
export const FLAGS = [
  ["exo", "祓魔術あり", (r) => (r.exorcism || []).some((x) => x?.name)],
  ["kyoku", "極式持ち", (r) => (r.exorcism || []).some((x) => x?.kyokushiki)],
  ["arcana", "奥義あり", (r) => (r.secret_techniques || []).some((x) => x?.name)],
  ["seal", "式法絶印あり", (r) => (r.ritual_seal || []).some((x) => x?.name)],
  ["reiken", "霊剣あり", (r) => !!r.reiken_id],
  ["proto", "試作型祭具あり", (r) => [...(r.offensive_implements || []), ...(r.defensive_implements || [])].some((x) => x?.prototype)],
  ["implant", "異植あり", (r) => [...(r.offensive_implements || []), ...(r.defensive_implements || []), ...(r.skills || [])].some((x) => x?.implant)],
];
export const parseAb = (s) => Object.fromEntries((s || "").split(",").map((p) => p.split(":")).filter(([k, v]) => AB_KEYS.some(([, x]) => x === k) && Number(v) > 0).map(([k, v]) => [k, Number(v)]));
export const writeAb = (o) => Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => `${k}:${v}`).join(",");
export const parseFlags = (s) => (s || "").split(",").filter((k) => FLAGS.some(([x]) => x === k));
const total = (r, k) => (r[k] === undefined || r[k] === null || r[k] === "" ? NaN : Number(r[k]) + (Number(r[`${k}_modifier`]) || 0));
// 予算・余暇の範囲（残り＝任務歴の獲得 − 成長の履歴の消費）。見られない（任務歴や予算・余暇の欄が非公開・鍵付き）シートは、範囲を指定すると外れる
export const BUDGET_KEYS = [["bg", "獲得予算", (b) => b.budget.got], ["bl", "残り予算", (b) => b.budget.left], ["lg", "獲得余暇", (b) => b.leisure.got], ["ll", "残り余暇", (b) => b.leisure.left]];
const int = (v) => (v === "" || v === undefined || !/^-?\d{1,5}$/.test(v) ? null : Number(v));
export const parseBd = (s) => Object.fromEntries((s || "").split(",").map((p) => p.split(":")).filter(([k]) => BUDGET_KEYS.some(([x]) => x === k))
  .map(([k, v = ""]) => { const [lo, hi] = v.split("~"); return [k, { lo: int(lo), hi: int(hi) }]; }).filter(([, r]) => r.lo != null || r.hi != null));
export const writeBd = (o) => Object.entries(o).filter(([, r]) => r && (r.lo != null || r.hi != null)).map(([k, r]) => `${k}:${r.lo ?? ""}~${r.hi ?? ""}`).join(",");
export function specMatch(x, ab, flags, bd = {}) {
  if (!Object.keys(ab).length && !flags.length && !Object.keys(bd).length) return true;
  if (x.t !== "human") return false;
  const b = Object.keys(bd).length ? budgetOf(x.r) : null;
  return Object.entries(ab).every(([k, v]) => total(x.r, k) >= v) && flags.every((f) => FLAGS.find(([k]) => k === f)[2](x.r))
    && Object.entries(bd).every(([k, { lo, hi }]) => { const v = BUDGET_KEYS.find(([y]) => y === k)[2](b); return v != null && (lo == null || v >= lo) && (hi == null || v <= hi); });
}
