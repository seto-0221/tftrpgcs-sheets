// 入力の補助・検索と置換
import { chapterLabel, PHASES, STATS } from "./model";

// ── 記法の1ボタン入力 ──
// いま入力中の欄に、選んだ文字を包んで入れる。execCommand を使うと「元に戻す」が効く
export function wrapField(el, kind) {
  if (!el || !("selectionStart" in el)) return false;
  const a = el.selectionStart, z = el.selectionEnd, sel = el.value.slice(a, z);
  const forms = {
    ruby: [`｜${sel || "漢字"}《`, "》", sel ? 0 : -1],
    bouten: ["《《", "》》"],
    kagi: ["「", "」"],
    sumi: ["【", "】"],
  };
  let ins, caret;
  if (forms[kind]) {
    const [l, r] = forms[kind];
    ins = l + (kind === "ruby" ? "" : sel) + r;
    // ルビは《》の中、ほかは包んだ文字のあと（何も選んでいなければ括弧の中）
    caret = kind === "ruby" ? a + l.length : sel ? a + ins.length : a + l.length;
  } else { ins = kind; caret = a + ins.length; } // 定型文はそのまま入れる
  el.focus();
  el.setSelectionRange(a, z);
  if (!document.execCommand("insertText", false, ins)) {
    // execCommand が使えないブラウザ向け：値を直して React に知らせる
    const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set;
    set.call(el, el.value.slice(0, a) + ins + el.value.slice(z));
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  el.setSelectionRange(caret, kind === "ruby" && !sel ? caret : caret);
  if (kind === "ruby" && !sel) el.setSelectionRange(a + 1, a + 3); // 「漢字」を選んだ状態にして、すぐ打ち替えられるように
  return true;
}
export const PHRASES = [
  ...STATS.map((x) => `【${x}】`),
  "【体/霊/巧】", "難易度：NORMAL", "難易度：HARD", "【強度】", "【穢装】", "【体力】", "【霊力】", "【装甲】", "※", "→",
];

// ── 検索と置換 ──
// 書いた文章だけを対象にする。id や種類、画像の参照などは触らない
const SKIP = new Set(["id", "t", "src", "img", "url", "map", "floor", "to", "phase", "speaker", "from", "form", "stat", "diff", "evade", "created", "updated", "a", "b"]);
function walk(o, path, fn) {
  if (Array.isArray(o)) return o.map((x, i) => walk(x, [...path, i], fn));
  if (o && typeof o === "object") {
    const n = {};
    for (const [k, v] of Object.entries(o)) n[k] = SKIP.has(k) ? v : typeof v === "string" ? fn(v, [...path, k]) : walk(v, [...path, k], fn);
    return n;
  }
  return o;
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const makeRe = (q, { regex = false, caseOn = false } = {}) => {
  if (!q) return null;
  try { return new RegExp(regex ? q : esc(q), caseOn ? "g" : "gi"); } catch { return null; }
};
// どこにあるか（章・見出し）を人が読める名前にする
function where(s, path) {
  const [top, i] = path;
  const names = { meta: "概要", trailer: "あらすじ", regulation: "レギュレーション", background: "シナリオ背景", thumb: "サムネイル", planning: "プランニング", rewards: "報酬・評価", plot: "テーマ・プロット", npcs: "登場人物", enemies: "エネミー", title: "シナリオ名" };
  if (top === "chapters") { const c = s.chapters[i]; return { label: chapterLabel(s, c), view: c.id }; }
  const view = { meta: "meta", trailer: "meta", regulation: "meta", title: "meta", thumb: "meta", background: "background", npcs: "npcs", enemies: "enemies", planning: "planning", rewards: "rewards", plot: "plot" }[top] || "meta";
  return { label: names[top] || top, view };
}
export function findAll(s, re) {
  const hits = [];
  if (!re) return hits;
  walk(s, [], (v, path) => {
    for (const m of v.matchAll(re)) {
      if (!m[0]) break;
      const at = m.index, w = where(s, path);
      hits.push({ ...w, key: path.join("."), before: v.slice(Math.max(0, at - 18), at), hit: m[0], after: v.slice(at + m[0].length, at + m[0].length + 18) });
      if (hits.length >= 500) break;
    }
    return v;
  });
  return hits;
}
export const replaceAll = (s, re, to) => walk(s, [], (v) => v.replace(re, to));

export { PHASES };
