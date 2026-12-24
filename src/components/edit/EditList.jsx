import { useState } from "react";
import { valuesOf } from "@/lib/exorcism";

const toNum = (v) => Number(String(v).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))) || 0;
const rowsOf = (s = "") => Math.min(10, Math.max(3, Math.ceil(s.length / 22) + s.split("\n").length - 1));

// 装備・技能などの項目リスト（名前・説明・個数）。
// 名前と個数はいつでも直せる。説明と並べ替え・削除は、項目を開いたときだけ出す（長くなりすぎないように）
// attach：祓魔術のように、項目1つごとに付ける欄（極式は1つまで、制約・強化はいくつでも）
// need：この一覧（奥義・式法絶印）を持つための条件。can にその可否が入る
export default function EditList({ label, items, onChange, withQty, attach, can, need, needText }) {
  const [open, setOpen] = useState(() => new Set());
  const set = (i, k, v) => onChange(items.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
  const unset = (i, k) => onChange(items.map((it, n) => { if (n !== i) return it; const c = { ...it }; delete c[k]; return c; }));
  const locked = need && !can?.[need];
  const flip = (i) => setOpen((o) => { const n = new Set(o); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const up = (i) => {
    const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n);
    setOpen((o) => { const m = new Set(); o.forEach((x) => m.add(x === i ? i - 1 : x === i - 1 ? i : x)); return m; });
  };
  const remove = (i) => {
    onChange(items.filter((_, n) => n !== i));
    setOpen((o) => { const m = new Set(); o.forEach((x) => { if (x < i) m.add(x); else if (x > i) m.add(x - 1); }); return m; });
  };
  const add = () => {
    onChange([...items, withQty ? { name: "", description: "", quantity: 1 } : { name: "", description: "" }]);
    setOpen((o) => new Set(o).add(items.length));
  };
  const all = items.length > 0 && items.every((_, i) => open.has(i));
  return (
    <div className="el">
      <h4>{label}<small className="num">{items.length}</small>
        {items.length > 0 && <button type="button" className="ex" onClick={() => setOpen(all ? new Set() : new Set(items.map((_, i) => i)))}>{all ? "すべて閉じる" : "すべて開く"}</button>}
      </h4>
      {items.map((it, i) => {
        const on = open.has(i);
        const desc = (it.description || "").trim();
        return (
          <div className={`eli${on ? " on" : ""}`} key={i}>
            <div className="elr">
              <input type="text" value={it.name || ""} placeholder="名前" aria-label={`${label} ${i + 1} の名前`} onChange={(e) => set(i, "name", e.target.value)} />
              {withQty && <input type="text" inputMode="numeric" className="qty" value={it.quantity ?? ""} placeholder="個数" aria-label="個数"
                onChange={(e) => set(i, "quantity", e.target.value === "" ? undefined : toNum(e.target.value))} />}
              <button type="button" className="tg2 press" aria-expanded={on} aria-label={on ? "説明を閉じる" : "説明を開く"} onClick={() => flip(i)}><i aria-hidden="true" /></button>
            </div>
            {on ? (
              <>
                <textarea rows={rowsOf(it.description)} value={it.description || ""} placeholder="効果・説明" aria-label={`${label} ${i + 1} の説明`} onChange={(e) => set(i, "description", e.target.value)} />
                {attach && (
                  <div className="ela">
                    {attach.map((a) => {
                      const v = valuesOf(it, a);
                      const ok = !a.need || can?.[a.need];
                      const has = a.multi ? v.length > 0 : v != null;
                      if (!has) return null;
                      return (
                        <div className="elx" key={a.key}>
                          <div className="elxh"><b>{a.label}{a.multi && <small className="num">{v.length}</small>}</b>
                            {!a.multi && <button type="button" className="press" onClick={() => unset(i, a.key)}>外す</button>}
                          </div>
                          {!ok && <p className="nok">条件を満たしていません。{needText[a.need]}。</p>}
                          {a.named ? (
                            <>
                              <input type="text" value={v.name || ""} placeholder={`${a.label}の名前`} aria-label={`${it.name || label}の${a.label}の名前`} onChange={(e) => set(i, a.key, { ...v, name: e.target.value })} />
                              <textarea rows={rowsOf(v.description)} value={v.description || ""} placeholder={`${a.label}の効果・説明`} aria-label={`${it.name || label}の${a.label}の説明`} onChange={(e) => set(i, a.key, { ...v, description: e.target.value })} />
                            </>
                          ) : v.map((x, j) => (
                            <div className="elm" key={j}>
                              <textarea rows={2} value={x} placeholder={`${a.label}の内容`} aria-label={`${it.name || label}の${a.label} ${j + 1}`} onChange={(e) => set(i, a.key, v.map((y, n) => (n === j ? e.target.value : y)))} />
                              <button type="button" className="press" onClick={() => (v.length > 1 ? set(i, a.key, v.filter((_, n) => n !== j)) : unset(i, a.key))}>外す</button>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                    <div className="elad">
                      {attach.filter((a) => (!a.need || can?.[a.need]) && (a.multi || valuesOf(it, a) == null)).map((a) => (
                        <button type="button" key={a.key} className="press" onClick={() => set(i, a.key, a.named ? { name: "", description: "" } : [...valuesOf(it, a), ""])}>＋ {a.label}を付ける</button>
                      ))}
                    </div>
                    {attach.some((a) => a.need && !can?.[a.need]) && (
                      <p className="nok">{attach.filter((a) => a.need && !can?.[a.need]).map((a) => a.label).join("・")}は、{needText[attach.some((a) => a.need === "advanced" && !can?.advanced) ? "advanced" : "kyokushiki"]}。</p>
                    )}
                  </div>
                )}
                <div className="elb">
                  {i > 0 && <button type="button" className="press" onClick={() => up(i)}>上へ</button>}
                  <button type="button" className="press" onClick={() => remove(i)}>削除</button>
                </div>
              </>
            ) : (
              <button type="button" className={`dpv${desc ? "" : " none"}`} onClick={() => flip(i)}>
                {attach && <Badges it={it} attach={attach} />}
                {desc || "説明なし（押して書く）"}
              </button>
            )}
          </div>
        );
      })}
      {locked
        ? <p className="nok">{items.length > 0 && "条件を満たしていません。"}{label}は、{needText[need]}。</p>
        : <button type="button" className="addrow press" onClick={add}>＋ {label}を追加</button>}
    </div>
  );
}

// 閉じているときに、付いているものを札で見せる
function Badges({ it, attach }) {
  const on = attach.filter((a) => (a.multi ? valuesOf(it, a).length > 0 : valuesOf(it, a) != null));
  if (!on.length) return null;
  return <span className="atb">{on.map((a) => <em key={a.key} className={a.key}>{a.label}{a.multi && valuesOf(it, a).length > 1 ? `×${valuesOf(it, a).length}` : ""}</em>)}</span>;
}
