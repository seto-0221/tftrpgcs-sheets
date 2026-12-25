// 台帳の条件検索：能力値の下限と、持っている要素で絞る（人物だけ。界異は条件をかけると外れる）
// URL：ab=body:5,magic:3 ／ f=kyoku,proto
export const AB_KEYS = [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]];
export const FLAGS = [
  ["exo", "祓魔術あり", (r) => (r.exorcism || []).some((x) => x?.name)],
  ["kyoku", "極式持ち", (r) => (r.exorcism || []).some((x) => x?.kyokushiki)],
  ["arcana", "奥義あり", (r) => (r.secret_techniques || []).some((x) => x?.name)],
  ["seal", "式法絶印あり", (r) => (r.ritual_seal || []).some((x) => x?.name)],
  ["proto", "試作型祭具あり", (r) => [...(r.offensive_implements || []), ...(r.defensive_implements || [])].some((x) => x?.prototype)],
  ["implant", "異植あり", (r) => [...(r.offensive_implements || []), ...(r.defensive_implements || []), ...(r.skills || [])].some((x) => x?.implant)],
];
export const parseAb = (s) => Object.fromEntries((s || "").split(",").map((p) => p.split(":")).filter(([k, v]) => AB_KEYS.some(([, x]) => x === k) && Number(v) > 0).map(([k, v]) => [k, Number(v)]));
export const writeAb = (o) => Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => `${k}:${v}`).join(",");
export const parseFlags = (s) => (s || "").split(",").filter((k) => FLAGS.some(([x]) => x === k));
const total = (r, k) => (r[k] === undefined || r[k] === null || r[k] === "" ? NaN : Number(r[k]) + (Number(r[`${k}_modifier`]) || 0));
export function specMatch(x, ab, flags) {
  if (!Object.keys(ab).length && !flags.length) return true;
  if (x.t !== "human") return false;
  return Object.entries(ab).every(([k, v]) => total(x.r, k) >= v) && flags.every((f) => FLAGS.find(([k]) => k === f)[2](x.r));
}
