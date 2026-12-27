// シナリオを載せたページ（TALTO・pixivなど）のURLから、サイトの名前を出す
const SITES = [
  [/(^|\.)talto\.cc$/, "TALTO"], [/(^|\.)pixiv\.net$/, "pixiv"], [/(^|\.)booth\.pm$/, "BOOTH"], [/(^|\.)note\.com$/, "note"],
  [/(^|\.)fusetter\.com$/, "ふせったー"], [/(^|\.)privatter\.net$/, "Privatter"], [/(^|\.)(x|twitter)\.com$/, "X"], [/(^|\.)docs\.google\.com$/, "Googleドキュメント"],
];
export const urlOk = (u) => /^https?:\/\/[^\s<>"]+$/.test(String(u || "").trim()) && String(u).trim().length <= 300;
export function siteOf(u) {
  try { const h = new URL(u).hostname; return SITES.find(([re]) => re.test(h))?.[1] || h.replace(/^www\./, ""); } catch { return ""; }
}
