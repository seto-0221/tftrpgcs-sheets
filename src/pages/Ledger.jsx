import { useState, useMemo, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import V2Frame from "@/components/V2Frame";
import { AB_KEYS, FLAGS, BUDGET_KEYS, parseAb, writeAb, parseFlags, parseBd, writeBd, specMatch } from "@/lib/specFilter";
import V2Row, { StubRow } from "@/components/V2Row";

// 続いている非公開シートは1行にまとめる（存在は伝えつつ、公開シートを埋もれさせない）
const groupStubs = (rows) => rows.reduce((acc, x) => {
  const last = acc[acc.length - 1];
  if (x.stub && last?.stubs) last.stubs.push(x);
  else acc.push(x.stub ? { stubs: [x] } : x);
  return acc;
}, []);
import V2SelBar from "@/components/V2SelBar";
import useSheets from "@/components/useSheets";
import { LEDGERS, CLASSES, inLedger, matches, clsOf, pad, tagNames, ledgerRows, recNo, countOf } from "@/lib/sheets";
import { selection, useSelection } from "@/lib/koma";

// 予算・余暇の範囲（以上〜以下）。打っている途中の値はこの欄に持ち、数として読めたらURLに書く
function RangeRow({ label, value, onChange }) {
  const [lo, setLo] = useState(value?.lo ?? "");
  const [hi, setHi] = useState(value?.hi ?? "");
  const clean = (v) => String(v).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[ー－−]/g, "-").replace(/[^0-9-]/g, "").replace(/(?!^)-/g, "").slice(0, 6);
  const num = (v) => (/^-?\d+$/.test(v) ? Number(v) : null);
  const put = (a, b) => onChange({ lo: num(a), hi: num(b) });
  // 「条件を初期化」などで外から変わったときだけ、欄をURLに合わせる（打ちかけの「-」は残す）
  useEffect(() => { if (num(String(lo)) !== (value?.lo ?? null)) setLo(value?.lo ?? ""); if (num(String(hi)) !== (value?.hi ?? null)) setHi(value?.hi ?? ""); }, [value?.lo, value?.hi]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="bdr">
      <span>{label}</span>
      <input type="text" inputMode="numeric" value={lo} placeholder="下限なし" aria-label={`${label}の下限`} onChange={(e) => { const v = clean(e.target.value); setLo(v); put(v, hi); }} />
      <i aria-hidden="true">〜</i>
      <input type="text" inputMode="numeric" value={hi} placeholder="上限なし" aria-label={`${label}の上限`} onChange={(e) => { const v = clean(e.target.value); setHi(v); put(lo, v); }} />
    </div>
  );
}

const yomi = (x) => x.r.name_furigana || x.r.name || "";
const time = (x, k) => new Date(x.r[k] || 0).getTime();
// 並び順。番号（RECORD）はいつも登録順のまま
const SORTS = {
  reg: { n: "登録順", f: (a) => a },
  new: { n: "新しい順", f: (a) => [...a].reverse() },
  upd: { n: "更新が新しい順", f: (a) => [...a].sort((p, q) => time(q, "updated_date") - time(p, "updated_date")) },
  name: { n: "読み順（ふりがな）", f: (a) => [...a].sort((p, q) => yomi(p).localeCompare(yomi(q), "ja")) },
};

