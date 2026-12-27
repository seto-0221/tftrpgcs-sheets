// シナリオライティング（タクティカル祓魔師TRPG）。公式サンプルシナリオの作法に合わせる
//   0.レギュレーション → 1.ブリーフィング →（プランニング）→ 2.ミッション → 3.査定
//   本文は「描写・解説・処理・台詞」を書き分け、判定・分岐・作戦目標・イベントなどを足していく
export const PHASES = [
  { key: "briefing", no: 1, n: "ブリーフィングフェイズ" },
  { key: "mission", no: 2, n: "ミッションフェイズ" },
  { key: "assess", no: 3, n: "査定フェイズ" },
];
export const DIFFS = ["KIDS", "EASY", "NORMAL", "HARD", "ULTRA-HARD"];
export const STATS = ["体", "霊", "巧", "術"];

// ブロックの種類。label は書き出しの見出し、hint は入力欄の案内
export const BLOCKS = {
  desc: { n: "描写", hint: "PLに読み上げる文", key: "1" },
  line: { n: "台詞", hint: "NPCの台詞", key: "2" },
  proc: { n: "処理", hint: "GMが行う手順・ルール上の処理", key: "3" },
  note: { n: "解説", hint: "この章で何が起きるかの概要（GM向け）", key: "4" },
  check: { n: "判定", hint: "成功したときに伝えること", key: "5" },
  info: { n: "情報", hint: "開示する情報の中身", key: "6" },
  trigger: { n: "イベント", hint: "起きること", key: "7" },
  goal: { n: "作戦目標", hint: "例：ボスの撃破、30ターン以内の脱出", key: "8" },
  branch: { n: "分岐", hint: "", key: "9" },
  memo: { n: "GMメモ", hint: "GMだけが知っておくこと", key: "0" },
};

const uid = () => (crypto.randomUUID?.() || String(Date.now() + Math.random())).replace(/-/g, "").slice(0, 12);
export const newId = uid;

export function newBlock(t, extra = {}) {
  const b = { id: uid(), t, text: "" };
  if (t === "line") b.speaker = "";
  if (t === "check") Object.assign(b, { stat: "霊", diff: "NORMAL", fail: "" });
  if (t === "info") b.cond = "";
  if (t === "trigger") b.when = "";
  if (t === "branch") b.opts = [{ id: uid(), label: "", to: "" }];
  return { ...b, ...extra };
}
export const newChapter = (phase, title = "") => ({ id: uid(), phase, title, blocks: [newBlock("note")] });
export const newEnemy = () => ({ id: uid(), name: "", ruby: "", grade: "", body: 1, spirit: 1, dex: 1, fort: 1, def: 0, mob: 3, evade: "なし", attacks: [{ id: uid(), name: "", text: "" }], specials: [], note: "", behavior: "" });
export const newNpc = () => ({ id: uid(), name: "", ruby: "", role: "" });
export const newTask = () => ({ id: uid(), name: "", diff: "NORMAL", need: 3, pre: "", reward: "" });

export function newScenario(title = "無題のシナリオ") {
  return {
    id: uid(), title, created: Date.now(), updated: Date.now(),
    meta: { pcs: "4人", build: "スクラッチビルド（初期作成）", diff: "NORMAL", lost: "あり", side: "祓魔師", time: "", spotPlanning: false },
    trailer: "", regulation: "", background: "",
    npcs: [], enemies: [],
    chapters: [newChapter("briefing", "ブリーフィング"), newChapter("mission", ""), newChapter("assess", "ミッション報酬")],
    planning: { limit: 3, tasks: [] },
    rewards: { items: [{ id: uid(), label: "依頼達成", budget: "40", text: "" }], grades: [], leisure: "3", text: "" },
  };
}

