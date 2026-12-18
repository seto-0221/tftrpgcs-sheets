import { blankScenario, toDateInput, fromDateInput, totals } from "@/lib/scenarios";

const num = (v) => {
  const s = String(v).replace(/[０-９．－]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (s === "" || s === "-") return s;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

// プレイ済みシナリオの記録。新しい記録は先頭に足す
export default function EditScenarios({ items, onChange }) {
  const set = (i, k, v) => onChange(items.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
  const sum = totals(items);
  return (
    <div className="el sc">
      <h4>プレイ済みシナリオ<small className="num">{items.length}</small></h4>
      {items.length > 0 && <p className="sum">合計　獲得予算 <b className="num">{sum.budget}</b>　獲得余暇 <b className="num">{sum.leisure}</b></p>}
      <button type="button" className="addrow press" onClick={() => onChange([blankScenario(), ...items])}>＋ 記録を追加</button>
      {items.map((it, i) => (
        <div className="eli" key={i}>
          <div className="scg">
            <label className="fl wide">シナリオ名<input type="text" value={it.scenario_name || ""} onChange={(e) => set(i, "scenario_name", e.target.value)} /></label>
            <label className="fl">セッション日<input type="date" value={toDateInput(it.session_date)} onChange={(e) => set(i, "session_date", fromDateInput(e.target.value))} /></label>
            <label className="fl">GM<input type="text" value={it.gm_name || ""} onChange={(e) => set(i, "gm_name", e.target.value)} /></label>
            <label className="fl">獲得予算<input type="text" inputMode="decimal" value={it.earned_budget ?? 0} onChange={(e) => set(i, "earned_budget", num(e.target.value))} onBlur={(e) => set(i, "earned_budget", Number(num(e.target.value)) || 0)} /></label>
            <label className="fl">獲得余暇<input type="text" inputMode="decimal" value={it.earned_leisure ?? 0} onChange={(e) => set(i, "earned_leisure", num(e.target.value))} onBlur={(e) => set(i, "earned_leisure", Number(num(e.target.value)) || 0)} /></label>
            <label className="fl wide">一緒に遊んだPL
              <input type="text" placeholder="例：はるひさ、みら" value={(it.participant_players || []).join("、")} onChange={(e) => set(i, "participant_players", e.target.value.split(/[、,，]/).map((x) => x.trimStart()))} onBlur={(e) => set(i, "participant_players", e.target.value.split(/[、,，]/).map((x) => x.trim()).filter(Boolean))} />
            </label>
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
