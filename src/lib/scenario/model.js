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
  image: { n: "画像", hint: "キャプション（例：2-6 修練の間のマップ）", key: "" },
  table: { n: "表", hint: "", key: "" },
  doc: { n: "資料", hint: "PLに渡す手記・報告書・メールなどの本文", key: "" },
  timeline: { n: "時系列", hint: "", key: "" },
  ending: { n: "エンディング", hint: "エンディングの描写", key: "" },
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
  // 画像：src = file（この端末に保存した画像）/ map（作戦図）/ url（シートの立ち絵など）
  if (t === "image") Object.assign(b, { src: "", img: "", map: "", floor: "", url: "" });
  if (t === "table") Object.assign(b, { cols: ["項目", "内容"], rows: [["", ""], ["", ""]] }); // text は表の題
  if (t === "doc") b.title = "";
  if (t === "timeline") b.rows = [{ id: uid(), when: "", what: "" }];
  if (t === "ending") Object.assign(b, { title: "", cond: "" });
  return { ...b, ...extra };
}
export const newChapter = (phase, title = "") => ({ id: uid(), phase, title, blocks: [newBlock("note")] });
// form：界異（【強度】【穢装】）か人間（【体力】【霊力】【装甲】、呪詛犯罪者など）
export const newEnemy = () => ({ id: uid(), form: "界異", name: "", ruby: "", grade: "", body: 1, spirit: 1, dex: 1, magic: 0, fort: 1, def: 0, hp: 1, sp: 1, armor: 0, mob: 3, evade: "なし", evadeDice: 0, attacks: [{ id: uid(), name: "", text: "" }], specials: [], note: "", behavior: "", from: "" });
export const newNpc = () => ({ id: uid(), name: "", ruby: "", role: "" });
export const newTask = () => ({ id: uid(), name: "", diff: "NORMAL", need: 3, pre: "", reward: "" });

export function newScenario(title = "無題のシナリオ") {
  return {
    id: uid(), title, created: Date.now(), updated: Date.now(),
    meta: { pcs: "4人", build: "スクラッチビルド（初期作成）", diff: "NORMAL", lost: "あり", side: "祓魔師", time: "", spotPlanning: false },
    trailer: "", regulation: "", background: "",
    thumb: { src: "", img: "", url: "", map: "", floor: "" }, // サムネイル（画像ブロックと同じ持ち方）
    npcs: [], enemies: [],
    chapters: [newChapter("briefing", "ブリーフィング"), newChapter("mission", ""), newChapter("assess", "ミッション報酬")],
    planning: { limit: 3, tasks: [] },
    plot: { theme: "", goal: "", beats: [], rels: [] }, // 制作メモ（書き出しには入れない）
    links: [], // 掲載先（TALTO・pixivなど）{ id, url }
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
    thumb: { ...base.thumb, ...Object.fromEntries(["src", "img", "url", "map", "floor"].map((k) => [k, str(raw.thumb?.[k], 600)])) },
    npcs: (raw.npcs || []).slice(0, 200).map((n) => ({ ...newNpc(), id: str(n.id, 40) || uid(), name: str(n.name, 60), ruby: str(n.ruby, 60), role: str(n.role, 200) })),
    enemies: (raw.enemies || []).slice(0, 200).map((e) => ({
      ...newEnemy(), ...Object.fromEntries(["name", "ruby", "grade", "note", "behavior", "evade", "from"].map((k) => [k, str(e[k], k === "note" || k === "behavior" ? 4000 : 80)])),
      form: e.form === "人間" ? "人間" : "界異",
      id: str(e.id, 40) || uid(),
      ...Object.fromEntries(["body", "spirit", "dex", "magic", "fort", "def", "hp", "sp", "armor", "mob", "evadeDice"].map((k) => [k, Number(e[k]) || 0])),
      attacks: (e.attacks || []).slice(0, 30).map((a) => ({ id: uid(), name: str(a.name, 80), text: str(a.text, 2000) })),
      specials: (e.specials || []).slice(0, 30).map((a) => ({ id: uid(), name: str(a.name, 80), text: str(a.text, 2000) })),
    })),
    chapters: raw.chapters.slice(0, 400).filter((c) => PHASES.some((p) => p.key === c.phase)).map((c) => ({
      id: str(c.id, 40) || uid(), phase: c.phase, title: str(c.title, 80),
      blocks: (c.blocks || []).slice(0, 500).filter((b) => okT(b.t)).map((b) => ({ ...newBlock(b.t), ...Object.fromEntries(Object.entries(b).filter(([k]) => ["text", "speaker", "stat", "diff", "fail", "cond", "when", "src", "img", "url", "map", "floor", "title"].includes(k)).map(([k, v]) => [k, str(v)])), id: uid(), ...(b.t === "branch" ? { opts: (b.opts || []).slice(0, 20).map((o) => ({ id: uid(), label: str(o.label, 200), to: str(o.to, 40) })) } : {}),
      ...(b.t === "table" ? { cols: (b.cols || []).slice(0, 12).map((x) => str(x, 200)), rows: (b.rows || []).slice(0, 200).map((r) => (r || []).slice(0, 12).map((x) => str(x, 2000))) } : {}),
      ...(b.t === "timeline" ? { rows: (b.rows || []).slice(0, 200).map((r) => ({ id: uid(), when: str(r.when, 200), what: str(r.what, 2000) })) } : {}),
    })),
    })),
    links: (raw.links || []).slice(0, 10).map((x) => ({ id: uid(), url: str(x.url, 300) })),
    plot: {
      theme: str(raw.plot?.theme, 2000), goal: str(raw.plot?.goal, 2000),
      beats: (raw.plot?.beats || []).slice(0, 100).map((x) => ({ id: uid(), title: str(x.title, 200), text: str(x.text, 4000) })),
      rels: (raw.plot?.rels || []).slice(0, 200).map((x) => ({ id: uid(), a: str(x.a, 40), b: str(x.b, 40), label: str(x.label, 200) })),
    },
    planning: { limit: Number(raw.planning?.limit) || 3, tasks: (raw.planning?.tasks || []).slice(0, 60).map((t) => ({ ...newTask(), id: str(t.id, 40) || uid(), name: str(t.name, 80), diff: DIFFS.includes(t.diff) ? t.diff : "NORMAL", need: Number(t.need) || 1, pre: str(t.pre, 40), reward: str(t.reward, 2000) })) },
    rewards: {
      items: (raw.rewards?.items || []).slice(0, 60).map((r) => ({ id: uid(), label: str(r.label, 120), budget: str(r.budget, 40), text: str(r.text, 2000) })),
      grades: (raw.rewards?.grades || []).slice(0, 10).map((g) => ({ id: uid(), grade: str(g.grade, 10), cond: str(g.cond, 400), text: str(g.text, 2000) })),
      leisure: str(raw.rewards?.leisure, 20), text: str(raw.rewards?.text, 4000),
    },
  };
}

