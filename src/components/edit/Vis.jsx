import { useState } from "react";
import { LEVELS } from "@/lib/vis";

// 公開範囲を選ぶ小さな選択欄。inherit があれば「上に合わせる」を出す（未設定＝上の設定のまま）
export function VisSel({ value, onChange, label, inherit }) {
  const v = value || (inherit ? "" : "public");
  return (
    <select className={`vsel ${v || "inherit"}`} value={v} aria-label={label} onChange={(e) => onChange(e.target.value === "public" && inherit ? undefined : e.target.value || undefined)}>
      {inherit && <option value="">上に従う</option>}
      {LEVELS.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
    </select>
  );
}

// 欄全体の公開範囲と、必要なら欄の中の項目ごとの公開範囲
export function VisRow({ d, set, sec, label, fields }) {
  const [more, setMore] = useState(false);
  const vis = d.vis || {};
  const put = (k, v) => { const n = { ...vis }; if (!v || v === "public") delete n[k]; else n[k] = v; set("vis", n); };
  const has = fields?.some(([, k]) => vis[`${sec}.${k}`]);
  return (
    <div className="vrow">
      <span>{label}の公開範囲</span>
      <VisSel value={vis[sec]} onChange={(v) => put(sec, v)} label={`${label}の公開範囲`} />
      {fields && <button type="button" className="vmore press" aria-expanded={more || has} onClick={() => setMore(!more)}>{more || has ? "項目ごとの設定を閉じる" : "項目ごとに設定"}</button>}
      {fields && (more || has) && (
        <div className="vgrid">
          {fields.map(([a, k]) => (
            <label key={k}><span>{a}</span><VisSel inherit value={vis[`${sec}.${k}`]} onChange={(v) => put(`${sec}.${k}`, v)} label={`${a}の公開範囲`} /></label>
          ))}
        </div>
      )}
    </div>
  );
}

// 項目1つの公開範囲（項目そのもの・名前・説明）
export function ItemVis({ it, put }) {
  const vis = it.vis || {};
  const set = (k, v) => { const n = { ...vis }; if (!v || v === "public") delete n[k]; else n[k] = v; put({ vis: Object.keys(n).length ? n : undefined }); };
  return (
    <div className="ivis">
      <span>公開範囲</span>
      <label>項目<VisSel inherit value={vis.self} onChange={(v) => set("self", v)} label="項目の公開範囲" /></label>
      <label>名前<VisSel inherit value={vis.name} onChange={(v) => set("name", v)} label="名前の公開範囲" /></label>
      <label>説明<VisSel inherit value={vis.description} onChange={(v) => set("description", v)} label="説明の公開範囲" /></label>
    </div>
  );
}

// 閉じているときの印
export function ItemVisMark({ it }) {
  const v = Object.values(it.vis || {});
  if (!v.length) return null;
  const l = v.includes("private") ? "private" : "locked";
  return <em className={`vm ${l}`}><span>{l === "private" ? "非公開あり" : "鍵付きあり"}</span></em>;
}
