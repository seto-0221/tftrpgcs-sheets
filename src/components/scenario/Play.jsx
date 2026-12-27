// 進行モード：セッション中にGMが読む画面。入力欄を消し、読み上げる文を大きく、判定の結果は押して開く
import { useEffect, useState } from "react";
import { PHASES, chapterNo, chapterLabel } from "@/lib/scenario/model";
import { para, statLines, isBlank } from "@/lib/scenario/export";
import { useImageUrl } from "@/lib/scenario/images";

const Rich = ({ t, as: Tag = "p", className }) => <Tag className={className} dangerouslySetInnerHTML={{ __html: para(t) }} />;
const has = (x) => String(x || "").trim() !== "";

function PlayImage({ b }) {
  const url = useImageUrl(b);
  if (!url) return null;
  return <figure className="pl-img"><img src={url} alt={b.text || ""} referrerPolicy="no-referrer" />{has(b.text) && <figcaption>{b.text}</figcaption>}</figure>;
}

// 押して開く欄。章を移ると閉じる
function Reveal({ label, tone, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`pl-rv ${tone || ""}${open ? " open" : ""}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{label}<span aria-hidden="true">{open ? "閉じる" : "開く"}</span></button>
      {open && <div className="pl-rvb">{children}</div>}
    </div>
  );
}

function Block({ s, b, go }) {
  const who = s.npcs.find((n) => n.id === b.speaker)?.name || b.speaker?.trim() || "";
  switch (b.t) {
    case "desc": return <Rich t={b.text} className="pl-desc" />;
    case "line": return <div className="pl-line">{who && <b>{who}</b>}<Rich t={/^「[\s\S]*」$/.test(b.text.trim()) ? b.text : `「${b.text.trim()}」`} /></div>;
    case "note": return <div className="pl-gm pl-note"><span>解説</span><Rich t={b.text} /></div>;
    case "proc": return <div className="pl-gm"><span>処理</span><Rich t={b.text} /></div>;
    case "memo": return <div className="pl-gm pl-memo"><span>GMメモ</span><Rich t={b.text} /></div>;
    case "goal": return <p className="pl-goal"><span>作戦目標</span>{b.text}</p>;
    case "trigger": return <div className="pl-trig"><p>※{b.when || "（条件）"}</p><Rich t={b.text} /></div>;
    case "check": return (
      <div className="pl-chk">
        <p className="pl-chkh"><b>【{b.stat}】判定</b><span className="num">{b.diff}</span></p>
        <div className="pl-chkr">
          {has(b.text) && <Reveal label="成功" tone="ok"><Rich t={b.text} /></Reveal>}
          {has(b.fail) && <Reveal label="失敗" tone="ng"><Rich t={b.fail} /></Reveal>}
        </div>
      </div>
    );
    case "info": return <Reveal label={`情報${has(b.cond) ? `：${b.cond}` : ""}`}><Rich t={b.text} /></Reveal>;
    case "branch": return (
      <div className="pl-br"><span>分岐</span>{(b.opts || []).filter((o) => has(o.label) || o.to).map((o) => {
        const to = s.chapters.find((c) => c.id === o.to);
        return <button key={o.id} type="button" disabled={!to} onClick={() => to && go(to.id)}><b>{o.label || "（条件）"}</b><small>{to ? `→ ${chapterLabel(s, to)}` : "行き先なし"}</small></button>;
      })}</div>
    );
    case "image": return <PlayImage b={b} />;
    case "doc": return <Reveal label={`資料：${b.title || "（名前なし）"}`}><Rich t={b.text} className="pl-docb" /></Reveal>;
    case "ending": return <div className="pl-end"><p><b>{b.title || "エンディング"}</b>{has(b.cond) && <small>{b.cond}</small>}</p><Rich t={b.text} className="pl-desc" /></div>;
    case "timeline": return <dl className="pl-tl">{(b.rows || []).filter((r) => has(r.when) || has(r.what)).map((r) => <div key={r.id}><dt>{r.when}</dt><dd dangerouslySetInnerHTML={{ __html: para(r.what) }} /></div>)}</dl>;
    case "table": return (
      <div className="pl-tbl">{has(b.text) && <p>{b.text}</p>}
        <table><thead><tr>{(b.cols || []).map((c, j) => <th key={j}>{c}</th>)}</tr></thead>
          <tbody>{(b.rows || []).map((r, i) => <tr key={i}>{(b.cols || []).map((_, j) => <td key={j} dangerouslySetInnerHTML={{ __html: para(r[j]) }} />)}</tr>)}</tbody></table>
      </div>
    );
    default: return null;
  }
}

function Overview({ s }) {
  const ens = s.enemies.filter((e) => e.name);
  const npcs = s.npcs.filter((n) => n.name);
  return (
    <article className="pl">
      <h1 className="pl-h">{s.title}</h1>
      {has(s.background) && <><h2 className="pl-s">シナリオ背景（GM向け）</h2><Rich t={s.background} className="pl-gmtext" /></>}
      {npcs.length > 0 && <><h2 className="pl-s">登場人物</h2><ul className="pl-npcs">{npcs.map((n) => <li key={n.id}><b>{n.name}</b>{n.ruby && <small>{n.ruby}</small>}{has(n.role) && <span>{n.role}</span>}</li>)}</ul></>}
      {ens.length > 0 && <><h2 className="pl-s">エネミー</h2>{ens.map((e) => (
        <Reveal key={e.id} label={`${e.name}${e.grade ? `　${e.grade}` : ""}`}>
          <p className="pl-st num">{statLines(e).map((l, i) => <span key={i}>{l}</span>)}</p>
          {[...(e.attacks || []), ...(e.specials || [])].filter((a) => has(a.name) || has(a.text)).map((a) => <p key={a.id} className="pl-ab">{has(a.name) && <b>【{a.name}】</b>}{a.text}</p>)}
          {has(e.behavior) && <Rich t={e.behavior} className="pl-gmtext" />}
        </Reveal>
      ))}</>}
      <p className="pl-hint">左の目次（スマホは上の選択）から章を開きます。←→キーで前後の章へ移れます。</p>
    </article>
  );
}

export default function PlayView({ s, view, setView }) {
  const order = PHASES.flatMap((p) => s.chapters.filter((c) => c.phase === p.key));
  const i = order.findIndex((c) => c.id === view);
  const ch = order[i];
  const go = (id) => { setView(id); window.scrollTo({ top: 0 }); };
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest?.("input,textarea,select")) return;
      if (e.key === "ArrowRight" && order[i + 1]) go(order[i + 1].id);
      if (e.key === "ArrowLeft" && i > 0) go(order[i - 1].id);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  if (!ch) return <Overview s={s} />;
  const phase = PHASES.find((p) => p.key === ch.phase);
  const blocks = ch.blocks.filter((b) => !isBlank(b));
  return (
    <article className="pl" key={ch.id}>
      <p className="pl-ph">{phase.no}. {phase.n}</p>
      <h1 className="pl-h"><span className="num">{chapterNo(s, ch)}</span>{ch.title || "無題の章"}</h1>
      {blocks.length ? blocks.map((b) => <Block key={b.id} s={s} b={b} go={go} />) : <p className="pl-hint">この章にはまだ何も書かれていません。</p>}
      <nav className="pl-nav" aria-label="前後の章">
        {i > 0 ? <button type="button" onClick={() => go(order[i - 1].id)}><small>前の章</small>{chapterLabel(s, order[i - 1])}</button> : <span />}
        {order[i + 1] && <button type="button" className="next" onClick={() => go(order[i + 1].id)}><small>次の章</small>{chapterLabel(s, order[i + 1])}</button>}
      </nav>
    </article>
  );
}
