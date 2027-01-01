import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import V2Frame from "@/components/V2Frame";
import ClaimLegacy from "@/components/ClaimLegacy";
import V2Row from "@/components/V2Row";
import Notices from "@/components/Notices";
import { basicSupply } from "@/lib/initialData";
import V2SelBar from "@/components/V2SelBar";
import useSheets from "@/components/useSheets";
import { LEDGERS, inLedger, pad, createSheet, ledgerRows, countOf } from "@/lib/sheets";
import { toast } from "sonner";
import { useSelection } from "@/lib/koma";

const SCOPES = ["all", "exorcist", "criminal", "kai"];

// 人物照会DB v2 ホーム
export default function V2() {
  const { data, reload } = useSheets();
  const [claimHidden, setClaimHidden] = useState(() => { try { return localStorage.getItem("claim-hidden") === "1"; } catch { return false; } });
  const hideClaim = () => { setClaimHidden(true); try { localStorage.setItem("claim-hidden", "1"); } catch { /* 保存できなくても閉じる */ } };
  const nav = useNavigate();
  const loc = useLocation();
  const sel = useSelection();
  const [q, setQ] = useState("");
  const [scope, setScope] = useState("all");
  useEffect(() => {
    if (data && loc.hash === "#mine") document.getElementById("mine")?.scrollIntoView();
  }, [data, loc.hash]);
  const [busy, setBusy] = useState(false);
  // 新規作成：下書き（非公開）を作って、すぐ編集画面へ
  const create = async (t) => {
    // ログインしていなければ、ログイン後にこの作成の続きから戻ってくる
    if (!data?.user) return nav(`/login?next=${encodeURIComponent(`/?create=${t}`)}`);
    setBusy(true);
    const base = t === "kaii"
      ? { name: "名称未設定の界異", evasion_type: "なし", supply_equipment: [], background_sections: [{ content: "", is_public: true }] }
      : { name: "名称未設定", build_method: "スクラッチビルド方式", background_sections: [{ content: "", is_public: true }],
          supply_equipment: basicSupply() };
    try {
      const c = await createSheet(t, { ...base, is_public: false });
      nav(`/edit?type=${t}&id=${c.r.id}`);
    } catch {
      toast.error("作れませんでした。もう一度試してください");
      setBusy(false);
    }
  };
  // ログインから戻ってきたとき（/?create=human）、作成を続ける。住所からは消して、再読み込みで二重に作らない
  const resumed = useRef(false);
  useEffect(() => {
    const t = new URLSearchParams(loc.search).get("create");
    if (!data || resumed.current || !["human", "kaii"].includes(t)) return;
    resumed.current = true;
    nav("/", { replace: true });
    if (data.user) create(t);
  }, [data, loc.search]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (e) => { e.preventDefault(); nav(`/ledger?l=${scope}&q=${encodeURIComponent(q)}`); };
  const items = data?.items ?? [];
  const rowsAll = ledgerRows(data); // 台帳と同じ数え方（非公開も含む）
  // 自分のシート：台帳の下。多いときはホームでは新しい順に6件まで
  const MAX = 6;
  const mine = (
    <section className="sec" id="mine">
      <h2>自分のシート{data?.user && data.mine.length > 0 && <small className="num">{data.mine.length}</small>}</h2>
      {!data ? <p className="lead">読み込み中…</p>
        : !data.user ? <p className="lead">ログインすると、非公開のものも含めて自分のシートがここに並びます。</p>
        : data.mine.length === 0 ? <p className="lead">まだシートがありません。上の「新規作成」から作れます。</p>
        : <>
            <ul className="list narrow">{data.mine.slice(0, MAX).map((x) => <V2Row key={x.key} x={x} checked={sel.includes(x.key)} />)}</ul>
            {data.mine.length > MAX && <Link className="mall press" to="/me">マイページですべて見る（ほか{data.mine.length - MAX}件）</Link>}
          </>}
    </section>
  );
  return (
    <V2Frame user={data?.user}>
      <section className="hero xs"><div className="wrap">
        <h1>人物照会DB</h1>
        <p className="en">PERSONNEL INQUIRY DATABASE</p>
        <p className="what">本照会DBは『タクティカル祓魔師TRPG』の非公式キャラクターシート作成・照会システムである。</p>
        <form className="q" role="search" onSubmit={go}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="氏名・所属・タグ" aria-label="照会する語句" autoComplete="off" />
          <button className="press" type="submit">照会</button>
        </form>
        <div className="scope" role="radiogroup" aria-label="照会する台帳">
          {SCOPES.map((s) => (
            <label key={s}><input type="radio" name="scope" checked={scope === s} onChange={() => setScope(s)} />{LEDGERS[s].n}</label>
          ))}
        </div>
      </div></section>
      <div className="wrap">
        {data?.user && !claimHidden && !data.mine.some((x) => x.r.legacy_id) && (
          <section className="sec notice">
            <p className="tag">旧サイトをお使いだった方へ</p>
            <h2>旧サイトのシートを引き継ぐ</h2>
            <ClaimLegacy onDone={reload} />
            <button type="button" className="close press" onClick={hideClaim}>旧サイトは使っていなかったので、この案内を閉じる</button>
          </section>
        )}
        <div className="hgrid">
          <div className="hmain">
            <section className="sec mk">
              <h2>シートをつくる</h2>
              <p className="lead">新しく作るか、ココフォリアのコマや保存したJSONから取り込めます。</p>
              <div className="two">
                <button type="button" className="btn fill press" onClick={() => create("human")} disabled={busy}>人物を新規作成</button>
                <button type="button" className="btn fill press" onClick={() => create("kaii")} disabled={busy}>界異を新規作成</button>
                <Link className="btn press" to="/import">JSON・コマから取り込む</Link>
              </div>
            </section>
            <section className="sec ledg">
              <h2>台帳</h2>
              <p className="lead">公開されているシートを台帳ごとに照会できます。</p>
              <div className="led">
                {SCOPES.slice(1).map((l) => (
                  <Link key={l} className="press" to={`/ledger?l=${l}`}>
                    <span className="nm"><span>[ </span>{LEDGERS[l].n}台帳<span> ]</span></span>
                    <span className="ds">{LEDGERS[l].d}</span>
                    <span className="ct"><b className="num">{data ? pad(inLedger(rowsAll, l).length) : "---"}</b><small>件</small>{data && <small className="brk">うち非公開 {countOf(inLedger(rowsAll, l)).priv}</small>}</span>
                  </Link>
                ))}
                <Link className="press" to="/reiken">
                  <span className="nm"><span>[ </span>霊剣台帳<span> ]</span></span>
                  <span className="ds">八雲大社の祓魔師が持つ霊剣（Ex-16）。作った霊剣は人物シートで選べます</span>
                  <span className="ct"><b className="num">{data ? pad((data.reiken || []).filter((x) => x.r.is_public || x.r.owner_id === data.user?.id).length) : "---"}</b><small>振</small></span>
                </Link>
              </div>
            </section>
            {mine}
          </div>
          <aside className="hside"><Notices /></aside>
        </div>
      </div>
      <V2SelBar items={items} />
    </V2Frame>
  );
}
