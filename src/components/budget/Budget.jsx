import { budgetOf, blankSpend, numIn } from "@/lib/budget";
import { toDateInput, fromDateInput, showDate } from "@/lib/scenarios";

const fmt = (v) => (v == null ? "—" : String(v));

// 予算・余暇の収支（獲得・使用・残り）。編集画面ではその場で計算し直す
export function BudgetPanel({ r }) {
  const b = budgetOf(r);
  const row = (label, x) => (
    <tr>
      <th scope="row">{label}</th>
      <td className="num">{fmt(x.got)}</td>
      <td className="num">{fmt(x.used)}</td>
      <td className={`num left${x.left != null && x.left < 0 ? " over" : ""}`}>{fmt(x.left)}{x.left != null && x.left < 0 && <small>不足</small>}</td>
    </tr>
  );
  const parts = [...(b.items?.by || []).filter((p) => p.n), ...(b.log && b.log.budget ? [{ k: "log", label: "使用記録", sum: b.log.budget }] : [])];
  return (
    <div className="bdg">
      <table className="bdt">
        <thead><tr><th aria-label="種類" /><th scope="col">獲得</th><th scope="col">使用</th><th scope="col">残り</th></tr></thead>
        <tbody>{row("予算", b.budget)}{row("余暇", b.leisure)}</tbody>
      </table>
      {parts.length > 0 && <p className="bdb">使用予算の内訳　{parts.map((p) => <span key={p.k}>{p.label}<b className="num">{p.sum}</b></span>)}</p>}
    </div>
  );
}

// 使用記録の一覧（シートの画面）
export function SpendList({ items }) {
  if (!items?.length) return null;
  return (
    <ul className="spl">
      {items.map((s, i) => (
        <li key={i}>
          <span className="num dt">{s.date ? showDate(s.date) : "—"}</span>
          <span className="mm">{s.memo || "メモなし"}</span>
          <span className="num v">{Number(s.budget) ? <>予算<b>{s.budget}</b></> : null}{Number(s.leisure) ? <>余暇<b>{s.leisure}</b></> : null}</span>
        </li>
      ))}
    </ul>
  );
}

// 使用記録の編集。新しい記録は先頭に足す。数字は入力中の「-」を残し、離れたときに数にそろえる
export function EditSpending({ d, set }) {
  const items = Array.isArray(d.spending) ? d.spending : [];
  const put = (i, k, v) => set("spending", items.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
  const fix = (i, k) => put(i, k, Number(items[i]?.[k]) || 0);
  return (
    <div className="el spe">
      <BudgetPanel r={d} />
      <p className="nok">獲得は任務歴の合計です。装備・特技の欄に書いた予算は、使用予算に自動で足しています。それ以外に使った予算と、使った余暇はここに書いてください。任務以外で得た分は、マイナスで書けます。</p>
      <h4>使用記録<small className="num">{items.length}</small></h4>
      <button type="button" className="addrow press" onClick={() => set("spending", [blankSpend(), ...items])}>＋ 使った予算・余暇を記録</button>
      {items.map((it, i) => (
        <div className="eli spr" key={i}>
          <label className="fl">日付<input type="date" value={toDateInput(it.date)} onChange={(e) => put(i, "date", fromDateInput(e.target.value))} /></label>
          <label className="fl mm">内容<input type="text" value={it.memo || ""} maxLength={80} placeholder="例：形代の補充、試作型祭具の改造" onChange={(e) => put(i, "memo", e.target.value)} /></label>
          <label className="fl n">予算<input type="text" inputMode="numeric" value={it.budget ?? 0} onChange={(e) => put(i, "budget", numIn(e.target.value, true))} onBlur={() => fix(i, "budget")} /></label>
          <label className="fl n">余暇<input type="text" inputMode="numeric" value={it.leisure ?? 0} onChange={(e) => put(i, "leisure", numIn(e.target.value, true))} onBlur={() => fix(i, "leisure")} /></label>
          <div className="elb"><button type="button" className="press" onClick={() => set("spending", items.filter((_, n) => n !== i))}>この記録を削除</button></div>
        </div>
      ))}
    </div>
  );
}
