// ビルド後に、各画面と公開シートごとの頁を作る。
// ・GitHub Pages は存在しない住所を404で返すので、画面ごとに同じ中身の頁を置いて200で返させる
// ・公開シートは /s/<id>/ に、名前と立ち絵のカード（OGP）付きの頁を置く。DiscordやXに貼ると札が出る
import { redact } from "../src/lib/vis.js";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const site = JSON.parse(readFileSync("site.config.json", "utf8"));
const ORIGIN = site.origin.replace(/\/$/, "");
const BASE = site.base;
const ROOT_URL = ORIGIN + BASE;
const DOMAIN = (ORIGIN + BASE).replace(/^https?:\/\//, "").replace(/\/$/, "");
const SUPABASE_URL = "https://fxqowrieftxkxluybjwg.supabase.co";
const KEY = "sb_publishable_3Mg0UChai5T9VhtRVIlEwQ_vdzRuAGx";
const dist = "dist";
const tpl = readFileSync(join(dist, "index.html"), "utf8");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const other = (v, c) => (v === "その他" ? c || "その他" : v);

function page({ title, desc, url, image, type = "website" }) {
  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:site_name" content="人物照会DB" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:locale" content="ja_JP" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="theme-color" content="#17181c" />`,
  ].join("\n    ");
  return tpl
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replace(/<meta name="description"[^>]*>/, "")
    .replace(/<meta property="og:[^>]*>\s*/g, "")
    .replace("</head>", `  ${meta}\n  </head>`);
}
function write(path, html) {
  mkdirSync(join(dist, path), { recursive: true });
  writeFileSync(join(dist, path, "index.html"), html);
}

const SITE_TITLE = "人物照会DB｜タクティカル祓魔師TRPG 非公式キャラクターシート";
const SITE_DESC = "タクティカル祓魔師TRPGの非公式キャラクターシート作成・共有サイト。祓魔師・呪詛犯罪者・界異のシートを作り、台帳から照会し、ココフォリアのコマとして書き出せます。";

// 公開シートを読む
let rows = [];
try {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/sheets?select=id,kind,name,classification,data,updated_at&is_public=eq.true&order=created_at.asc&limit=5000`, { headers: { apikey: KEY } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  rows = await res.json();
} catch (e) {
  console.warn("公開シートを読めなかったので、シートごとの頁は作りません:", e.message);
}

const items = rows.map((r) => {
  // 共有カードと説明文には、公開の部分だけを使う（隠した分類・所属・PL名は出さない）
  const d = redact({ ...(r.data || {}), classification: r.classification }, { owner: false });
  r = { ...r, classification: d.classification };
  const human = r.kind === "human", reiken = r.kind === "reiken";
  const label = reiken ? "霊剣台帳" : human ? (r.classification === "呪詛犯罪者" ? "呪詛犯罪者台帳" : "祓魔師台帳") : "界異台帳";
  const line1 = reiken
    ? ["霊剣", d.sugata, d.koshirae, d.irodori].filter(Boolean).join("　")
    : human
    ? [other(r.classification, d.classification_custom) || "分類未設定", other(d.affiliation, d.affiliation_custom)].filter(Boolean).join("／")
    : ["界異", d.rank].filter(Boolean).join("　");
  const line2 = d.player_name ? `PL ${d.player_name}` : "";
  const img = (d.avatar_urls || [])[0] || d.avatar_url || null;
  return { id: r.id, kind: r.kind, name: r.name, label, line1, line2, img, domain: DOMAIN };
});
items.push({ id: "default", kind: "site", name: "人物照会DB", label: "タクティカル祓魔師TRPG 非公式キャラシ", line1: "シートの作成・照会・コマ出力", line2: "祓魔師／呪詛犯罪者／界異", img: null, domain: DOMAIN });

// 共有カードを描く（Python と Pillow と書体がそろっていれば）
mkdirSync(".og-cache", { recursive: true });
writeFileSync(".og-cache/list.json", JSON.stringify(items));
const hasFonts = existsSync(".fonts/NotoSansJP[wght].ttf");
const py = hasFonts ? spawnSync("python3", ["scripts/og.py", ".og-cache/list.json", join(dist, "og"), ".og-cache/img"], { stdio: ["ignore", "inherit", "inherit"] }) : null;
const drawn = py && py.status === 0 ? JSON.parse(readFileSync(".og-cache/list.json", "utf8")) : [];
const ogOf = (id) => {
  const hit = drawn.find((x) => x.id === id);
  return hit ? `${ROOT_URL}og/${id}.jpg?v=${hit.og}` : null;
};
if (!drawn.length) console.warn("共有カードは描きませんでした（書体かPythonがない）");

const siteImage = ogOf("default") || `${ROOT_URL}og/default.jpg`;
// トップと各画面
writeFileSync(join(dist, "index.html"), page({ title: SITE_TITLE, desc: SITE_DESC, url: ROOT_URL, image: siteImage }));
const routes = { ledger: "台帳", party: "合同照会", missions: "任務依頼票", card: "紹介カード", map: "作戦図", scenario: "作戦立案", scenarios: "公開シナリオ", reiken: "霊剣台帳", import: "シートを取り込む", login: "ログイン", me: "マイページ", claim: "旧サイトからの引き継ぎ", terms: "利用規約", privacy: "プライバシーポリシー", edit: "シートの編集", sheet: "シート", CharacterSheet: "シート", KaiSheet: "シート" };
for (const [path, name] of Object.entries(routes)) {
  write(path, page({ title: `${name}｜人物照会DB`, desc: SITE_DESC, url: `${ROOT_URL}${path}/`, image: siteImage }));
}
// 公開シートごと
for (const e of items.filter((x) => x.id !== "default")) {
  const desc = [e.label.replace("台帳", ""), e.line1, e.line2].filter(Boolean).join("｜") + "｜タクティカル祓魔師TRPG 非公式キャラクターシート";
  write(`s/${e.id}`, page({ title: `${e.name}｜人物照会DB`, desc, url: `${ROOT_URL}s/${e.id}/`, image: ogOf(e.id) || siteImage, type: "profile" }));
}
// 非公開シートや新しいシート（次の作り直しまで）の /s/<id>/ は 404.html が受け持つ
writeFileSync(join(dist, "404.html"), page({ title: SITE_TITLE, desc: SITE_DESC, url: ROOT_URL, image: siteImage }));
console.log(`prerender: ${items.length - 1} sheets, ${Object.keys(routes).length} routes`);