// 人物照会DB v2 台帳（祓魔師／呪詛犯罪者／界異／全台帳）
export default function V2Ledger() {
  const [sp, setSp] = useSearchParams();
  const l = LEDGERS[sp.get("l")] ? sp.get("l") : "exorcist";
  const { data } = useSheets();
  const sel = useSelection();
  const [q, setQ] = useState(sp.get("q") || "");
  const [cls, setCls] = useState(new Set(CLASSES));
  // 他人のシートは見られる部分だけで表示・検索する。非公開シートは「███」の行として登録順に混ぜる
  const withStubs = useMemo(() => ledgerRows(data), [data]);
  const items = useMemo(() => withStubs.filter((x) => !x.stub), [withStubs]);
  const all = useMemo(() => inLedger(withStubs, l), [withStubs, l]);
  const sort = SORTS[sp.get("s")] ? sp.get("s") : "reg";
  const tag = sp.get("t") || "";
  const ab = parseAb(sp.get("ab"));
  const flags = parseFlags(sp.get("f"));
  const bd = parseBd(sp.get("bd"));
  const specOn = Object.keys(ab).length + flags.length + Object.keys(bd).length;
  // この台帳でよく使われているタグ（2件以上・多い順に12個まで）
  const topTags = useMemo(() => {
    const n = new Map();
    for (const x of all) for (const t of new Set(tagNames(x.r.tags))) n.set(t, (n.get(t) || 0) + 1);
    return [...n].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [all]);
  const rows = SORTS[sort].f(all.filter((x) => (x.stub ? !q && !tag && !specOn : matches(x, q) && (!tag || tagNames(x.r.tags).includes(tag)) && specMatch(x, ab, flags, bd)) && (l !== "exorcist" || cls.has(clsOf(x.raw || x.r)))));
  const setParam = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); };
  const toggleCls = (c) => setCls((s) => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n; });
  const submit = (e) => { e.preventDefault(); setParam("q", q); };
  // 絞り込みを1つでもかけているか。かけていれば「条件を初期化」を出す
  const filtered = !!q || !!tag || specOn > 0 || (l === "exorcist" && cls.size !== CLASSES.length);
  const reset = () => {
    setQ(""); setCls(new Set(CLASSES));
    const n = new URLSearchParams(sp); n.delete("q"); n.delete("t"); n.delete("ab"); n.delete("f"); n.delete("bd"); setSp(n, { replace: true });
  };
  return (
    <V2Frame user={data?.user} active="ledger">
      <div className="lh"><div className="wrap">
        <nav className="tabs" aria-label="台帳">
          {Object.keys(LEDGERS).map((k) => (
            <Link key={k} to={`/ledger?l=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={k === l ? "on" : ""} aria-current={k === l ? "page" : undefined}>
              {LEDGERS[k].n}<b>{data ? pad(inLedger(withStubs, k).length) : "---"}</b>
            </Link>
          ))}
          <Link to="/reiken">霊剣<b>{data ? pad((data.reiken || []).filter((x) => x.r.is_public || x.r.owner_id === data.user?.id).length) : "---"}</b></Link>
        </nav>
      </div></div>
      <div className="wrap ledw">
        <div className="cond">
          <form className="q" role="search" onSubmit={submit}>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="氏名・所属・タグ" aria-label="台帳内を絞り込む語句" aria-describedby="qhelp" autoComplete="off" />
            <button className="press" type="submit">絞る</button>
          </form>
          <p className="qhelp" id="qhelp">スペースで区切ると、すべての語を含むシートに絞ります。</p>
          <label className="sortby"><span>並び順</span>
            <select value={sort} onChange={(e) => setParam("s", e.target.value === "reg" ? "" : e.target.value)}>
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}
            </select>
          </label>
          {topTags.length > 0 && (
            <div className="tagw"><div className="tagf" role="group" aria-label="タグで絞り込む">
              {topTags.map(([t, c]) => (
                <button key={t} type="button" className={`press${tag === t ? " on" : ""}`} aria-pressed={tag === t} onClick={() => setParam("t", tag === t ? "" : t)}>
                  {t}<small className="num">{c}</small>
                </button>
              ))}
            </div></div>
          )}
          {l !== "kai" && (
            <details className="spf" open={specOn > 0 || undefined}>
              <summary>能力値・予算・特徴で絞り込む{specOn > 0 && <b className="num">{specOn}</b>}</summary>
              <div className="abf">
                {AB_KEYS.map(([a, k]) => (
                  <label key={k}><span>{a}</span>
                    <select value={ab[k] || ""} onChange={(e) => setParam("ab", writeAb({ ...ab, [k]: Number(e.target.value) || 0 }))}>
                      <option value="">指定なし</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>{n}以上</option>)}
                    </select>
                  </label>
                ))}
              </div>
              <div className="bdf" role="group" aria-label="予算・余暇の範囲">
                {BUDGET_KEYS.map(([k, n]) => <RangeRow key={k} label={n} value={bd[k]} onChange={(v) => setParam("bd", writeBd({ ...bd, [k]: v }))} />)}
              </div>
              <div className="chips">
                {FLAGS.map(([k, n]) => (
                  <label key={k}><input type="checkbox" checked={flags.includes(k)} onChange={() => setParam("f", (flags.includes(k) ? flags.filter((x) => x !== k) : [...flags, k]).join(","))} />{n}</label>
                ))}
              </div>
              <p className="qhelp">能力値は補正込みの値です。獲得は任務歴の合計、残りは獲得から成長の履歴に書いた消費を引いた値です。任務歴や予算・余暇を公開していないシートは、範囲を指定すると外れます。条件をかけると人物だけに絞ります。</p>
            </details>
          )}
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
          <span className="cnt">{!data ? "照会中…" : <>{filtered && <>該当 <b className="num">{pad(rows.filter((x) => !x.stub).length)}</b> 件／</>}登録 {filtered ? <span className="num">{pad(all.length)}</span> : <b className="num">{pad(all.length)}</b>} 件<small className="brk">（公開 <span className="num">{countOf(all).pub}</span>・非公開 <span className="num">{countOf(all).priv}</span>）</small></>}</span>
          {filtered && <button type="button" className="press" onClick={reset}>条件を初期化</button>}
          <button type="button" className="press" onClick={() => selection.addAll(rows.filter((x) => !x.stub).map((x) => x.key))} disabled={!rows.length}>表示中をすべて出力対象に</button>
        </div>
        <ul className="list" style={{ marginBottom: 110 }}>
          {data && rows.length === 0 && (
            <li className="empty">
              <p>条件に合うシートはありません。</p>
              {filtered && <button type="button" className="btn press" onClick={reset}>条件を初期化</button>}
            </li>
          )}
          {groupStubs(rows).map((x) => (x.stubs
            ? <StubRow key={x.stubs[0].key} n={x.stubs.length} nos={x.stubs.map((y) => recNo(all, y))} total={all.length} />
            : <V2Row key={x.key} x={x} no={recNo(all, x)} total={all.length} checked={sel.includes(x.key)} />))}
        </ul>
      </div>
      <V2SelBar items={items} />
    </V2Frame>
  );
}
