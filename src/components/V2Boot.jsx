import { useEffect, useState } from "react";

// 端末の起動演出。セッション中の最初の1回だけ、動きを減らす設定なら出さない
export default function V2Boot() {
  const [n, setN] = useState(0);
  const [state, setState] = useState(() => {
    try {
      if (sessionStorage.getItem("v2boot") || matchMedia("(prefers-reduced-motion:reduce)").matches) return "gone";
      sessionStorage.setItem("v2boot", "1");
    } catch { return "gone"; }
    return "run";
  });

  useEffect(() => {
    if (state !== "run") return;
    const t0 = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 900);
      setN(Math.round((1 - Math.pow(1 - p, 3)) * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else { setTimeout(() => setState("out"), 120); setTimeout(() => setState("gone"), 600); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  if (state === "gone") return null;
  return (
    <div className={`boot${state === "out" ? " out" : ""}`} aria-hidden="true" onClick={() => { setState("out"); setTimeout(() => setState("gone"), 480); }}>
      <div className="in">
        <img src={`${import.meta.env.BASE_URL}title.svg`} alt="" />
        <p><span>TERMINAL BOOT</span><span>ENV-DEPT / JINGI</span></p>
        <div className="bar"><i style={{ width: `${n}%` }} /></div>
        <b className="num">{String(n).padStart(3, "0")}</b>
      </div>
    </div>
  );
}
