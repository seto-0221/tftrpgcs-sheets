import { Link } from "react-router-dom";
import { sheetPath } from "@/lib/sheets";

// 取り込み候補の1行。同じ名前の自分のシートがあれば、新規か上書きかを選ぶ
export default function ImportRow({ row, set, remove }) {
  if (row.error) {
    return (
      <li className="ir err">
        <p><b>読み込めませんでした</b>{row.file && <small>{row.file}</small>}</p>
        <p className="msg">{row.error}</p>
        <button type="button" className="lnk" onClick={remove}>この行を消す</button>
      </li>
    );
  }
  const done = row.status === "done";
  return (
    <li className={`ir${done ? " done" : ""}`}>
      <label className="irh">
        <input type="checkbox" checked={row.on && !done} disabled={done} onChange={() => set({ on: !row.on })} />
        <span><b>{row.name}</b><small>{row.sheetType === "kaii" ? "界異" : "人物"}・{row.source}{row.file ? `（${row.file}）` : ""}</small></span>
      </label>
      {!done && row.dups.length > 0 && (
        <div className="irdup">
          <p className="hint">同じ名前の自分のシートが{row.dups.length}件あります。</p>
          <div className="seg" role="radiogroup" aria-label={`${row.name}の取り込み方`}>
            <button type="button" role="radio" aria-checked={row.action === "create"} className={row.action === "create" ? "on" : ""} onClick={() => set({ action: "create" })}>別のシートとして追加</button>
            <button type="button" role="radio" aria-checked={row.action === "update"} className={row.action === "update" ? "on" : ""} onClick={() => set({ action: "update", target: row.target || row.dups[0].id })}>既存を上書き</button>
          </div>
          {row.action === "update" && row.dups.length > 1 && (
            <select className="irsel" value={row.target} onChange={(e) => set({ target: e.target.value })} aria-label="上書きするシート">
              {row.dups.map((d) => <option key={d.id} value={d.id}>{d.name}（{new Date(d.updated_date || d.created_date).toLocaleDateString("ja-JP")} 更新・{d.is_public ? "公開" : "非公開"}）</option>)}
            </select>
          )}
        </div>
      )}
      {row.status === "error" && <p className="msg">保存できませんでした：{row.msg}</p>}
      {done && (
        <p className="irok">{row.action === "update" ? "上書きしました" : "非公開で追加しました"}　
          <Link to={sheetPath(row.sheetType, row.savedId)}>開く</Link>　<Link to={`/edit?type=${row.sheetType}&id=${row.savedId}`}>編集する</Link>
        </p>
      )}
    </li>
  );
}