// 章番号：フェイズの番号-フェイズ内の順番（例：2-3）
export function chapterNo(s, ch) {
  const ph = PHASES.find((p) => p.key === ch.phase);
  const i = s.chapters.filter((c) => c.phase === ch.phase).findIndex((c) => c.id === ch.id);
  return `${ph?.no ?? "?"}-${i + 1}`;
}
export const chapterLabel = (s, ch) => `${chapterNo(s, ch)}${ch.title ? ` ${ch.title}` : ""}`;

// 読み込んだファイルを確かめ、足りないところを補う（他の人から受け取ったファイルも開けるように）
const str = (v, n = 20000) => String(v ?? "").slice(0, n);
export function normalize(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.chapters)) return null;
  const base = newScenario();
  const okT = (t) => Object.keys(BLOCKS).includes(t);
  return {
    ...base,
    id: uid(),
    title: str(raw.title, 80) || "読み込んだシナリオ",
    meta: { ...base.meta, ...Object.fromEntries(Object.entries(raw.meta || {}).map(([k, v]) => [k, k === "spotPlanning" ? !!v : str(v, 200)])) },
    trailer: str(raw.trailer), regulation: str(raw.regulation), background: str(raw.background),
    npcs: (raw.npcs || []).slice(0, 200).map((n) => ({ ...newNpc(), id: str(n.id, 40) || uid(), name: str(n.name, 60), ruby: str(n.ruby, 60), role: str(n.role, 200) })),
    enemies: (raw.enemies || []).slice(0, 200).map((e) => ({
      ...newEnemy(), ...Object.fromEntries(["name", "ruby", "grade", "note", "behavior", "evade"].map((k) => [k, str(e[k], k === "note" || k === "behavior" ? 4000 : 80)])),
      id: str(e.id, 40) || uid(),
      ...Object.fromEntries(["body", "spirit", "dex", "fort", "def", "mob"].map((k) => [k, Number(e[k]) || 0])),
      attacks: (e.attacks || []).slice(0, 30).map((a) => ({ id: uid(), name: str(a.name, 80), text: str(a.text, 2000) })),
      specials: (e.specials || []).slice(0, 30).map((a) => ({ id: uid(), name: str(a.name, 80), text: str(a.text, 2000) })),
    })),
    chapters: raw.chapters.slice(0, 400).filter((c) => PHASES.some((p) => p.key === c.phase)).map((c) => ({
      id: str(c.id, 40) || uid(), phase: c.phase, title: str(c.title, 80),
      blocks: (c.blocks || []).slice(0, 500).filter((b) => okT(b.t)).map((b) => ({ ...newBlock(b.t), ...Object.fromEntries(Object.entries(b).filter(([k]) => ["text", "speaker", "stat", "diff", "fail", "cond", "when"].includes(k)).map(([k, v]) => [k, str(v)])), id: uid(), ...(b.t === "branch" ? { opts: (b.opts || []).slice(0, 20).map((o) => ({ id: uid(), label: str(o.label, 200), to: str(o.to, 40) })) } : {}) })),
    })),
    planning: { limit: Number(raw.planning?.limit) || 3, tasks: (raw.planning?.tasks || []).slice(0, 60).map((t) => ({ ...newTask(), id: str(t.id, 40) || uid(), name: str(t.name, 80), diff: DIFFS.includes(t.diff) ? t.diff : "NORMAL", need: Number(t.need) || 1, pre: str(t.pre, 40), reward: str(t.reward, 2000) })) },
    rewards: {
      items: (raw.rewards?.items || []).slice(0, 60).map((r) => ({ id: uid(), label: str(r.label, 120), budget: str(r.budget, 40), text: str(r.text, 2000) })),
      grades: (raw.rewards?.grades || []).slice(0, 10).map((g) => ({ id: uid(), grade: str(g.grade, 10), cond: str(g.cond, 400), text: str(g.text, 2000) })),
      leisure: str(raw.rewards?.leisure, 20), text: str(raw.rewards?.text, 4000),
    },
  };
}
