// シナリオの書き出し：テキスト（汎用）／Markdown／pixiv（[chapter:] 付き）／作戦図ファイルと同じくJSON
import { PHASES, chapterNo, chapterLabel } from "./model";

const lines = (s) => String(s || "").replace(/\r/g, "").trim();
// 記法の変換：text はそのまま、pixiv は [[rb:親字 > るび]]、md と印刷は HTML の ruby と傍点
const RUBY = /[｜|]([^｜|《》\n]+?)《([^《》\n]+?)》/g, BOUTEN = /《《([^《》\n]+?)》》/g;
export function deco(t, mode) {
  if (mode === "pixiv") return t.replace(BOUTEN, "$1").replace(RUBY, "[[rb:$1 > $2]]");
  if (mode === "md") return t.replace(BOUTEN, '<em class="bouten">$1</em>').replace(RUBY, "<ruby>$1<rt>$2</rt></ruby>");
  return t;
}
const has = (s) => !!lines(s);

// 界異は【強度】【穢装】、人間（呪詛犯罪者など）は【体力】【霊力】【装甲】
export function statLines(e) {
  const ev = `【回避種別】${e.evade || "なし"}${e.evade === "あり" && Number(e.evadeDice) ? `（回避ダイス${e.evadeDice}）` : ""}`;
  return e.form === "人間"
    ? [`【体】${e.body}　【霊】${e.spirit}　【巧】${e.dex}　【術】${e.magic ?? 0}`, `【体力】${e.hp ?? 0}　【霊力】${e.sp ?? 0}　【装甲】${e.armor ?? 0}　【機動力】${e.mob}`, ev]
    : [`【体】${e.body}　【霊】${e.spirit}　【巧】${e.dex}`, `【強度】${e.fort}　【穢装】${e.def}　【機動力】${e.mob}`, ev];
}

function enemyText(e, md) {
  const b = (s) => (md ? `**${s}**` : s);
  const out = [];
  out.push(`${md ? "### " : "◎"}${e.name || "（名称未設定）"}${e.ruby ? `（${e.ruby}）` : ""}${e.grade ? `　${e.grade}` : ""}`);
  for (const l of statLines(e)) out.push(l);
  const abil = (title, xs) => {
    const ys = xs.filter((a) => has(a.name) || has(a.text));
    if (!ys.length) return;
    out.push("", b(`・${title}`));
    for (const a of ys) out.push(has(a.name) ? `【${lines(a.name)}】${has(a.text) ? `：${lines(a.text)}` : ""}` : lines(a.text));
  };
  abil("攻撃能力", e.attacks || []);
  abil("特殊能力", e.specials || []);
  if (has(e.note)) out.push("", b("・解説"), lines(e.note));
  if (has(e.behavior)) out.push("", b("・エネミーの動き方"), lines(e.behavior));
  return out.join("\n");
}

