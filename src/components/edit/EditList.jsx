import { useState } from "react";
import { valuesOf, badgesOf } from "@/lib/exorcism";
import { newId } from "@/lib/skills";
import { VisSel, ItemVis, ItemVisMark } from "./Vis";
import { numIn } from "@/lib/budget";

const toNum = (v) => Number(String(v).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))) || 0;
const rowsOf = (s = "") => Math.min(10, Math.max(3, Math.ceil(s.length / 22) + s.split("\n").length - 1));

// 装備・技能などの項目リスト（名前・説明・個数）。
// 名前と個数はいつでも直せる。説明と並べ替え・削除は、項目を開いたときだけ出す（長くなりすぎないように）
// attach：祓魔術のように、項目1つごとに付ける欄（極式は1つまで、制約・強化はいくつでも）
// need：この一覧（奥義・式法絶印）を持つための条件。can にその可否が入る
// extra(it, put)：開いたときに出す、その一覧だけの欄（特技のカテゴリなど）。put(変更) で項目を書き換える
// nameAside(it, put)：名前の横に置く小さな欄（異植のチェックなど）
// badges(it)：閉じているときに出す札。idOnAdd：追加した項目に id を付ける（祓魔術）
// secVis / onSecVis：この欄全体の公開範囲
// withBudget：項目ごとに「予算」（この項目に使った予算。空欄＝記録しない）を書ける
export default function EditList({ label, items, onChange, withQty, withBudget, attach, can, need, needText, extra, badges, badgeFirst, nameAside, idOnAdd, secVis, onSecVis }) {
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
    onChange([...items, { ...(idOnAdd ? { id: newId() } : {}), name: "", description: "", ...(withQty ? { quantity: 1 } : {}) }]);
    setOpen((o) => new Set(o).add(items.length));
  };
  const all = items.length > 0 && items.every((_, i) => open.has(i));
  return (
    <div className="el">
      <h4>{label}<small className="num">{items.length}</small>
        {onSecVis && <VisSel value={secVis} onChange={onSecVis} label={`${label}の公開範囲`} />}
        {items.length > 0 && <button type="button" className="ex" onClick={() => setOpen(all ? new Set() : new Set(items.map((_, i) => i)))}>{all ? "すべて閉じる" : "すべて開く"}</button>}
      </h4>
      {items.map((it, i) => {
        const on = open.has(i);
        const desc = (it.description || "").trim();
        return (
          <div className={`eli${on ? " on" : ""}`} key={i}>
            <div className="elr">
              <input type="text" value={it.name || ""} placeholder="名前" aria-label={`${label} ${i + 1} の名前`} onChange={(e) => set(i, "name", e.target.value)} />
              {nameAside && nameAside(it, (patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x))))}
              {withQty && <input type="text" inputMode="numeric" className="qty" value={it.quantity ?? ""} placeholder="個数" aria-label="個数"
                onChange={(e) => set(i, "quantity", e.target.value === "" ? undefined : toNum(e.target.value))} />}
              {withBudget && <label className="bud"><span aria-hidden="true">予算</span><input type="text" inputMode="numeric" value={it.budget ?? ""} placeholder="─" aria-label={`${label} ${i + 1} に使った予算`}
                onChange={(e) => { const v = numIn(e.target.value); v === "" ? unset(i, "budget") : set(i, "budget", v); }} /></label>}
              <button type="button" className="tg2 press" aria-expanded={on} aria-label={on ? "説明を閉じる" : "説明を開く"} onClick={() => flip(i)}><i aria-hidden="true" /></button>
            </div>
            {on ? (
              <>
                <textarea rows={rowsOf(it.description)} value={it.description || ""} placeholder="効果・説明" aria-label={`${label} ${i + 1} の説明`} onChange={(e) => set(i, "description", e.target.value)} />
                {extra && extra(it, (patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x))))}
                {onSecVis && <ItemVis it={it} put={(patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)))} />}
                {attach && (
                  <div className="ela">
                    {attach.filter((a) => !a.when || a.when(it)).flatMap((a) => {
                      // 極式・制約・強化を、1つずつ別の枠にする（同じ種類が続いても境目が見えるように）
                      const v = valuesOf(it, a);
                      const ok = !a.need || can?.[a.need];
                      const xs = a.multi ? v : v != null ? [v] : [];
                      return xs.map((x, j) => {
                        const put = (k, val) => set(i, a.key, a.multi ? v.map((y, n) => (n === j ? { ...y, [k]: val } : y)) : { ...x, [k]: val });
                        const drop = () => (a.multi && v.length > 1 ? set(i, a.key, v.filter((_, n) => n !== j)) : unset(i, a.key));
                        const label2 = `${it.name || label}の${a.label}${a.multi ? ` ${j + 1}` : ""}`;
                        return (
                          <div className={`elx ${a.key}`} key={`${a.key}${j}`}>
                            <div className="elxh"><b>{a.label}{a.multi && v.length > 1 && <small className="num">{j + 1}</small>}</b>
                              <button type="button" className="press" onClick={drop}>外す</button>
                            </div>
                            {!ok && <p className="nok">条件を満たしていません。{needText[a.need]}。</p>}
                            <div className="elnr">
                              <input type="text" value={x.name || ""} placeholder={`${a.label}の名前`} aria-label={`${label2}の名前`} onChange={(e) => put("name", e.target.value)} />
                              {a.num && (
                                <label className="slt">{a.num.label}
                                  <input type="text" inputMode="numeric" value={x[a.num.key] ?? ""} placeholder="±0" aria-label={`${label2}の${a.num.label}`}
                                    onChange={(e) => { const v = e.target.value.replace(/[＋]/g, "+").replace(/[－ー−]/g, "-").trim(); put(a.num.key, v === "" ? undefined : /^[+-]?\d{1,2}$/.test(v) ? Number(v) : x[a.num.key]); }} />
                                </label>
                              )}
                              {a.slots && (
                                <label className="slt">消費<br />スロット
                                  <input type="text" inputMode="numeric" value={x.slots ?? ""} placeholder="必須" aria-label={`${label2}の消費スロット`} aria-invalid={!(Number(x.slots) > 0)}
                                    onChange={(e) => put("slots", e.target.value === "" ? undefined : toNum(e.target.value))} />
                                </label>
                              )}
                            </div>
                            <textarea rows={a.multi ? 2 : rowsOf(x.description)} value={x.description || ""} placeholder={`${a.label}の効果・説明`} aria-label={`${label2}の説明`} onChange={(e) => put("description", e.target.value)} />
                          </div>
                        );
                      });
                    })}
                    <div className="elad">
                      {attach.filter((a) => (!a.when || a.when(it)) && (!a.need || can?.[a.need]) && (a.multi || valuesOf(it, a) == null)).map((a) => (
                        <button type="button" key={a.key} className="press" onClick={() => set(i, a.key, a.multi ? [...valuesOf(it, a), { name: "", description: "" }] : { name: "", description: "" })}>＋ {a.label}を付ける</button>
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
                <span className="atb"><ItemVisMark it={it} />{badgeFirst && badges && badges(it)}{attach && <Badges it={it} attach={attach} />}{!badgeFirst && badges && badges(it)}</span>
                <span className="dpt">{desc || "説明なし（押して書く）"}</span>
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

// 閉じているときに、付いているものを「極式：名前」の札で見せる
function Badges({ it, attach }) {
  const on = badgesOf(it, attach);
  if (!on.length) return null;
  return on.map(([a, v], j) => <em key={j} className={a.key}><span>{a.label}</span>{v.name ? `：${v.name}` : ""}</em>);
}
