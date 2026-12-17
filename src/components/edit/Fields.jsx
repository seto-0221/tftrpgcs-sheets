import { useEffect, useState } from "react";

const half = (s) => String(s).replace(/[０-９－]/g, (c) => (c === "－" ? "-" : String.fromCharCode(c.charCodeAt(0) - 0xfee0)));

// 1行の文字入力
export function TextF({ label, value, onChange, placeholder, max, wide }) {
  return (
    <label className={`fl${wide ? " wide" : ""}`}>
      <span>{label}</span>
      <input type="text" value={value || ""} maxLength={max} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
    </label>
  );
}

// 選択肢
export function SelectF({ label, value, options, onChange, empty = "選択してください" }) {
  return (
    <label className="fl">
      <span>{label}</span>
      <select value={value || ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{empty}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}

// 数値（−／＋ボタンつき、全角数字も受け付ける）
export function NumBox({ label, value, onChange, min = -99, max = 99, sub }) {
  const [s, setS] = useState(String(value ?? 0));
  useEffect(() => setS(String(value ?? 0)), [value]);
  const set = (n) => onChange(Math.min(max, Math.max(min, n)));
  const commit = () => { const n = parseInt(half(s), 10); set(Number.isNaN(n) ? 0 : n); };
  return (
    <div className="nb">
      <span className="nl">{label}{sub && <small>{sub}</small>}</span>
      <div className="nc">
        <button type="button" className="press" onClick={() => set((value || 0) - 1)} aria-label={`${label}を1減らす`}>−</button>
        <input type="text" inputMode="numeric" value={s} aria-label={label}
          onChange={(e) => setS(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} />
        <button type="button" className="press" onClick={() => set((value || 0) + 1)} aria-label={`${label}を1増やす`}>＋</button>
      </div>
    </div>
  );
}