function blockText(s, b, md) {
  const lab = (n) => (md ? `**【${n}】**` : `【${n}】`);
  const body = lines(b.text);
  switch (b.t) {
    case "desc": return md ? `${lab("描写")}\n${body.split("\n").map((l) => `> ${l}`).join("\n")}` : `${lab("描写")}\n${body}`;
    case "line": {
      const who = s.npcs.find((n) => n.id === b.speaker)?.name || b.speaker || "（話者）";
      const t = /^「[\s\S]*」$/.test(body) ? body : `「${body}」`;
      return md ? `**${who}**\n${t}` : `${who}\n${t}`;
    }
    case "proc": return `${lab("処理")}\n${body}`;
    case "note": return `${lab("解説")}\n${body}`;
    case "memo": return `${lab("GMのメモ")}\n${body}`;
    case "check": return [`${lab("判定")}【${b.stat || "?"}】　難易度：${b.diff || "NORMAL"}`, has(b.text) && `成功：${body}`, has(b.fail) && `失敗：${lines(b.fail)}`].filter(Boolean).join("\n");
    case "info": return `${lab("情報")}${has(b.cond) ? `（${lines(b.cond)}）` : ""}\n${body}`;
    case "trigger": return `※${lines(b.when) || "（条件）"}\n${body}`;
    case "goal": return `${lab("作戦目標")}${body}`;
    case "image": return `［画像${has(b.text) ? `：${body}` : ""}］`;
    case "doc": return `${lab(`資料${has(b.title) ? `：${lines(b.title)}` : ""}`)}\n${body}`;
    case "ending": return `${lab(`エンディング${has(b.title) ? `：${lines(b.title)}` : ""}`)}${has(b.cond) ? `（${lines(b.cond)}）` : ""}\n${body}`;
    case "timeline": return [lab("時系列"), ...(b.rows || []).filter((r) => has(r.when) || has(r.what)).map((r) => `${lines(r.when)}　${lines(r.what)}`)].join("\n");
    case "table": {
      const rows = [b.cols || [], ...(b.rows || [])];
      if (md) return [has(b.text) ? `**${body}**` : "", `| ${(b.cols || []).map((c) => lines(c) || " ").join(" | ")} |`, `| ${(b.cols || []).map(() => "---").join(" | ")} |`, ...(b.rows || []).map((r) => `| ${(b.cols || []).map((_, i) => lines(r[i]).replace(/\n/g, " ") || " ").join(" | ")} |`)].filter(Boolean).join("\n");
      return [lab(`表${has(b.text) ? `：${body}` : ""}`), ...rows.map((r) => (b.cols || []).map((_, i) => lines(r[i]).replace(/\n/g, " ")).join("｜"))].join("\n");
    }
    case "branch": return [lab("分岐"), ...(b.opts || []).map((o) => { const to = s.chapters.find((c) => c.id === o.to); return `・${lines(o.label) || "（条件）"} → ${to ? chapterLabel(s, to) : "（行き先未設定）"}`; })].join("\n");
    default: return body;
  }
}

export function isBlank(b, imgs) {
  switch (b.t) {
    case "branch": return !(b.opts || []).some((x) => has(x.label) || x.to);
    case "check": return !has(b.text) && !has(b.fail);
    case "image": return imgs ? !imgs[b.id] : !b.src;
    case "table": return !(b.rows || []).some((r) => r.some(has)) && !has(b.text);
    case "timeline": return !(b.rows || []).some((r) => has(r.when) || has(r.what));
    case "doc": case "ending": return !has(b.text) && !has(b.title);
    default: return !has(b.text);
  }
}

