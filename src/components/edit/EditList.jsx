// 装備・技能などの項目リスト（名前・説明・個数）
export default function EditList({ label, items, onChange, withQty }) {
  const set = (i, k, v) => onChange(items.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
  const up = (i) => { const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); };
  return (
    <div className="el">
      <h4>{label}<small className="num">{items.length}</small></h4>
      {items.map((it, i) => (
        <div className="eli" key={i}>
          <div className="elr">
            <input type="text" value={it.name || ""} placeholder="名前" aria-label={`${label} ${i + 1} の名前`} onChange={(e) => set(i, "name", e.target.value)} />
            {withQty && <input type="text" inputMode="numeric" className="qty" value={it.quantity ?? ""} placeholder="個数" aria-label="個数"
              onChange={(e) => set(i, "quantity", e.target.value === "" ? undefined : Number(e.target.value.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))) || 0)} />}
          </div>
          <textarea rows={Math.min(8, Math.max(2, Math.ceil((it.description || "").length / 20) + (it.description || "").split("\n").length - 1))} value={it.description || ""} placeholder="効果・説明" aria-label={`${label} ${i + 1} の説明`} onChange={(e) => set(i, "description", e.target.value)} />
          <div className="elb">
            {i > 0 && <button type="button" className="press" onClick={() => up(i)}>上へ</button>}
            <button type="button" className="press" onClick={() => onChange(items.filter((_, n) => n !== i))}>削除</button>
          </div>
        </div>
      ))}
      <button type="button" className="addrow press" onClick={() => onChange([...items, withQty ? { name: "", description: "", quantity: 1 } : { name: "", description: "" }])}>＋ {label}を追加</button>
    </div>
  );
}
