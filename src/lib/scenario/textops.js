// 入力の補助・検索と置換・取り込み
import { chapterLabel, newBlock, newChapter, newNpc, newScenario, PHASES, STATS, DIFFS } from "./model";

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

// ── テキスト・Wordの取り込み ──
// 見出し（■◆◇ / # / 1-1 / 第1章）で章に分け、【描写】【解説】などの目印や「」の台詞をブロックにする。
// このツールの書き出しはそのまま戻せる。ほかの書式は、段落を描写として入れる
const LABELS = { 描写: "desc", 解説: "note", 処理: "proc", GMのメモ: "memo", GMメモ: "memo", 情報: "info", 判定: "check", 分岐: "branch", 時系列: "timeline", 資料: "doc", エンディング: "ending", 表: "table" };
const PHASE_RE = [[/ブリーフィング/, "briefing"], [/ミッション/, "mission"], [/査定|アセスメント|エンディング/, "assess"]];
export function parseText(raw, title = "") {
  const text = String(raw || "").replace(/\r\n?/g, "\n").replace(/\u3000+$/gm, "");
  const s = newScenario(title || "取り込んだシナリオ");
  s.chapters = [];
  let phase = "briefing", sec = null, ch = null, blk = null;
  const npcByName = new Map();
  const npc = (name) => {
    if (!npcByName.has(name)) { const n = { ...newNpc(), name }; s.npcs.push(n); npcByName.set(name, n); }
    return npcByName.get(name).id;
  };
  const endBlk = () => { if (blk) blk.text = blk.text.replace(/\n+$/, ""); blk = null; };
  const startCh = (t) => { endBlk(); ch = { ...newChapter(phase, t), blocks: [] }; s.chapters.push(ch); sec = null; };
  const add = (t, extra = {}) => { endBlk(); if (!ch) startCh(""); blk = newBlock(t, extra); ch.blocks.push(blk); return blk; };
  const append = (line) => { if (!blk) add("desc"); blk.text += (blk.text ? "\n" : "") + line; };
  const heading = (l) => {
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.+)$/))) return { lv: m[1].length, t: m[2] };
    if ((m = l.match(/^\[chapter:(.+)\]$/))) return { lv: 2, t: m[1] };
    if ((m = l.match(/^([■◆◇])\s*(.+)$/))) return { lv: { "■": 2, "◆": 2, "◇": 3 }[m[1]], t: m[2] };
    if ((m = l.match(/^(第[0-9０-９一二三四五六七八九十]+章|[0-9０-９]+[-－‐][0-9０-９]+)[\s　:：]*(.*)$/))) return { lv: 3, t: `${m[1]} ${m[2]}`.trim() };
    return null;
  };
  const lines = text.split("\n");
  let pendingWho = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trimEnd(), t = l.trim();
    if (t === "[newpage]") continue;
    if (!t) { if (blk && blk.t !== "check") endBlk(); pendingWho = null; continue; }
    if (i === 0 && /^『.+』$/.test(t) && !title) { s.title = t.slice(1, -1); continue; }
    const h = heading(t);
    if (h) {
      const name = h.t.replace(/^[0-9０-９]+\.\s*/, "");
      const ph = PHASE_RE.find(([re]) => re.test(name) && /フェイズ|フェーズ|^[0-9]\./.test(h.t + name));
      if (ph && h.lv <= 2) { phase = ph[1]; endBlk(); ch = null; sec = null; continue; }
      if (h.lv <= 2) {
        endBlk(); ch = null;
        sec = /あらすじ|トレーラー/.test(name) ? "trailer" : /レギュレーション/.test(name) ? "regulation" : /背景|真相/.test(name) ? "background" : /登場人物/.test(name) ? "npcs" : /概要|エネミー|プランニング|報酬/.test(name) ? "skip" : null;
        if (!sec) startCh(name.replace(/^(第[0-9０-９一二三四五六七八九十]+章|[0-9０-９]+[-－‐][0-9０-９]+)\s*/, ""));
        continue;
      }
      if (phase === "assess" && /^(報酬|評価)/.test(name)) { endBlk(); ch = null; sec = "rewards"; continue; }
      // 「2-1　廊下」のような章番号は付け直されるので外す
      startCh(name.replace(/^(第[0-9０-９一二三四五六七八九十]+章|[0-9０-９]+[-－‐][0-9０-９]+)\s*/, ""));
      continue;
    }
    if (sec === "npcs") {
      const m = t.match(/^[・\-*]\s*([^（(：:]+)(?:[（(]([^）)]*)[）)])?(?:[：:](.*))?$/);
      if (m) { const id = npc(m[1].trim()), n = s.npcs.find((x) => x.id === id); n.ruby = m[2] || n.ruby; n.role = (m[3] || n.role || "").trim(); }
      continue;
    }
    if (sec === "rewards") { s.rewards.text += (s.rewards.text ? "\n" : "") + t; continue; }
    if (sec) { if (sec !== "skip") s[sec] += (s[sec] ? "\n" : "") + t; continue; }
    // 目印：【描写】【判定】【体】 難易度：… 【作戦目標】…
    let m;
    if ((m = t.match(/^(?:\*\*)?【作戦目標】(?:\*\*)?(.*)$/))) { add("goal", { text: m[1].trim() }); endBlk(); continue; }
    if ((m = t.match(/^(?:\*\*)?【(描写|解説|処理|GMのメモ|GMメモ|情報|判定|分岐|時系列|資料|エンディング|表)(?:：([^】]*))?】(?:\*\*)?(.*)$/))) {
      const type = LABELS[m[1]], rest = m[3].trim();
      const b = add(type);
      if (type === "info") { const c = rest.match(/^（(.*)）$/); if (c) b.cond = c[1]; }
      if (type === "doc" || type === "ending") { b.title = m[2] || ""; const c = rest.match(/^（(.*)）$/); if (c && type === "ending") b.cond = c[1]; }
      if (type === "table") { b.text = m[2] || ""; b.cols = []; b.rows = []; }
      if (type === "timeline") b.rows = [];
      if (type === "branch") b.opts = [];
      if (type === "check") {
        const st = rest.match(/【([^】]+)】/), df = rest.match(/難易度：\s*([A-Z-]+)/);
        if (st && [...STATS, "体/霊/巧", "任意"].includes(st[1])) b.stat = st[1];
        if (df && DIFFS.includes(df[1])) b.diff = df[1];
      }
      continue;
    }
    if (blk?.t === "check") {
      if ((m = t.match(/^成功：(.*)$/))) { blk.text = m[1]; continue; }
      if ((m = t.match(/^失敗：(.*)$/))) { blk.fail = m[1]; continue; }
    }
    if (blk?.t === "table") { const cells = t.replace(/^\||\|$/g, "").split(/[｜|]/).map((x) => x.trim()); if (/^-+$/.test(cells[0])) continue; if (!blk.cols.length) blk.cols = cells; else blk.rows.push(cells); continue; }
    if (blk?.t === "timeline") { const [w, ...r] = t.split(/　|\t/); blk.rows.push({ id: crypto.randomUUID?.() || String(Math.random()), when: w, what: r.join("　") }); continue; }
    if (blk?.t === "branch" && (m = t.match(/^・(.*?)\s*→\s*(.*)$/))) { blk.opts.push({ id: String(Math.random()).slice(2, 14), label: m[1], to: "", _to: m[2] }); continue; }
    if ((m = t.match(/^※(.+)$/)) && !blk) { add("trigger", { when: m[1].trim() }); continue; }
    if ((m = t.match(/^※(.+)$/)) && blk?.t !== "trigger") { add("trigger", { when: m[1].trim() }); continue; }
    if ((m = t.match(/^［画像(?:：(.*))?］$/))) { add("image", { text: m[1] || "" }); endBlk(); continue; }
    // 台詞：「名前「…」」「名前：「…」」、または 名前 の次の行が「…」
    if ((m = t.match(/^([^「」\s：:]{1,16})[\s：:]*(「[\s\S]*」)$/))) { add("line", { speaker: npc(m[1].replace(/\*\*/g, "")), text: m[2] }); continue; }
    if (/^「/.test(t)) {
      if (pendingWho) { add("line", { speaker: npc(pendingWho), text: t }); pendingWho = null; continue; }
      if (blk?.t === "line") { append(t); continue; }
      add("line", { speaker: "", text: t }); continue;
    }
    const next = lines[i + 1]?.trim() || "";
    if (/^[^「」\s]{1,16}$/.test(t.replace(/\*\*/g, "")) && next.startsWith("「")) { endBlk(); pendingWho = t.replace(/\*\*/g, ""); continue; }
    if (blk?.t === "desc" && /^>\s?/.test(t)) { append(t.replace(/^>\s?/, "")); continue; }
    if (!blk && /^>\s?/.test(t)) { add("desc"); append(t.replace(/^>\s?/, "")); continue; }
    if (!blk) add("desc");
    append(t);
  }
  endBlk();
  // 分岐の行き先を、章の名前で結び直す
  for (const c of s.chapters) for (const b of c.blocks) if (b.t === "branch") for (const o of b.opts) {
    const want = (o._to || "").replace(/^(第[0-9０-９一二三四五六七八九十]+章|[0-9０-９]+[-－‐][0-9０-９]+)\s*/, "").trim();
    o.to = s.chapters.find((x) => x.title && want && (x.title === want || want.endsWith(x.title)))?.id || "";
    delete o._to;
  }
  for (const c of s.chapters) if (!c.blocks.length) c.blocks.push(newBlock("note"));
  if (!s.chapters.length) s.chapters.push(newChapter("briefing", "取り込んだ本文"));
  return s;
}

export async function readImportFile(f) {
  if (/\.docx$/i.test(f.name)) {
    // Wordの見出しスタイルを # に、表を【表】に置き換えてから読む
    const mm = await import("mammoth/mammoth.browser.js"), mammoth = mm.default || mm;
    const { value } = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
    const doc = new DOMParser().parseFromString(value, "text/html");
    const out = [];
    for (const el of doc.body.children) {
      const tag = el.tagName.toLowerCase(), t = el.textContent.trim();
      if (/^h[1-6]$/.test(tag)) out.push("", `${"#".repeat(Math.min(4, Number(tag[1]) + 1))} ${t}`, "");
      else if (tag === "table") out.push("", "【表】", ...[...el.querySelectorAll("tr")].map((r) => [...r.children].map((c) => c.textContent.trim()).join("｜")), "");
      else if (tag === "ul" || tag === "ol") out.push(...[...el.children].map((li) => `・${li.textContent.trim()}`), "");
      else out.push(t, "");
    }
    return out.join("\n");
  }
  return f.text();
}
export { PHASES };
