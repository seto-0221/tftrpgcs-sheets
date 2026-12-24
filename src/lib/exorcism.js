// 祓魔術1つごとに付く項目。極式（拡張ルール Ex-15）は名前と説明、制約と強化は文章1つ
// 祓魔術の項目の中に { kyokushiki: { name, description }, constraint: "…", enhancement: "…" } として持つ
export const EXORCISM_ATTACH = [
  { key: "kyokushiki", label: "極式", named: true },
  { key: "constraint", label: "制約" },
  { key: "enhancement", label: "強化" },
];

// 付いているもの（中身が空のものは除く）を [定義, 値] の組で返す
export const attachedOf = (it) =>
  EXORCISM_ATTACH.flatMap((a) => {
    const v = it?.[a.key];
    if (v == null) return [];
    const filled = a.named ? (v.name || "").trim() || (v.description || "").trim() : String(v).trim();
    return filled ? [[a, v]] : [];
  });