// ── 人物照会DBのシートからエネミーを作る（見られる部分だけにした view を渡す） ──
const num = (v) => Number(v) || 0;
const abil = (xs) => (xs || []).filter((a) => (a?.name || a?.description)).map((a) => ({ id: uid(), name: String(a.name || "").replace(/^[〖【]|[〗】]$/g, ""), text: String(a.description || "") }));
export function enemyFromSheet(t, v, secondary) {
  const e = newEnemy();
  const bg = (v.background_sections || []).map((x) => x?.content).filter(Boolean).join("\n\n") || v.background || "";
  if (t === "kaii") {
    return {
      ...e, form: "界異", name: v.name || "", ruby: v.name_furigana || "", grade: v.rank || "",
      body: num(v.body) + num(v.body_modifier), spirit: num(v.spirit) + num(v.spirit_modifier), dex: num(v.dexterity) + num(v.dexterity_modifier),
      fort: num(v.fortitude), def: num(v.defilement), mob: num(v.mobility), evade: v.evasion_type === "あり" ? "あり" : "なし", evadeDice: num(v.evasion_dice),
      attacks: abil(v.attack_abilities), specials: abil(v.special_abilities), note: String(bg).slice(0, 4000), from: v.id,
    };
  }
  const s = secondary || {};
  const cls = [v.classification === "その他" ? v.classification_custom : v.classification, v.affiliation === "その他" ? v.affiliation_custom : v.affiliation].filter(Boolean).join("・");
  return {
    ...e, form: "人間", name: v.name || "", ruby: v.name_furigana || "", grade: cls,
    body: num(v.body) + num(v.body_modifier), spirit: num(v.spirit) + num(v.spirit_modifier), dex: num(v.dexterity) + num(v.dexterity_modifier), magic: num(v.magic) + num(v.magic_modifier),
    hp: num(s.hp), sp: num(s.spiritual_power), armor: num(s.armor), mob: num(s.mobility), evade: num(s.evasion_dice) > 0 ? "あり" : "なし", evadeDice: num(s.evasion_dice),
    attacks: abil(v.offensive_implements), specials: [...abil(v.exorcism), ...abil(v.secret_techniques), ...abil(v.skills)],
    note: String(bg).slice(0, 4000), from: v.id,
  };
}
