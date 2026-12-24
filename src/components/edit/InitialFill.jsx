import { toast } from "sonner";
import { initialFor } from "@/lib/initialData";

const LABEL = { supply_equipment: "支給装備", offensive_implements: "攻性祭具", defensive_implements: "防性祭具", exorcism: "祓魔術", skills: "特技" };

// 所属先（と分類）で作成時に必ず付くものを、ボタン1つで足す。同じ名前のものは足さない
export default function InitialFill({ d, setMany }) {
  const { patch, added, filled, later } = initialFor(d);
  const where = [d.classification, d.affiliation].filter(Boolean).join("・") || "共通";
  if (!added.length && !filled.length && !later.length) return null;
  const go = () => {
    setMany(patch);
    toast.success(added.length ? `${added.length}件を入れました` : `${filled.length}件の効果を入れました`, { description: added.length && Object.values(patch).flat().some((x) => x?.category === "auto_pick") ? "「自動修得（いずれか一つ）」の特技は、選ばなかったものを消してください" : undefined });
  };
  return (
    <div className="ifill">
      <p className="ift"><b>{where}</b>で作成時に付くもの</p>
      {added.length + filled.length > 0 ? (
        <>
          <ul>
            {Object.entries(patch).map(([k, xs]) => {
              const names = xs.filter((x) => added.includes(x.name)).map((x) => x.name + (x.quantity ? `×${x.quantity}` : ""));
              return names.length ? <li key={k}><span>{LABEL[k]}</span>{names.join("、")}</li> : null;
            })}
            {filled.length > 0 && <li><span>効果を追記</span>{filled.join("、")}</li>}
          </ul>
          <button type="button" className="btn press" onClick={go}>まとめて入れる</button>
        </>
      ) : <p className="ifn">必ず付くものは入れ済みです。</p>}
      {later.length > 0 && <p className="ifn">ほかに：{later.join("、")}</p>}
      <p className="ifn">効果はルールブックからの引用です。引用元は各項目の最後に載せています。</p>
    </div>
  );
}
