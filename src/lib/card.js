// 紹介カード（立ち絵ディスプレイ）。画像の生成も配置の保存もブラウザの中だけで行い、サーバーには何も送らない
import qrcode from "qrcode-generator";
import { sheetUrl, imgsOf } from "./sheets";
import { humanSecondary } from "./koma";

// ── 配置（端末にだけ保存） ──
export const SIZES = { wide: { w: 1920, h: 1080, n: "横長 16:9" }, tall: { w: 1080, h: 1350, n: "縦長 4:5" } };
export const LINE_FONTS = { strong: { n: "力強い", f: '"Zen Antique",serif' }, soft: { n: "柔らかい", f: '"Yuji Syuku",serif' } };
export const STRIPS = { auto: "祓魔術と特技", exorcism: "祓魔術だけ", skills: "特技だけ", implements: "祭具", none: "出さない" };
// 界異のシートでは、短冊に攻撃能力・特殊能力を載せる（配置の保存は同じ形のまま、選べる中身だけ替える）
export const KAI_STRIPS = { auto: "攻撃能力と特殊能力", attack: "攻撃能力だけ", special: "特殊能力だけ", none: "出さない" };
export const stripsFor = (t) => (t === "kaii" ? KAI_STRIPS : STRIPS);
export const DEFAULTS = {
  size: "wide", lineFont: "strong", strip: "auto", img: 0,
  show: { line: true, photo: true, supply: true, stamp: true, bigen: true, bgbust: true },
  art: { scale: 1, x: 0, y: 0, flip: false },
  photo: { zoom: 1.5, x: 50, y: 8 },
};
const KEY = (id) => `tfcs.card.${id}`;
export function loadLayout(id) {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(id)) || "null");
    if (!v) return structuredClone(DEFAULTS);
    return { ...DEFAULTS, ...v, show: { ...DEFAULTS.show, ...v.show }, art: { ...DEFAULTS.art, ...v.art }, photo: { ...DEFAULTS.photo, ...v.photo } };
  } catch { return structuredClone(DEFAULTS); }
}
export function saveLayout(id, v) { try { localStorage.setItem(KEY(id), JSON.stringify(v)); } catch { /* 保存できない環境では毎回初期配置 */ } }
export function clearLayout(id) { try { localStorage.removeItem(KEY(id)); } catch { /* 同上 */ } }

