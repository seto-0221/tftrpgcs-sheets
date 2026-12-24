import { useState } from "react";
import { toast } from "sonner";
import { initialFor } from "@/lib/initialData";

const LABEL = { supply_equipment: "支給装備", offensive_implements: "攻性祭具", defensive_implements: "防性祭具", exorcism: "祓魔術", skills: "特技" };

// 所属先（と分類）で作成時に必ず付くものを、ボタン1つで足す。同じ名前のものは足さない
// 「自動修得（いずれか一つ）」は、先にプルダウンで選んでから入れる
export default function InitialFill({ d, setMany }) {
  const [choice, setChoice] = useState({});
  const { patch, added, filled, later, picks } = initialFor(d, choice);
  const where = [d.classification, d.affiliation].filter(Boolean).join("・") || "共通";
  // 候補に無い選択（所属先を変えた後など）は数えない
  const open = picks.filter((p) => !p.options.includes(choice[p.key]));
  if (!added.length && !filled.length && !later.length && !picks.length) return null;
  const ready = open.length === 0 && added.length + filled.length > 0;
  const go = () => {
    setMany(patch);
    setChoice({});
    toast.success(added.length ? `${added.length}件を入れました` : `${filled.length}件の効果を入れました`);
  };
  return (
    <div className="ifill">
      <p className="ift"><b>{where}</b>で作成時に付くもの</p>
      {added.length + filled.length + picks.length > 0 ? (
        <>
          <ul>
            {Object.entries(patch).map(([k, xs]) => {
              const names = xs.filter((x) => added.includes(x.name)).map((x) => x.name + (x.quantity ? `×${x.quantity}` : ""));
              return names.length ? <li key={k}><span>{LABEL[k]}</span>{names.join("、")}</li> : null;
            })}
            {filled.length > 0 && <li><span>効果を追記</span>{filled.join("、")}</li>}
          </ul>
          {picks.map((p) => {
            const k = p.key.split(":").pop();
            return (
              <label key={p.key} className="ifp">
                <span>{LABEL[k]}（いずれか一つ）</span>
                <select value={p.options.includes(choice[p.key]) ? choice[p.key] : ""} onChange={(e) => setChoice((c) => ({ ...c, [p.key]: e.target.value }))}>
                  <option value="">選んでください</option>
                  {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </label>
            );
          })}
          <button type="button" className="btn press" onClick={go} disabled={!ready}>まとめて入れる</button>
          {open.length > 0 && <p className="ifn">「いずれか一つ」を選ぶと入れられます。</p>}
        </>
      ) : <p className="ifn">必ず付くものは入れ済みです。</p>}
      {later.length > 0 && <p className="ifn">ほかに：{later.join("、")}</p>}
      <p className="ifn">効果はルールブックからの引用です。引用元は各項目の最後に載せています。所属先を変えると、ここから入れたものは外れます。</p>
    </div>
  );
}
