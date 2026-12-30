import { budgetOf } from "@/lib/budget";

const fmt = (v) => (v == null ? "—" : String(v));

// 予算・余暇の収支（獲得・消費・残り）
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
  return (
    <div className="bdg">
      <table className="bdt">
        <thead><tr><th aria-label="種類" /><th scope="col">獲得</th><th scope="col">消費</th><th scope="col">残り</th></tr></thead>
        <tbody>{row("予算", b.budget)}{row("余暇", b.leisure)}</tbody>
      </table>
      <p className="bdb">獲得は任務歴の合計、消費は成長の履歴に書いた分の合計です。</p>
    </div>
  );
}

// 編集画面：その場の任務歴で獲得を数え直して見せる（消費は保存済みの成長の履歴から）
export function EditBudget({ d }) {
  return (
    <div className="el spe">
      <BudgetPanel r={d} />
      <p className="nok">消費した予算・余暇は、シートの画面の「成長の履歴」で、記録ごとに書きます。装備・特技の欄に書いた予算は、その記録に目安として出ます。</p>
    </div>
  );
}
