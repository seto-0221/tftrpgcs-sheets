import { useState } from "react";
import { NOTICES } from "@/lib/notices";

const day = (s) => s.replaceAll("-", ".");

// 環境庁 神祇部からの「通達」。最新は開いた状態、過去のものは畳んでおく
// 長い通達は3項目まで見せて、残りは「続きを読む」で開く（台帳への導線を押し下げすぎないように）
export default function Notices() {
  const [all, setAll] = useState(false);
  if (!NOTICES.length) return null;
  const [top, ...old] = NOTICES;
  const one = (n, open) => (
    <details className="ntc" key={n.no} open={open}>
      <summary><span className="num">{day(n.date)}</span><span className="nno num">通達第{n.no}号</span><b>{n.title}</b></summary>
      <ol>{(all || !open ? n.body : n.body.slice(0, 3)).map((t, i) => <li key={i}>{t}</li>)}</ol>
      {open && !all && n.body.length > 3 && <button type="button" className="ntm press" onClick={() => setAll(true)}>続きを読む（残り{n.body.length - 3}件）</button>}
    </details>
  );
  return (
    <section className="sec ntcs" aria-labelledby="ntct">
      <h2 id="ntct">通達<small>環境庁 神祇部 人物照会DB 管理担当より</small></h2>
      {one(top, true)}
      {old.length > 0 && (
        <details className="ntco">
          <summary>過去の通達（{old.length}件）</summary>
          {old.map((n) => one(n, false))}
        </details>
      )}
    </section>
  );
}