// ── ふりがな → ヘボン式ローマ字（長音の ou / oo / uu は1字に） ──
const T = { きゃ: "kya", きゅ: "kyu", きょ: "kyo", しゃ: "sha", しゅ: "shu", しょ: "sho", ちゃ: "cha", ちゅ: "chu", ちょ: "cho", にゃ: "nya", にゅ: "nyu", にょ: "nyo", ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo", みゃ: "mya", みゅ: "myu", みょ: "myo", りゃ: "rya", りゅ: "ryu", りょ: "ryo", ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo", じゃ: "ja", じゅ: "ju", じょ: "jo", びゃ: "bya", びゅ: "byu", びょ: "byo", ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo", てぃ: "ti", でぃ: "di", ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo", うぃ: "wi", うぇ: "we", うぉ: "wo", しぇ: "she", じぇ: "je", ちぇ: "che",
  あ: "a", い: "i", う: "u", え: "e", お: "o", か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko", さ: "sa", し: "shi", す: "su", せ: "se", そ: "so", た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to", な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no", は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho", ま: "ma", み: "mi", む: "mu", め: "me", も: "mo", や: "ya", ゆ: "yu", よ: "yo", ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro", わ: "wa", を: "o", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go", ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo", だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do", ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo", ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po", ゔ: "vu", ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o", "ー": "" };
export function romaji(kana) {
  if (!kana) return "";
  const k = kana.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[・･]/g, " ");
  if (!/^[\u3041-\u3096ー\s　]+$/.test(k)) return ""; // ひらがな・カタカナ以外が混じるときは作らない
  let out = "", i = 0;
  while (i < k.length) {
    const two = k.slice(i, i + 2), one = k[i];
    if (one === "っ") { const nx = T[k.slice(i + 1, i + 3)] || T[k[i + 1]] || ""; out += nx.startsWith("ch") ? "t" : nx[0] || ""; i++; continue; }
    if (T[two]) { out += T[two]; i += 2; continue; }
    out += T[one] ?? " "; i++;
  }
  return out.replace(/ou|oo|uu/g, (m) => m[0]).replace(/\s+/g, " ").trim().toUpperCase();
}
// 英字名：ローマ字にできればそれ、名前がもともと英字ならそれを
export function englishName(r) {
  const ro = romaji(r.name_furigana);
  if (ro) return ro;
  const n = (r.name || "").trim();
  return /^[A-Za-z][A-Za-z .'\-]*$/.test(n) ? n.toUpperCase() : "";
}

// ── シートのURLを符号化したQR（SVGのpath） ──
export function qrPath(text) {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { n, d };
}

// ── カードに載せる内容。見られない部分を取り除いた view から作る（_hid は「照会制限」と出す） ──
const clean = (s) => String(s ?? "").replace(/[【】〖〗]/g, "").trim();
const HIDDEN = "照会制限";
// full：見られない部分を取り除く前の記録。副能力値はシートと同じく元の記録から計算する（取り除いた後だと、隠した能力値の分がずれる）
export function cardModel(t, v, full = v) {
  if (t === "kaii") return kaiModel(v);
  const hid = v._hid || {};
  const prof = (k, val) => (hid[k] ? { hidden: true } : { text: val ?? "" });
  const cls = v.classification === "その他" ? v.classification_custom || "その他" : v.classification || "";
  const aff = v.affiliation === "その他" ? v.affiliation_custom || "その他" : v.affiliation || "";
  const num = (k) => (hid[k] ? null : (Number(v[k]) || 0) + (k === "armor" ? 0 : Number(v[`${k}_modifier`]) || 0));
  const list = (k) => (v[k] || []).map((it) => ({ name: clean(it.name) || HIDDEN, hidden: !clean(it.name), qty: it.quantity }));
  return {
    id: v.id,
    code: String(v.id || "").replace(/-/g, "").slice(0, 8).toUpperCase(),
    name: v.name || "名称未設定",
    kana: (v.name_furigana || "").trim(),
    en: englishName(v),
    cls: hid.classification ? { hidden: true } : { text: cls },
    aff: hid.affiliation ? { hidden: true } : { text: aff },
    age: prof("age", v.age), gender: prof("gender", v.gender), build: prof("build_method", v.build_method), pl: prof("player_name", v.player_name),
    line: hid.catchphrase ? "" : (v.catchphrase || "").trim(),
    credit: (v.art_credit || "").trim(),
    ab: [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]].map(([n, k]) => ({ n, v: num(k) })),
    // 副能力値はシートと同じ計算（能力値から出した値＋補正、装甲は「祭具などによる値」）
    dv: (() => { const sec = humanSecondary(full); return [["体力", "hp"], ["霊力", "spiritual_power"], ["機動力", "mobility"], ["装甲", "armor"], ["回避", "evasion_dice"]].map(([n, k]) => ({ n, v: hid[k] ? null : sec[k] })); })(),
    supply: list("supply_equipment"),
    exorcism: list("exorcism"),
    skills: list("skills"),
    implements: [...list("offensive_implements"), ...list("defensive_implements")],
    imgs: imgsOf(v),
    url: sheetUrl(t, v.id),
    HIDDEN,
  };
}
// 界異：号級を大きく、副能力値は強度・穢装・機動力・回避（回避は「あり」のときだけ値を出す）
function kaiModel(v) {
  const hid = v._hid || {};
  const prof = (k, val) => (hid[k] ? { hidden: true } : { text: val ?? "" });
  const blank = (x) => x === undefined || x === null || x === "";
  const num = (k) => (hid[k] || blank(v[k]) ? null : (Number(v[k]) || 0) + (Number(v[`${k}_modifier`]) || 0));
  const raw = (k) => (hid[k] || blank(v[k]) ? null : Number(v[k]) || 0);
  const list = (k) => (v[k] || []).map((it) => ({ name: clean(it.name) || HIDDEN, hidden: !clean(it.name), qty: it.quantity }));
  const noEva = v.evasion_type !== "あり";
  return {
    kai: true,
    id: v.id,
    code: String(v.id || "").replace(/-/g, "").slice(0, 8).toUpperCase(),
    name: v.name || "名称未設定",
    kana: (v.name_furigana || "").trim(),
    en: englishName(v),
    cls: { text: "界異" },
    aff: prof("rank", (v.rank || "").trim()),
    rank: prof("rank", (v.rank || "").trim()),
    pl: prof("player_name", v.player_name),
    line: hid.catchphrase ? "" : (v.catchphrase || "").trim(),
    credit: (v.art_credit || "").trim(),
    ab: [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]].map(([n, k]) => ({ n, v: num(k) })),
    dv: [["強度", "fortitude"], ["穢装", "defilement"], ["機動力", "mobility"], ["回避", "evasion_dice"]].map(([n, k]) => ({ n, v: k === "evasion_dice" && noEva && !hid[k] ? "なし" : raw(k), hidden: !!hid[k] })),
    supply: list("supply_equipment"),
    attack: list("attack_abilities"),
    special: list("special_abilities"),
    exorcism: [], skills: [], implements: [],
    imgs: imgsOf(v),
    url: sheetUrl("kaii", v.id),
    HIDDEN,
  };
}
// 短冊の欄：「祓魔術と特技」は両方を並べる（片方しかなければその1つ）
const GROUPS = { exorcism: ["祓魔術", "EXORCISM"], skills: ["特技", "SKILL"], implements: ["祭具", "IMPLEMENT"], attack: ["攻撃能力", "ATTACK"], special: ["特殊能力", "SPECIAL"] };
export function stripsOf(m, mode) {
  if (mode === "none") return [];
  // 人物用の選択（祓魔術など）のまま界異を開いたときは、「両方」に読み替える
  const auto = m.kai ? ["attack", "special"] : ["exorcism", "skills"];
  const keys = mode === "auto" || !(m.kai ? ["attack", "special"] : ["exorcism", "skills", "implements"]).includes(mode) ? auto : [mode];
  const gs = keys.map((k) => ({ n: GROUPS[k][0], k: GROUPS[k][1], list: m[k] || [] })).filter((g) => g.list.length);
  return gs;
}

