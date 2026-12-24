// 文の中の URL を押せるリンクにする（引用元・出典など）。ほかの文字はそのまま
const URL_RE = /(https?:\/\/[^\s　、。，）」』】<>"]+)/g;

export default function Linkify({ children }) {
  const s = String(children ?? "");
  const parts = s.split(URL_RE);
  if (parts.length === 1) return s;
  return parts.map((p, i) => (i % 2
    ? <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="ulink">{p}</a>
    : p));
}
