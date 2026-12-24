// 特技のカテゴリと、祓魔術の拡張スキル
// 用語はルールブック（1-7：特技スキル、Ex-7 などの専用特技、Ex-5-4／Ex-10-4 の拡張スキル）に合わせる
// 特技の項目に { category: "auto" | "auto_pick" | "select", extends: 祓魔術のid } として持つ
export const SKILL_CATS = [
  { key: "auto", label: "自動修得", hint: "所属先に関係なく、または所属先によって必ず修得する" },
  { key: "auto_pick", label: "自動修得（いずれか一つ）", hint: "所属先によって、作成時に選んで修得する" },
  { key: "select", label: "選択修得", hint: "所属先の特技や、所属先に関係なく選べる特技から選んで修得する" },
];
export const catLabel = (k) => SKILL_CATS.find((c) => c.key === k)?.label || "";

// カテゴリの順にまとめる。カテゴリ未設定のものは最後に。中の順番は書いた順のまま
export function groupSkills(items) {
  const keys = [...SKILL_CATS.map((c) => c.key), ""];
  return keys
    .map((k) => ({ key: k, label: catLabel(k), idx: items.flatMap((it, i) => ((SKILL_CATS.some((c) => c.key === it?.category) ? it.category : "") === k ? [i] : [])) }))
    .filter((g) => g.idx.length);
}

// 拡張スキルは選択修得の特技だけ。どの祓魔術の拡張かを、祓魔術の id で持つ
export const isExtension = (s) => s?.category === "select" && !!s?.extends;
export const extensionsOf = (skills, ex) => (ex?.id ? (skills || []).filter((s) => isExtension(s) && s.extends === ex.id) : []);

// 祓魔術に、拡張スキルから指すための id を付ける（付いていないものだけ）
const newId = () => Math.random().toString(36).slice(2, 10);
export const withIds = (list) => (Array.isArray(list) ? list.map((x) => (x && !x.id ? { ...x, id: newId() } : x)) : list);
export { newId };

// 特技を名前で探す。【】や空白、全角・半角の違い、読み（カタカナ）を付けた書き方でも見つかるように、ゆるくそろえて比べる
const norm = (s) => String(s || "").normalize("NFKC").replace(/[【】\[\]「」『』（）()\s・:：]/g, "");
export const hasSkill = (d, names) => (d?.skills || []).some((x) => { const n = norm(x?.name); return names.some((k) => n.includes(norm(k))); });
