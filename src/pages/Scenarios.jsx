// 公開シナリオ：一覧（一覧に載せたもの）と、1本を読む画面（?id=）
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import V2Frame from "@/components/V2Frame";
import V2Loading from "@/components/V2Loading";
import { useSession } from "@/lib/session";
import { listPublic, getPublic, publicPath } from "@/lib/scenario/publish";
import { PHASES, chapterLabel } from "@/lib/scenario/model";
import PlayView from "@/components/scenario/Play";
import "@/components/scenario/scenario.css";

const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };

function List() {
  const [rows, setRows] = useState(null);
  useEffect(() => { listPublic().then(setRows, () => { setRows([]); toast.error("一覧を読めませんでした"); }); }, []);
  return (
    <div className="wrap sc-list">
      <h1>公開シナリオ</h1>
      <p className="sc-lead">作戦立案で書かれ、作者が一覧に載せたタクティカル祓魔師TRPGのシナリオです。内容の責任は各作者にあります。</p>
      {!rows ? <V2Loading msg="照会しています" /> : !rows.length ? <p className="sc-note">まだ一覧に載っているシナリオはありません。</p> : (
        <ul className="scp-list">{rows.map((r) => (
          <li key={r.id}>
            <Link to={publicPath(r.id)} className="scp-card">
              <span className="scp-th">{r.thumb_url ? <img src={r.thumb_url} alt="" loading="lazy" /> : <i>NO IMAGE</i>}</span>
              <span className="scp-tx"><b>{r.title}</b><small>{r.author ? `${r.author}　` : ""}<span className="num">{ymd(r.updated_at)}</span></small>{r.summary && <span className="scp-sum">{r.summary}</span>}</span>
            </Link>
          </li>
        ))}</ul>
      )}
      <p className="sc-note">シナリオを書いて公開するときは<Link to="/scenario" className="ulink">作戦立案</Link>から。</p>
    </div>
  );
}

function Reader({ id }) {
  const [r, setR] = useState(undefined);
  const [view, setView] = useState("meta");
  useEffect(() => { getPublic(id).then(setR, () => setR(null)); }, [id]);
  useEffect(() => { if (r?.title) { const p = document.title; document.title = `${r.title}｜公開シナリオ｜人物照会DB`; return () => { document.title = p; }; } }, [r?.title]);
  const s = r?.s;
  const pages = useMemo(() => {
    if (!s) return [];
    const out = [["meta", "概要"], ["background", "シナリオ背景"], ["npcs", "登場人物"], ["enemies", "エネミー"]];
    for (const p of PHASES) {
      for (const c of s.chapters.filter((x) => x.phase === p.key)) out.push([c.id, chapterLabel(s, c)]);
      if (p.key === "briefing" && s.meta.spotPlanning) out.push(["planning", "プランニングフェイズ"]);
    }
    out.push(["rewards", "報酬・評価"], ["flow", "分岐図"]);
    return out;
  }, [s]);
  if (r === undefined) return <V2Loading msg="照会しています" />;
  if (!r) return <div className="wrap sc-list"><h1>シナリオが見つかりません</h1><p className="sc-note">取り下げられたか、URLが違います。</p><Link className="btn press" to="/scenarios">公開シナリオの一覧へ</Link></div>;
  const copy = async () => { try { await navigator.clipboard.writeText(location.href); toast.success("URLをコピーしました"); } catch { toast.error("コピーできませんでした"); } };
  return (
    <div className="wrap scp-read">
      <div className="scp-top">
        <Link to="/scenarios" className="sc-back">← 公開シナリオ</Link>
        <p><b>{r.title}</b>{r.author && <small>作：{r.author}</small>}<small className="num">更新 {ymd(r.updated_at)}</small></p>
        <button type="button" className="btn press" onClick={copy}>URLをコピー</button>
      </div>
      <select className="sc-jump scp-jump" aria-label="ページを選ぶ" value={view} onChange={(e) => setView(e.target.value)}>{pages.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
      <div className="scp-body">
        <nav className="scp-toc" aria-label="目次">{pages.map(([k, n]) => <button key={k} type="button" className={view === k ? "on" : ""} onClick={() => { setView(k); window.scrollTo({ top: 0 }); }}>{n}</button>)}</nav>
        <main className="scp-main"><PlayView s={s} view={view} setView={setView} /></main>
      </div>
    </div>
  );
}

export default function Scenarios() {
  const { user } = useSession();
  const [sp] = useSearchParams();
  const id = sp.get("id");
  return <V2Frame user={user} active="scenario">{id ? <Reader id={id} /> : <List />}</V2Frame>;
}