// ── PNG書き出し ──
// 日本語の書体は数十個に分かれているので、カードに実際に出ている文字を含むものだけを埋め込む（全部だと数十MBになる）
const CARD_FAMILIES = ["Shippori Mincho B1", "Zen Antique", "Yuji Syuku", "Chakra Petch", "Share Tech Mono", "Noto Sans JP"];
function inRange(code, range) {
  return range.split(",").some((p) => {
    const [a, b] = p.trim().replace(/^U\+/i, "").split("-");
    if (a.includes("?")) { const lo = parseInt(a.replace(/\?/g, "0"), 16), hi = parseInt(a.replace(/\?/g, "F"), 16); return code >= lo && code <= hi; }
    const lo = parseInt(a, 16), hi = b ? parseInt(b, 16) : lo;
    return code >= lo && code <= hi;
  });
}
const toDataUrl = (blob) => new Promise((ok, ng) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = ng; fr.readAsDataURL(blob); });
async function fontCss(node) {
  const text = new Set([...(node.textContent || "")].map((c) => c.codePointAt(0)));
  "0123456789「」".split("").forEach((c) => text.add(c.codePointAt(0)));
  const rules = [];
  for (const sheet of document.styleSheets) {
    let list;
    try { list = sheet.cssRules; } catch { continue; } // 他サイトの書体CSSは読めないので飛ばす
    for (const r of list) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const fam = r.style.getPropertyValue("font-family").replace(/["']/g, "").trim();
      if (!CARD_FAMILIES.includes(fam)) continue;
      const range = r.style.getPropertyValue("unicode-range");
      if (range && ![...text].some((c) => inRange(c, range))) continue;
      const m = /url\(["']?([^"')]+\.woff2)["']?\)/.exec(r.style.getPropertyValue("src"));
      if (m) rules.push({ r, url: new URL(m[1], sheet.href || location.href).href });
    }
  }
  const css = await Promise.all(rules.map(async ({ r, url }) => {
    const data = await fetch(url).then((x) => x.blob()).then(toDataUrl);
    return r.cssText.replace(/src:[^;]+;/, `src: url(${data}) format("woff2");`);
  }));
  return css.join("\n");
}
export async function exportPng(node, size, fileName) {
  const { toPng } = await import("html-to-image");
  await document.fonts.ready;
  const fontEmbedCSS = await fontCss(node);
  const opt = { width: size.w, height: size.h, pixelRatio: 1, fontEmbedCSS, cacheBust: true, style: { transform: "none", left: "0", top: "0" } };
  // Safari は1回目で画像が抜けることがあるので、2回描いて2回目を使う
  if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await toPng(node, opt).catch(() => {});
  const url = await toPng(node, opt);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
