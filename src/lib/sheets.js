// シートの読み書きと台帳の振り分け（Supabase）
import { supabase, siteUrl } from "./supabase";
import { waitSession } from "./session";
import { redact } from "./vis";
import { setReikenCache } from "./reiken";

export const LEDGERS = {
  all: { n: "全台帳", d: "すべての台帳を横断して照会" },
  exorcist: { n: "祓魔師", d: "神祇部・神宮本社・教派連合会ほか、祓魔にあたる人員" },
  criminal: { n: "呪詛犯罪者", d: "呪詛を用いた犯罪の記録がある人物" },
  kai: { n: "界異", d: "幽世から現れた境界異常の記録" },
};
export const CLASSES = ["神祇部", "神宮本社", "教派連合会", "峡人", "魔術師", "その他", "未設定"];

export const ledgerOf = (t, r) => (t === "kaii" ? "kai" : r.classification === "呪詛犯罪者" ? "criminal" : "exorcist");
export const clsOf = (r) => r.classification || "未設定";
export const imgsOf = (r) => (r.avatar_urls?.length ? r.avatar_urls : r.avatar_url ? [r.avatar_url] : []).filter(Boolean);
export const keyOf = (t, id) => `${t}:${id}`;
export const sheetPath = (t, id) => `/s/${id}/`; // 共有にも使う短いURL（公開時に名前と立ち絵のカード付きの頁を作る）
export const sheetUrl = (t, id) => siteUrl(sheetPath(t, id)); // コマの参照先など、外に出すURL
export const tagNames = (tags) => (tags || []).map((t) => (typeof t === "string" ? t : t?.name)).filter(Boolean);
export const pad = (n) => String(n).padStart(3, "0");

// データベースの行 ⇔ 画面で使うシート（旧サイトと同じ項目名）
const META = ["id", "is_public", "owner_id", "created_date", "updated_date", "created_by", "created_by_id", "owner_code", "legacy_id"];
const COLS = "id,kind,owner_id,is_public,name,classification,data,legacy_id,created_at,updated_at";

export function fromRow(row) {
  const t = row.kind;
  const r = {
    ...row.data, id: row.id, name: row.name, is_public: row.is_public, owner_id: row.owner_id,
    classification: t === "human" ? row.classification ?? row.data?.classification ?? "" : undefined,
    created_date: row.created_at, updated_date: row.updated_at, legacy_id: row.legacy_id,
  };
  return { t, r, key: keyOf(t, row.id) };
}

export function toRow(t, r) {
  const data = Object.fromEntries(Object.entries(r).filter(([k, v]) => !META.includes(k) && v !== undefined));
  return {
    kind: t,
    name: (r.name || "").trim() || "名称未設定",
    classification: t === "human" ? r.classification || null : null,
    is_public: !!r.is_public,
    data,
  };
}

let cache = null;
// 読み直しが要ることを、開いている画面に知らせる
const listeners = new Set();
export const onSheetsChanged = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const invalidateSheets = () => { cache = null; listeners.forEach((f) => f()); };

async function fetchAll() {
  const { user } = await waitSession();
  const pub = supabase.from("sheets").select(COLS).eq("is_public", true).order("created_at", { ascending: false });
  const mine = user ? supabase.from("sheets").select(COLS).eq("owner_id", user.id).order("created_at", { ascending: false }) : null;
  const [a, b] = await Promise.all([pub, mine]);
  if (a.error) throw a.error;
  if (b?.error) throw b.error;
  const map = new Map();
  for (const row of [...a.data, ...(b?.data || [])]) { const x = fromRow(row); map.set(x.key, x); }
  // 他人のシートには、見られる部分だけにした view を添える（台帳の表示・検索・出力用）
  const all = [...map.values()].map((x) => (user && x.r.owner_id === user.id ? x : { ...x, view: redact(x.r, { owner: false }) }));
  // 霊剣シートは人物・界異の台帳とは別に持つ（一覧・検索・出力に混ざらないように）
  const items = all.filter((x) => x.t !== "reiken");
  const reiken = all.filter((x) => x.t === "reiken");
  setReikenCache(reiken);
  // 非公開シートは「███」の行だけ（自分のものは除く）
  const { data: hid } = await supabase.rpc("ledger_hidden");
  const own = new Set(items.map((x) => x.r.id));
  const stubs = (hid || []).filter((h) => !own.has(h.id) && h.kind !== "reiken").map((h) => ({
    t: h.kind, key: keyOf(h.kind, h.id), stub: true,
    r: { id: h.id, name: "███", is_public: true, classification: h.kind === "human" ? h.classification || "" : undefined, created_date: h.created_at, tags: [] },
  }));
  return {
    user,
    items,
    stubs,
    mine: user ? items.filter((x) => x.r.owner_id === user.id) : [],
    reiken,
    mineReiken: user ? reiken.filter((x) => x.r.owner_id === user.id) : [],
    isOwner: (r) => !!user && r.owner_id === user.id,
  };
}

