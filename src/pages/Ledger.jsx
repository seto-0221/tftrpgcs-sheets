import { useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import V2Frame from "@/components/V2Frame";
import V2Row from "@/components/V2Row";
import V2SelBar from "@/components/V2SelBar";
import useSheets from "@/components/useSheets";
import { LEDGERS, CLASSES, inLedger, matches, clsOf, pad } from "@/lib/sheets";
import { selection, useSelection } from "@/lib/koma";

// 人物照会DB v2 台帳（祓魔師／呪詛犯罪者／界異／全台帳）
export default function V2Ledger() {
  const [sp, setSp] = useSearchParams();
  const l = LEDGERS[sp.get("l")] ? sp.get("l") : "exorcist";
  const { data } = useSheets();
  const sel = useSelection();
  const [q, setQ] = useState(sp.get("q") || "");
  const [cls, setCls] = useState(new Set(CLASSES));
  const items = data?.items ?? [];
  const all = useMemo(() => inLedger(items, l), [items, l]);
  const rows = all.filter((x) => matches(x, q) && (l !== "exorcist" || cls.has(clsOf(x.r))));
  const toggleCls = (c) => setCls((s) => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n; });
  const submit = (e) => { e.preventDefault(); setSp({ l, q }, { replace: true }); };
  return (
    <V2Frame user={data?.user} active="ledger">
      <div className="lh"><div className="wrap">
        <nav className="tabs" aria-label="台帳">
          {Object.keys(LEDGERS).map((k) => (
            <Link key={k} to={`/ledger?l=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={k === l ? "on" : ""} aria-current={k === l ? "page" : undefined}>
              {LEDGERS[k].n}<b>{data ? pad(inLedger(items, k).length) : "---"}</b>
            </Link>
          ))}
        </nav>
      </div></div>
      <div className="wrap narrow">
        <div className="cond">
          <form className="q" role="search" onSubmit={submit}>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="氏名・所属・タグで絞る（スペースで複数）" aria-label="台帳内を絞り込む語句" autoComplete="off" />
            <button className="press" type="submit">絞る</button>
          </form>
          {l === "exorcist" && (
            <details>
              <summary>分類で絞り込む</summary>
              <div className="chips">
                {CLASSES.map((c) => (
                  <label key={c}><input type="checkbox" checked={cls.has(c)} onChange={() => toggleCls(c)} />{c}</label>
                ))}
              </div>
            </details>
          )}
        </div>
        <div className="meta">
          <span className="num">{!data ? "照会中…" : rows.length === all.length ? `${pad(all.length)} 件` : `${pad(all.length)} 件中 ${pad(rows.length)} 件`}</span>
          <button type="button" className="press" onClick={() => selection.addAll(rows.map((x) => x.key))} disabled={!rows.length}>表示中をすべて選択</button>
        </div>
        <ul className="list" style={{ marginBottom: 110 }}>
          {data && rows.length === 0 && <li className="empty">条件に合うシートはありません。語句や分類の絞り込みを見直してください。</li>}
          {rows.map((x) => <V2Row key={x.key} x={x} no={all.indexOf(x) + 1} total={all.length} checked={sel.includes(x.key)} />)}
        </ul>
      </div>
      <V2SelBar items={items} />
    </V2Frame>
  );
}
