// 祓魔術1つごとに付く項目と、奥義・式法絶印・極式・制約・強化を持てる条件
// 祓魔術の項目の中に { kyokushiki: { name, description }, constraints: [{ name, description }], enhancements: [同じ] } として持つ
export const EXORCISM_ATTACH = [
  { key: "kyokushiki", label: "極式", named: true, need: "kyokushiki", num: { key: "repair", label: "修復補正" } }, // 1つの祓魔術に1つまで。修復補正（Ex-15-4-1）は ±の整数
  { key: "constraints", label: "制約", multi: true, need: "advanced" },   // いくつでも
  { key: "enhancements", label: "強化", multi: true, need: "advanced" },
];

// 祭具開発課の試作型祭具（Ex-7-5-1）。攻性・防性祭具に prototype: true を付け、改造を mods に持つ
// when：その項目で付けられるときだけ出す
export const PROTO_ATTACH = [{ key: "mods", label: "改造", multi: true, slots: true, when: (it) => !!it?.prototype }];
export const PROTO_MARK = { key: "prototype", label: "試作型" };

// 制約・強化は { name, description } の配列。少しのあいだ文字列で保存できたので、それは説明として読む
const asItem = (x) => (typeof x === "string" ? { name: "", description: x } : x && typeof x === "object" ? x : { name: "", description: "" });
export const valuesOf = (it, a) => (a.multi ? (Array.isArray(it?.[a.key]) ? it[a.key].map(asItem) : []) : it?.[a.key]);
const filled = (v) => !!((v?.name || "").trim() || (v?.description || "").trim());
export const signed = (n) => (Number(n) > 0 ? `+${Number(n)}` : String(Number(n)));

// 札に出す1つずつ：[定義, 値]。制約・強化は1つずつ別の札にする
export const badgesOf = (it, defs = EXORCISM_ATTACH) =>
  defs.flatMap((a) => (a.multi ? valuesOf(it, a).filter(filled).map((v) => [a, v]) : filled(valuesOf(it, a)) ? [[a, valuesOf(it, a)]] : []));

// 付いているもの（中身が空のものは除く）を [定義, 値] の組で返す。制約・強化の値は配列
export const attachedOf = (it, defs = EXORCISM_ATTACH) =>
  defs.flatMap((a) => {
    const v = valuesOf(it, a);
    if (a.multi) { const xs = v.filter(filled); return xs.length ? [[a, xs]] : []; }
    return filled(v) ? [[a, v]] : [];
  });

// 能力値（体・霊・巧・術）は、基本値に個別の補正を足した値で見る
const AB = ["body", "spirit", "dexterity", "magic"];
const abOf = (d, k) => (Number(d?.[k]) || 0) + (Number(d?.[`${k}_modifier`]) || 0);

// advanced：奥義・式法絶印・制約・強化は、能力値のどれかが7以上
// kyokushiki：極式は、それに加えて術が3以上
export function eligibility(d) {
  const advanced = AB.some((k) => abOf(d, k) >= 7);
  return { advanced, kyokushiki: advanced && abOf(d, "magic") >= 3 };
}
export const NEED_TEXT = {
  advanced: "能力値（体・霊・巧・術）のどれかが7以上で付けられます",
  kyokushiki: "能力値のどれかが7以上、かつ術が3以上で付けられます",
};
