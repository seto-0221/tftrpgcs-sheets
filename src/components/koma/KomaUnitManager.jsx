import { useState } from "react";
import { toast } from "sonner";
import { createCustomCommandUnit, updateCustomCommandUnit, deleteCustomCommandUnit, validateCommandUnitInput } from "@/lib/customCommandUnits";

const SCOPES = [["both", "人物・界異"], ["human", "人物だけ"], ["kaii", "界異だけ"]];
const empty = { label: "", text: "", scope: "both" };

// 自作コマンドユニットの追加・編集・削除（この端末に保存される）
export default function KomaUnitManager({ units, onChange }) {
  const [f, setF] = useState(empty);
  const [editing, setEditing] = useState(null);
  const submit = () => {
    const err = validateCommandUnitInput(f);
    if (err) return toast.error(err);
    onChange(editing ? updateCustomCommandUnit(editing, f, units) : createCustomCommandUnit(f, units));
    toast.success(editing ? "ユニットを直しました" : "ユニットを追加しました");
    setF(empty); setEditing(null);
  };
  return (
    <div className="um">
      {units.map((u) => (
        <div className="umi" key={u.id}>
          <span><b>{u.label}</b><small>{SCOPES.find(([k]) => k === u.scope)?.[1]}</small></span>
          <button type="button" className="press" onClick={() => { setEditing(u.id); setF({ label: u.label, text: u.text, scope: u.scope }); }}>直す</button>
          <button type="button" className="press" onClick={() => onChange(deleteCustomCommandUnit(u.id, units))}>削除</button>
        </div>
      ))}
      <div className="umf">
        <input type="text" value={f.label} placeholder="ユニット名（例：大型祭具・改）" aria-label="ユニット名" onChange={(e) => setF({ ...f, label: e.target.value })} />
        <textarea rows={4} value={f.text} placeholder={"コマンド本文（1行に1つ）\n例：({巧}+{巧+})b6=>4  //近接攻撃"} aria-label="コマンド本文" onChange={(e) => setF({ ...f, text: e.target.value })} />
        <div className="seg" role="radiogroup" aria-label="使えるシート">
          {SCOPES.map(([k, a]) => <button type="button" key={k} role="radio" aria-checked={f.scope === k} className={f.scope === k ? "on" : ""} onClick={() => setF({ ...f, scope: k })}>{a}</button>)}
        </div>
        <div className="two">
          {editing && <button type="button" className="btn press" onClick={() => { setF(empty); setEditing(null); }}>直すのをやめる</button>}
          <button type="button" className="btn fill press" onClick={submit}>{editing ? "この内容で直す" : "ユニットを追加"}</button>
        </div>
      </div>
    </div>
  );
}