export function loadSheets() {
  if (!cache) cache = fetchAll().catch((e) => { cache = null; throw e; });
  return cache;
}

export async function getSheet(id) {
  const { data, error } = await supabase.from("sheets").select(COLS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : null;
}

export async function getByLegacyId(legacyId) {
  const { data } = await supabase.from("sheets").select("id,kind").eq("legacy_id", legacyId).maybeSingle();
  return data;
}

export async function createSheet(t, r) {
  const { user } = await waitSession();
  const { data, error } = await supabase.from("sheets").insert({ ...toRow(t, r), owner_id: user.id }).select(COLS).single();
  if (error) throw error;
  invalidateSheets();
  return fromRow(data);
}

export async function updateSheet(t, id, r) {
  const { error } = await supabase.from("sheets").update(toRow(t, r)).eq("id", id);
  if (error) throw error;
  invalidateSheets();
}

export async function setPublic(id, isPublic) {
  const { error } = await supabase.from("sheets").update({ is_public: isPublic }).eq("id", id);
  if (error) throw error;
  invalidateSheets();
}

export async function deleteSheet(id) {
  const { error } = await supabase.from("sheets").delete().eq("id", id);
  if (error) throw error;
  invalidateSheets();
}

// 台帳に載るもの：公開シート＋非公開シート（他人のものは「███」の行、自分のものはそのまま）
export const inLedger = (items, l) =>
  items.filter((x) => (x.r.is_public || x.ownPriv) && (l === "all" || ledgerOf(x.t, x.r) === l));

// 台帳の全行（新しい順）。他人のシートは見られる部分だけの view で表示する
// 件数と通し番号は、どの画面でもこれを元に数える（非公開も含めた登録数）
const ctime = (x) => new Date(x.r.created_date || 0).getTime();
export function ledgerRows(data) {
  if (!data) return [];
  const items = data.items.map((x) => (x.view ? { ...x, r: x.view, raw: x.r } : x))
    .map((x) => (!x.r.is_public && data.user && (x.raw || x.r).owner_id === data.user.id ? { ...x, ownPriv: true } : x));
  return [...items, ...(data.stubs ?? [])].sort((p, q) => ctime(q) - ctime(p));
}
// 通し番号：古いものから 001。新しいシートが増えても、前のシートの番号は変わらない
export const recNo = (list, x) => { const i = list.indexOf(x); return i < 0 ? 0 : list.length - i; };
// 件数の内訳
export const countOf = (list) => { const priv = list.filter((x) => x.stub || x.ownPriv).length; return { all: list.length, pub: list.length - priv, priv }; };

// スペース区切りのAND検索
export function matches(x, q) {
  const kws = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!kws.length) return true;
  const r = x.r;
  const texts = [r.name, r.name_furigana, r.player_name, r.classification, r.classification_custom, r.affiliation, r.affiliation_custom, r.rank, ...tagNames(r.tags)]
    .filter(Boolean).map((s) => String(s).toLowerCase());
  return kws.every((k) => texts.some((s) => s.includes(k)));
}

// 未記入（null・空欄）か。0 は記入済みの値として扱う
export const blank = (v) => v === null || v === undefined || v === "";
