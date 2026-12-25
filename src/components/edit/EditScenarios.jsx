import { useState } from "react";
import { blankScenario, toDateInput, fromDateInput, totals } from "@/lib/scenarios";
import { alliesOf } from "@/lib/allies";
import useSheets from "@/components/useSheets";

const num = (v) => {
  const s = String(v).replace(/[０-９．－]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (s === "" || s === "-") return s;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

// 同行者：@ のあとに名前を打つと台帳のシートから選べる。選んだシートの側にも「同行記録」として出る
function AllyPicker({ value, onChange, selfId }) {
  const { data } = useSheets();
  const [q, setQ] = useState("");
  const pool = (data?.items || []).map((x) => x.view || x.r).filter((r) => r.id !== selfId);
  const name = (id) => pool.find((r) => r.id === id)?.name;
  const word = q.replace(/^[@＠]/, "").trim().toLowerCase();
  const hits = word ? pool.filter((r) => !value.includes(r.id) && ((r.name || "").toLowerCase().includes(word) || (r.name_furigana || "").includes(word))).slice(0, 8) : [];
  const add = (id) => { onChange([...value, id]); setQ(""); };
  return (
    <div className="ally">
      {value.length > 0 && (
        <ul className="allyc">
          {value.map((id) => (
            <li key={id}><span>@{name(id) || "照会できないシート"}</span><button type="button" className="press" onClick={() => onChange(value.filter((x) => x !== id))} aria-label={`${name(id) || "このシート"}を同行者から外す`}>外す</button></li>
          ))}
        </ul>
      )}
      <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="@名前 で台帳から探す" aria-label="同行者を台帳から探す" autoComplete="off"
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (hits[0]) add(hits[0].id); } }} />
      {hits.length > 0 && (
        <ul className="allyh" role="listbox" aria-label="候補">
          {hits.map((r) => (
            <li key={r.id}><button type="button" role="option" aria-selected="false" className="press" onClick={() => add(r.id)}><b>{r.name}</b><small>{[r.affiliation, r.player_name && `PL ${r.player_name}`].filter(Boolean).join("　") || (r.rank ? `界異 ${r.rank}` : "")}</small></button></li>
          ))}
        </ul>
      )}
      {word && !hits.length && <p className="nok">台帳に見つかりません。非公開のシートは選べません。</p>}
    </div>
  );
}

// 任務歴（任務ごとの記録）。新しい記録は先頭に足す
export default function EditScenarios({ items, onChange, selfId }) {
  const set = (i, k, v) => onChange(items.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
  const sum = totals(items);
  return (
    <div className="el sc">
      <h4>任務記録<small className="num">{items.length}</small></h4>
      {items.length > 0 && <p className="sum">合計　獲得予算 <b className="num">{sum.budget}</b>　獲得余暇 <b className="num">{sum.leisure}</b></p>}
      <button type="button" className="addrow press" onClick={() => onChange([blankScenario(), ...items])}>＋ 任務を記録</button>
      {items.map((it, i) => (
        <div className="eli" key={i}>
          <div className="scg">
            <label className="fl wide">任務名（シナリオ名）<input type="text" value={it.scenario_name || ""} onChange={(e) => set(i, "scenario_name", e.target.value)} /></label>
            <label className="fl">実施日<input type="date" value={toDateInput(it.session_date)} onChange={(e) => set(i, "session_date", fromDateInput(e.target.value))} /></label>
            <label className="fl">GM<input type="text" value={it.gm_name || ""} onChange={(e) => set(i, "gm_name", e.target.value)} /></label>
            <label className="fl">獲得予算<input type="text" inputMode="decimal" value={it.earned_budget ?? 0} onChange={(e) => set(i, "earned_budget", num(e.target.value))} onBlur={(e) => set(i, "earned_budget", Number(num(e.target.value)) || 0)} /></label>
            <label className="fl">獲得余暇<input type="text" inputMode="decimal" value={it.earned_leisure ?? 0} onChange={(e) => set(i, "earned_leisure", num(e.target.value))} onBlur={(e) => set(i, "earned_leisure", Number(num(e.target.value)) || 0)} /></label>
            <label className="fl wide">同行したPL
              <input type="text" placeholder="例：はるひさ、みら" value={(it.participant_players || []).join("、")} onChange={(e) => set(i, "participant_players", e.target.value.split(/[、,，]/).map((x) => x.trimStart()))} onBlur={(e) => set(i, "participant_players", e.target.value.split(/[、,，]/).map((x) => x.trim()).filter(Boolean))} />
            </label>
            <div className="fl wide"><span>同行者（シート）</span>
              <AllyPicker value={alliesOf(it)} selfId={selfId} onChange={(v) => set(i, "allies", v.length ? v : undefined)} />
            </div>
            <label className="fl wide">メモ（余暇の使い道など）
              <textarea rows={Math.min(8, Math.max(2, (it.notes || "").split("\n").length + 1))} value={it.notes || ""} onChange={(e) => set(i, "notes", e.target.value)} />
            </label>
          </div>
          <div className="elb">
            <button type="button" className="press" onClick={() => onChange(items.filter((_, n) => n !== i))}>この記録を削除</button>
          </div>
        </div>
      ))}
    </div>
  );
}
