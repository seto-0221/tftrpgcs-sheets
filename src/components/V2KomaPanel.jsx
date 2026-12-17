import { useState } from "react";
import { toast } from "sonner";
import { copyPawn, suffixOf } from "@/lib/koma";
import KomaOptions from "./koma/KomaOptions";

// 選んだシートを1体ずつコマとしてコピーする。同じシートから複数体（A・B・C…）も出せる
export default function V2KomaPanel({ open, entries, onClose }) {
  const [count, setCount] = useState({});
  const [done, setDone] = useState({});
  const [setting, setSetting] = useState(null);
  const n = (k) => count[k] || 1;
  const step = (k, d) => setCount((c) => ({ ...c, [k]: Math.min(9, Math.max(1, n(k) + d)) }));
  const copy = async (x, i) => {
    const sfx = suffixOf(i, n(x.key));
    try {
      await copyPawn(x.t, x.r, sfx);
      setDone((d) => ({ ...d, [`${x.key}#${i}`]: true }));
      toast.success(`${x.r.name}${sfx ? " " + sfx : ""} をコピーしました。ココフォリアに貼り付けてください`);
    } catch {
      toast.error("コピーできませんでした。もう一度押してください");
    }
  };
  return (
    <>
      <div className={`dlg${open && !setting ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="komat" aria-hidden={!open || !!setting}>
        <div className="in">
          <h3 id="komat">コマ出力</h3>
          <p>1体ずつコピーして、ココフォリアの盤面に貼り付けます。同じシートを複数体出すときは数を増やしてください。コマンドは「設定」で選べます。</p>
          <ul className="koma">
            {entries.map((x) => (
              <li key={x.key}>
                <span className="nm">{x.r.name}<small>{x.t === "kaii" ? "界異" : "人物"}　<button type="button" className="lnk" onClick={() => setSetting(x)}>設定</button></small></span>
                <span className="step">
                  <button type="button" onClick={() => step(x.key, -1)} aria-label="減らす">−</button>
                  <span>{n(x.key)}</span>
                  <button type="button" onClick={() => step(x.key, 1)} aria-label="増やす">＋</button>
                </span>
                <span className="copies">
                  {Array.from({ length: n(x.key) }, (_, i) => (
                    <button type="button" key={i} className={`press${done[`${x.key}#${i}`] ? " done" : ""}`} onClick={() => copy(x, i)}>
                      {done[`${x.key}#${i}`] ? "コピー済み " : "コピー "}{suffixOf(i, n(x.key)) || "1体"}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className="cancel" onClick={onClose}>閉じる</button>
        </div>
      </div>
      <KomaOptions open={!!setting} t={setting?.t} r={setting?.r} mode="set" onClose={() => setSetting(null)} />
    </>
  );
}
