// 進行モード：セッション中にGMが読む画面。入力欄を消し、読み上げる文を大きく、判定の結果は押して開く
import { useEffect, useState } from "react";
import { PHASES, chapterNo, chapterLabel } from "@/lib/scenario/model";
import { para, statLines, isBlank } from "@/lib/scenario/export";
import { useImageUrl } from "@/lib/scenario/images";
import { FlowView, RelChart } from "@/components/scenario/Diagrams";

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

// 章以外のページ（概要・背景・登場人物・エネミー・相関図・プランニング・報酬・分岐図）
function Page({ s, view, go }) {
  const npcs = s.npcs.filter((n) => n.name), ens = s.enemies.filter((e) => e.name);
  const m = s.meta || {};
  if (view === "background") return <><h1 className="pl-h">シナリオ背景</h1>{has(s.background) ? <Rich t={s.background} className="pl-gmtext" /> : <p className="pl-hint">まだ書かれていません。</p>}</>;
  if (view === "npcs") return <><h1 className="pl-h">登場人物</h1>{npcs.length ? <ul className="pl-npcs">{npcs.map((n) => <li key={n.id}><b>{n.name}</b>{n.ruby && <small>{n.ruby}</small>}{has(n.role) && <span>{n.role}</span>}{has(n.text) && <span>{n.text}</span>}</li>)}</ul> : <p className="pl-hint">まだいません。</p>}</>;
  if (view === "enemies") return <><h1 className="pl-h">エネミー</h1>{ens.length ? ens.map((e) => (
    <section key={e.id} className="pl-en">
      <h2 className="pl-s">{e.name}{e.grade && <small>{e.grade}</small>}</h2>
      <p className="pl-st num">{statLines(e).map((l, i) => <span key={i}>{l}</span>)}</p>
      {[...(e.attacks || []), ...(e.specials || [])].filter((a) => has(a.name) || has(a.text)).map((a) => <p key={a.id} className="pl-ab">{has(a.name) && <b>【{a.name}】</b>}{a.text}</p>)}
      {has(e.behavior) && <Rich t={e.behavior} className="pl-gmtext" />}
    </section>)) : <p className="pl-hint">まだいません。</p>}</>;
  if (view === "plot") {
    const p = s.plot || {};
    const people = [{ id: "PC", name: "PC" }, ...npcs, ...ens];
    const nameOf = (id) => people.find((x) => x.id === id)?.name || "";
    const rels = (p.rels || []).filter((r) => r.a && r.b && r.a !== r.b && nameOf(r.a) && nameOf(r.b));
    return <>
      <h1 className="pl-h">テーマ・プロット・相関図</h1>
      {has(p.theme) && <><h2 className="pl-s">テーマ</h2><Rich t={p.theme} className="pl-gmtext" /></>}
      {has(p.goal) && <><h2 className="pl-s">PLに持ち帰ってほしいもの</h2><Rich t={p.goal} className="pl-gmtext" /></>}
      {(p.beats || []).some((b) => has(b.title) || has(b.text)) && <><h2 className="pl-s">プロット</h2><ol className="pl-beats">{p.beats.filter((b) => has(b.title) || has(b.text)).map((b) => <li key={b.id}><b>{b.title}</b>{has(b.text) && <Rich t={b.text} />}</li>)}</ol></>}
      {rels.length > 0 && <><h2 className="pl-s">相関図</h2><RelChart rels={rels} nameOf={nameOf} /><RelList rels={rels} nameOf={nameOf} /></>}
    </>;
  }
  if (view === "planning") {
    const pl = s.planning || { tasks: [] };
    const nm = (id) => pl.tasks.find((t) => t.id === id)?.name || "";
    return <>
      <h1 className="pl-h">プランニングフェイズ</h1>
      <p className="pl-gmtext">リミット <b className="num">{pl.limit}</b> ターン</p>
      {pl.tasks.length ? <div className="pl-tbl"><table><thead><tr><th>タスク</th><th>難易度</th><th>必要成功</th><th>前提</th><th>報酬・効果</th></tr></thead>
        <tbody>{pl.tasks.map((t) => <tr key={t.id}><td><b>{t.name || "（名前なし）"}</b></td><td className="num">{t.diff}</td><td className="num">{t.need}</td><td>{nm(t.pre) || "—"}</td><td dangerouslySetInnerHTML={{ __html: para(t.reward) }} /></tr>)}</tbody></table></div> : <p className="pl-hint">タスクがありません。</p>}
    </>;
  }
  if (view === "rewards") {
    const r = s.rewards || {};
    return <>
      <h1 className="pl-h">報酬・評価</h1>
      {(r.items || []).length > 0 && <div className="pl-tbl"><table><thead><tr><th>項目</th><th>予算</th><th>内容</th></tr></thead><tbody>{r.items.map((t) => <tr key={t.id}><td><b>{t.label}</b></td><td className="num">{t.budget}</td><td dangerouslySetInnerHTML={{ __html: para(t.text) }} /></tr>)}</tbody></table></div>}
      {has(r.leisure) && <p className="pl-gmtext">余暇 <b className="num">{r.leisure}</b></p>}
      {(r.grades || []).length > 0 && <><h2 className="pl-s">評価</h2><div className="pl-tbl"><table><thead><tr><th>評価</th><th>条件</th><th>内容</th></tr></thead><tbody>{r.grades.map((g) => <tr key={g.id}><td><b>{g.grade}</b></td><td>{g.cond}</td><td dangerouslySetInnerHTML={{ __html: para(g.text) }} /></tr>)}</tbody></table></div></>}
      {has(r.text) && <Rich t={r.text} className="pl-gmtext" />}
    </>;
  }
  // 概要
  return <>
    <h1 className="pl-h">{s.title}</h1>
    <dl className="pl-meta">{[["PC", m.pcs], ["作成", m.build], ["難易度", m.diff], ["キャラロスト", m.lost], ["サイド", m.side], ["予定時間", m.time]].filter(([, v]) => has(v)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {has(s.trailer) && <><h2 className="pl-s">あらすじ・トレーラー</h2><Rich t={s.trailer} className="pl-desc" /></>}
    {has(s.regulation) && <><h2 className="pl-s">レギュレーション</h2><Rich t={s.regulation} className="pl-gmtext" /></>}
    <p className="pl-hint">←→キーか、下のボタンで前後のページへ移れます。</p>
  </>;
}

function RelList({ rels, nameOf }) {
  return <ul className="pl-rels">{rels.map((r) => <li key={r.id}><b>{nameOf(r.a)}</b><span aria-label="から">→</span><b>{nameOf(r.b)}</b>{has(r.label) && <em>{r.label}</em>}</li>)}</ul>;
}

export default function PlayView({ s, view, setView }) {
  // 読む順番：概要 → 背景 → 登場人物 → エネミー → 相関図 → 章（ブリーフィングの後にプランニング）→ 報酬
  const pl = s.plot || {};
  const hasPlot = [pl.theme, pl.goal].some(has) || (pl.beats || []).length || (pl.rels || []).length;
  const pages = [["meta", "概要"], ["background", "シナリオ背景"], ["npcs", "登場人物"], ["enemies", "エネミー"], ...(hasPlot ? [["plot", "テーマ・プロット・相関図"]] : [])];
  for (const p of PHASES) {
    for (const c of s.chapters.filter((x) => x.phase === p.key)) pages.push([c.id, chapterLabel(s, c)]);
    if (p.key === "briefing" && s.meta.spotPlanning) pages.push(["planning", "プランニングフェイズ"]);
  }
  pages.push(["rewards", "報酬・評価"]);
  const known = pages.findIndex(([k]) => k === view);
  const i = known < 0 ? 0 : known;
  const go = (id) => { setView(id); window.scrollTo({ top: 0 }); };
  useEffect(() => {
    const k = (e) => {
      if (e.target.closest?.("input,textarea,select")) return;
      if (e.key === "ArrowRight" && pages[i + 1]) go(pages[i + 1][0]);
      if (e.key === "ArrowLeft" && i > 0) go(pages[i - 1][0]);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const ch = s.chapters.find((c) => c.id === view);
  const nav = (
    <nav className="pl-nav" aria-label="前後のページ">
      {i > 0 ? <button type="button" onClick={() => go(pages[i - 1][0])}><small>前へ</small>{pages[i - 1][1]}</button> : <span />}
      {pages[i + 1] && <button type="button" className="next" onClick={() => go(pages[i + 1][0])}><small>次へ</small>{pages[i + 1][1]}</button>}
    </nav>
  );
  if (view === "flow") return <article className="pl pl-wide"><FlowView s={s} setView={go} />{nav}</article>;
  if (!ch) return <article className="pl" key={view}><Page s={s} view={view} go={go} />{nav}</article>;
  const phase = PHASES.find((p) => p.key === ch.phase);
  const blocks = ch.blocks.filter((b) => !isBlank(b));
  return (
    <article className="pl" key={ch.id}>
      <p className="pl-ph">{phase.no}. {phase.n}</p>
      <h1 className="pl-h"><span className="num">{chapterNo(s, ch)}</span>{ch.title || "無題の章"}</h1>
      {blocks.length ? blocks.map((b) => <Block key={b.id} s={s} b={b} go={go} />) : <p className="pl-hint">この章にはまだ何も書かれていません。</p>}
      {nav}
    </article>
  );
}
