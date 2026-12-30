// シナリオを載せたページ（TALTO・pixivなど）のURLから、サイトの名前を出す
const SITES = [
  [/(^|\.)talto\.cc$/, "TALTO"], [/(^|\.)pixiv\.net$/, "pixiv"], [/(^|\.)booth\.pm$/, "BOOTH"], [/(^|\.)note\.com$/, "note"],
  [/(^|\.)fusetter\.com$/, "ふせったー"], [/(^|\.)privatter\.net$/, "Privatter"], [/(^|\.)(x|twitter)\.com$/, "X"], [/(^|\.)docs\.google\.com$/, "Googleドキュメント"],
];
export const urlOk = (u) => /^https?:\/\/[^\s<>"]+$/.test(String(u || "").trim()) && String(u).trim().length <= 300;
export function siteOf(u) {
  try { const h = new URL(u).hostname; return SITES.find(([re]) => re.test(h))?.[1] || h.replace(/^www\./, ""); } catch { return ""; }
}

// 別形態リンクに入れられるのは、このサイトのシートのURLだけ（新しい /s/<id>/ と、旧サイトの ?id=…）
export const isSiteSheetUrl = (u) => /^https?:\/\/(www\.)?(env-zingidb\.jp|seto-0221\.github\.io)\/\S*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[?&]id=[0-9a-f]{24})/i.test(String(u || "").trim());
// 別形態リンク → 行き先。このサイトのシートだけ（ほかのサイトのURLは出さない）
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
export function altTarget(url, items) {
  const u = String(url || "").trim();
  if (!u) return null;
  const ours = /^\/|^https?:\/\/(www\.)?(env-zingidb\.jp|seto-0221\.github\.io)\//i.test(u);
  if (ours) {
    const id = u.match(UUID)?.[0];
    if (id) return { to: `/s/${id}/`, internal: true };
    const legacy = u.match(/[?&]id=([0-9a-f]{24})\b/i)?.[1];
    const hit = legacy && items?.find((z) => z.r.legacy_id === legacy);
    return { to: hit ? `/s/${hit.r.id}/` : u.replace(/^https?:\/\/[^/]+/i, ""), internal: true };
  }
  return null;
}