export function scenarioText(s, mode = "text") {
  const md = mode === "md", px = mode === "pixiv";
  const h = (lv, t) => (md ? `${"#".repeat(lv)} ${t}` : px && lv <= 3 ? `[chapter:${t}]` : lv === 1 ? `■${t}` : lv === 2 ? `◆${t}` : `◇${t}`);
  const out = [];
  const push = (...xs) => out.push(...xs);
  if (!px) push(md ? `# ${s.title}` : `『${s.title}』`, "");
  else push(`『${s.title}』`, "");
  const m = s.meta;
  push(h(2, "シナリオ概要"));
  push([`PC：${m.pcs}`, `作成：${m.build}`, `難易度：${m.diff}`, `キャラロスト：${m.lost}`, `陣営：${m.side}`, has(m.time) && `予定プレイ時間：${m.time}`, m.spotPlanning && "採用するスポットルール：プランニングフェイズ（EX-14）"].filter(Boolean).map((x) => (md ? `- ${x}` : x)).join("\n"), "");
  if (has(s.trailer)) push(h(2, "あらすじ"), lines(s.trailer), "");
  if (has(s.regulation)) push(h(2, "0. レギュレーション"), lines(s.regulation), "");
  if (has(s.background)) push(h(2, "シナリオ背景（GM向け）"), lines(s.background), "");
  const npcs = s.npcs.filter((n) => has(n.name));
  if (npcs.length) push(h(2, "登場人物"), npcs.map((n) => `${md ? "- " : "・"}${n.name}${n.ruby ? `（${n.ruby}）` : ""}${has(n.role) ? `：${lines(n.role)}` : ""}`).join("\n"), "");
  const ens = s.enemies.filter((e) => has(e.name));
  if (ens.length) { push(h(2, "エネミーデータ")); for (const e of ens) push(enemyText(e, md), ""); }

  const phase = (p) => {
    if (px) push("[newpage]");
    push(h(2, `${p.no}. ${p.n}`), "");
    for (const c of s.chapters.filter((x) => x.phase === p.key)) {
      push(h(3, `${chapterNo(s, c)}${c.title ? `　${c.title}` : ""}`));
      for (const b of c.blocks) {
        if (!isBlank(b)) push(blockText(s, b, md), "");
      }
    }
  };
  phase(PHASES[0]);
  if (s.meta.spotPlanning) {
    if (px) push("[newpage]");
    push(h(2, "プランニングフェイズ（スポットルール EX-14）"), `リミット：${s.planning.limit}ターン`, "");
    for (const t of s.planning.tasks) {
      const pre = s.planning.tasks.find((x) => x.id === t.pre);
      push(`${md ? "**" : "【"}${t.name || "（タスク名）"}${md ? "**" : "】"}　難易度：${t.diff}　必要成功数：${t.need}${pre ? `　前提：${pre.name}` : ""}`, has(t.reward) ? `成功報酬：${lines(t.reward)}` : "", "");
    }
  }
  phase(PHASES[1]);
  phase(PHASES[2]);
  const r = s.rewards;
  const items = r.items.filter((x) => has(x.label) || has(x.budget));
  if (items.length || r.grades.length || has(r.leisure) || has(r.text)) {
    push(h(3, "報酬"));
    for (const x of items) push(`${md ? "- " : "・"}${x.label}：予算${x.budget || "─"}${has(x.text) ? `（${lines(x.text)}）` : ""}`);
    if (r.grades.length) { push("", md ? "**評価**" : "【評価】"); for (const g of r.grades) push(`${md ? "- " : "・"}${g.grade}：${lines(g.cond)}${has(g.text) ? ` → ${lines(g.text)}` : ""}`); }
    if (has(r.leisure)) push("", `余暇スロット：${r.leisure}`);
    if (has(r.text)) push("", lines(r.text));
    push("");
  }
  return deco(out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n", mode);
}

const safe = (s) => String(s || "シナリオ").replace(/[\\/:*?"<>|\s]+/g, "").slice(0, 40) || "シナリオ";
export function download(text, name, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export const fileName = (s, ext) => `${safe(s.title)}.${ext}`;
// images：画像ブロックのid → data URL（別の端末でも画像ごと開けるように）
export function scenarioJson(s, images = {}) {
  const { id, created, updated, ...rest } = s;
  return JSON.stringify({ format: "tfcs-scenario", version: 1, ...rest, images });
}

// 印刷・PDF用の頁（新しいタブで開いて印刷する）。本文の組み方はテキストの書き出しと同じ
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const para = (t) => esc(lines(t)).replace(BOUTEN, '<em class="bt">$1</em>').replace(RUBY, "<ruby>$1<rt>$2</rt></ruby>").replace(/\n/g, "<br>");
export function scenarioHtml(s, imgs = {}) {
  const m = s.meta, o = [];
  const empty = (b) => isBlank(b, imgs);
  const blk = (b) => {
    if (empty(b)) return "";
    const tag = (n, cls) => `<p class="lb ${cls || ""}">${n}</p>`;
    switch (b.t) {
      case "desc": return `<div class="b desc">${tag("描写")}<p>${para(b.text)}</p></div>`;
      case "line": { const who = s.npcs.find((n) => n.id === b.speaker)?.name || b.speaker || ""; const t = lines(b.text); return `<div class="b line"><p class="who">${esc(who)}</p><p>${para(/^「[\s\S]*」$/.test(t) ? t : `「${t}」`)}</p></div>`; }
      case "proc": return `<div class="b proc">${tag("処理")}<p>${para(b.text)}</p></div>`;
      case "note": return `<div class="b note">${tag("解説")}<p>${para(b.text)}</p></div>`;
      case "memo": return `<div class="b memo">${tag("GMのメモ")}<p>${para(b.text)}</p></div>`;
      case "check": return `<div class="b check">${tag(`判定【${esc(b.stat)}】　難易度：${esc(b.diff)}`)}${has(b.text) ? `<p><b>成功</b>　${para(b.text)}</p>` : ""}${has(b.fail) ? `<p><b>失敗</b>　${para(b.fail)}</p>` : ""}</div>`;
      case "info": return `<div class="b info">${tag(`情報${has(b.cond) ? `（${esc(lines(b.cond))}）` : ""}`)}<p>${para(b.text)}</p></div>`;
      case "trigger": return `<div class="b trig">${tag(`※${esc(lines(b.when))}`)}<p>${para(b.text)}</p></div>`;
      case "goal": return `<div class="b goal"><p><b>【作戦目標】</b>${esc(lines(b.text))}</p></div>`;
      case "image": return `<figure class="b img"><img src="${esc(imgs[b.id])}" alt="${esc(lines(b.text))}">${has(b.text) ? `<figcaption>${esc(lines(b.text))}</figcaption>` : ""}</figure>`;
      case "doc": return `<div class="b doc">${has(b.title) ? `<p class="dt">${esc(lines(b.title))}</p>` : ""}<p>${para(b.text)}</p></div>`;
      case "ending": return `<div class="b end">${tag(`エンディング${has(b.title) ? `：${esc(lines(b.title))}` : ""}${has(b.cond) ? `（${esc(lines(b.cond))}）` : ""}`)}<p>${para(b.text)}</p></div>`;
      case "timeline": return `<div class="b">${tag("時系列")}<table class="tl">${(b.rows || []).filter((r) => has(r.when) || has(r.what)).map((r) => `<tr><th>${esc(lines(r.when))}</th><td>${para(r.what)}</td></tr>`).join("")}</table></div>`;
      case "table": return `<div class="b">${has(b.text) ? tag(esc(lines(b.text))) : ""}<table class="tk"><tr>${(b.cols || []).map((c) => `<th>${esc(lines(c))}</th>`).join("")}</tr>${(b.rows || []).map((r) => `<tr>${(b.cols || []).map((_, i) => `<td>${para(r[i])}</td>`).join("")}</tr>`).join("")}</table></div>`;
      case "branch": return `<div class="b br">${tag("分岐")}<ul>${(b.opts || []).map((x) => { const to = s.chapters.find((c) => c.id === x.to); return `<li>${esc(lines(x.label))} → ${esc(to ? chapterLabel(s, to) : "（未設定）")}</li>`; }).join("")}</ul></div>`;
      default: return "";
    }
  };
  o.push(`<h1>${esc(s.title)}</h1>`);
  if (imgs.__thumb) o.push(`<figure class="thumb"><img src="${esc(imgs.__thumb)}" alt=""></figure>`);
  o.push(`<table class="meta"><tr><th>PC</th><td>${esc(m.pcs)}</td><th>作成</th><td>${esc(m.build)}</td></tr><tr><th>難易度</th><td>${esc(m.diff)}</td><th>キャラロスト</th><td>${esc(m.lost)}</td></tr><tr><th>陣営</th><td>${esc(m.side)}</td><th>予定時間</th><td>${esc(m.time || "─")}</td></tr>${m.spotPlanning ? `<tr><th>スポットルール</th><td colspan="3">プランニングフェイズ（EX-14）</td></tr>` : ""}</table>`);
  if (has(s.trailer)) o.push(`<h2>あらすじ</h2><p>${para(s.trailer)}</p>`);
  if (has(s.regulation)) o.push(`<h2>0. レギュレーション</h2><p>${para(s.regulation)}</p>`);
  if (has(s.background)) o.push(`<h2>シナリオ背景（GM向け）</h2><p>${para(s.background)}</p>`);
  const npcs = s.npcs.filter((n) => has(n.name));
  if (npcs.length) o.push(`<h2>登場人物</h2><ul>${npcs.map((n) => `<li><b>${esc(n.name)}</b>${n.ruby ? `（${esc(n.ruby)}）` : ""}${has(n.role) ? `：${esc(n.role)}` : ""}</li>`).join("")}</ul>`);
  const ens = s.enemies.filter((e) => has(e.name));
  if (ens.length) o.push(`<h2>エネミーデータ</h2>${ens.map((e) => `<div class="en"><h3>${esc(e.name)}${e.ruby ? `<small>（${esc(e.ruby)}）</small>` : ""}${e.grade ? `<span>${esc(e.grade)}</span>` : ""}</h3><p class="st">${statLines(e).map(esc).join("<br>")}</p>${[["攻撃能力", e.attacks], ["特殊能力", e.specials]].map(([n, xs]) => { const ys = (xs || []).filter((a) => has(a.name) || has(a.text)); return ys.length ? `<p class="lb">${n}</p>${ys.map((a) => `<p>${has(a.name) ? `【${esc(lines(a.name))}】${has(a.text) ? "：" : ""}` : ""}${para(a.text)}</p>`).join("")}` : ""; }).join("")}${has(e.note) ? `<p class="lb">解説</p><p>${para(e.note)}</p>` : ""}${has(e.behavior) ? `<p class="lb">エネミーの動き方</p><p>${para(e.behavior)}</p>` : ""}</div>`).join("")}`);
  const phase = (p) => {
    o.push(`<h2 class="ph">${p.no}. ${p.n}</h2>`);
    for (const c of s.chapters.filter((x) => x.phase === p.key)) o.push(`<section class="ch"><h3>${esc(chapterNo(s, c))}　${esc(c.title)}</h3>${c.blocks.map(blk).join("")}</section>`);
  };
  phase(PHASES[0]);
  if (m.spotPlanning) o.push(`<h2 class="ph">プランニングフェイズ</h2><p>リミット：${s.planning.limit}ターン</p><table class="tk"><tr><th>タスク</th><th>難易度</th><th>必要成功数</th><th>前提</th><th>成功報酬</th></tr>${s.planning.tasks.map((t) => `<tr><td>${esc(t.name)}</td><td>${esc(t.diff)}</td><td>${t.need}</td><td>${esc(s.planning.tasks.find((x) => x.id === t.pre)?.name || "─")}</td><td>${para(t.reward)}</td></tr>`).join("")}</table>`);
  phase(PHASES[1]);
  phase(PHASES[2]);
  const r = s.rewards;
  if (r.items.length || r.grades.length || has(r.leisure)) o.push(`<h3>報酬</h3><ul>${r.items.filter((x) => has(x.label)).map((x) => `<li>${esc(x.label)}：予算${esc(x.budget || "─")}${has(x.text) ? `（${esc(x.text)}）` : ""}</li>`).join("")}</ul>${r.grades.length ? `<table class="tk"><tr><th>評価</th><th>条件</th><th>結果</th></tr>${r.grades.map((g) => `<tr><td>${esc(g.grade)}</td><td>${esc(g.cond)}</td><td>${esc(g.text)}</td></tr>`).join("")}</table>` : ""}${has(r.leisure) ? `<p>余暇スロット：${esc(r.leisure)}</p>` : ""}${has(r.text) ? `<p>${para(r.text)}</p>` : ""}`);
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>${esc(s.title)}</title>
<style>
@page{size:A4;margin:18mm 16mm}
body{font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif;color:#16181d;font-size:10.5pt;line-height:1.75;margin:0 auto;max-width:180mm;padding:12mm 0}
h1{font-size:22pt;margin:0 0 6mm;border-bottom:2px solid #16181d;padding-bottom:3mm}
h2{font-size:14pt;margin:9mm 0 3mm;border-left:5px solid #16181d;padding-left:3mm}
h2.ph{break-before:page;background:#16181d;color:#fff;padding:2mm 4mm;border:0}
h2.ph:first-of-type{break-before:auto}
h3{font-size:12pt;margin:6mm 0 2mm;border-bottom:1px solid #b6bac4;padding-bottom:1mm}
h3 small{font-weight:400;color:#5c6070;font-size:10pt}h3 span{margin-left:3mm;font-size:9pt;font-weight:500;color:#5c6070}
p{margin:0 0 2mm}ul{margin:0 0 3mm;padding-left:5mm}
table{border-collapse:collapse;width:100%;margin:0 0 4mm;font-size:10pt}th,td{border:1px solid #b6bac4;padding:1.5mm 2.5mm;text-align:left;vertical-align:top}th{background:#eef0f3;white-space:nowrap}
.b{margin:0 0 3mm;break-inside:avoid}.lb{font-size:9pt;font-weight:700;color:#5c6070;margin:0 0 .5mm}
.desc{border-left:3px solid #16181d;padding-left:3mm}.line .who{font-weight:700;margin:0}
.proc,.check,.info,.trig{background:#f3f4f6;padding:2mm 3mm}.memo{border:1px dashed #9aa0ab;padding:2mm 3mm}
.goal{border:1.5px solid #16181d;padding:2mm 3mm}.note{color:#3c3f48}
.en{border:1px solid #b6bac4;padding:3mm 4mm;margin:0 0 4mm;break-inside:avoid}.en h3{border:0;margin:0 0 1mm}.st{font-family:"Share Tech Mono",monospace}
.ch{break-inside:auto}
em.bt{font-style:normal;text-emphasis:filled sesame;-webkit-text-emphasis:filled sesame}
rt{font-size:.5em}
.doc{border:1px solid #b6bac4;padding:4mm 5mm;font-family:"Shippori Mincho B1","Hiragino Mincho ProN","Yu Mincho",serif;box-shadow:2px 2px 0 #d9dbe1}.doc .dt{font-weight:800;font-size:11.5pt;border-bottom:1px solid #b6bac4;padding-bottom:1mm;margin-bottom:2mm}
.end{border-top:2px solid #16181d;border-bottom:2px solid #16181d;padding:2mm 0}
.tl th{width:28mm;background:#f3f4f6}
.thumb{margin:0 0 6mm;text-align:center}.thumb img{max-width:100%;max-height:110mm}
.img{margin:2mm 0 4mm;text-align:center}.img img{max-width:100%;max-height:200mm;border:1px solid #d9dbe1}.img figcaption{font-size:9pt;color:#5c6070;margin-top:1mm}
@media screen{body{padding:16mm}}
</style></head><body>${o.join("\n")}</body></html>`;
}

// シーン用の画像：章の順番の名前を付けて、ZIPにまとめる（ココフォリアなどで1枚ずつ背景・前景に使う）
export async function sceneImagesZip(s, imgs) {
  const { zipSync } = await import("fflate");
  const files = {}, list = [];
  const safe = (t) => String(t || "").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 40);
  const put = (n, label, url) => {
    const m = String(url).match(/^data:image\/(png|jpeg|webp|gif);base64,(.*)$/);
    if (!m) return;
    const name = `${String(n).padStart(2, "0")}_${safe(label) || "画像"}.${m[1] === "jpeg" ? "jpg" : m[1]}`;
    files[name] = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    list.push(name);
  };
  let n = 0;
  if (imgs.__thumb) put(n, "サムネイル", imgs.__thumb);
  for (const p of PHASES) for (const c of s.chapters.filter((x) => x.phase === p.key)) for (const b of c.blocks) if (b.t === "image" && imgs[b.id]) put(++n, `${chapterNo(s, c)}_${b.text || c.title}`, imgs[b.id]);
  return list.length ? { blob: new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }), count: list.length } : null;
}
