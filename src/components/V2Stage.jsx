import { useState } from "react";
import { thumbOf } from "@/lib/images";

// 立ち絵の舞台。文字を先に出し、絵は読み込めてから少し遅れて入る
export default function V2Stage({ imgs, name, rec }) {
  const [i, setI] = useState(0);
  // 読み込み中／読めなかった、を絵ごとに覚える（1枚目は数秒かかることがある）
  const [st, setSt] = useState({});
  const show = (e) => { const el = e.currentTarget, u = imgs[i]; setTimeout(() => { el.classList.add("ld"); setSt((s) => ({ ...s, [u]: "ok" })); }, 220); };
  const fail = () => setSt((s) => ({ ...s, [imgs[i]]: "err" }));
  const cur = st[imgs[i]];
  return (
    <div className="stage xs">
      <div className="bg" aria-hidden="true" />
      <p className="rec"><i>●</i>RECORD <span className="num">{rec}</span></p>
      {imgs.length
        ? <>
            {cur !== "ok" && <p className={`ld2${cur === "err" ? " err" : ""}`} role="status">{cur === "err" ? "画像を読み込めませんでした" : "画像データ照会中…"}</p>}
            <img key={imgs[i]} className="art" src={imgs[i]} alt={`${name}の立ち絵`} referrerPolicy="no-referrer" onLoad={show} onError={fail} />
          </>
        : <div className="none"><div><span className="mark" /><b>NO IMAGE</b><small>立ち絵は未登録です</small></div></div>}
      {imgs.length > 1 && (
        <div className="pics">
          {imgs.map((u, n) => (
            <button type="button" key={u} className={n === i ? "on" : ""} onClick={() => setI(n)} aria-label={`${n + 1}枚目を表示`}>
              <img src={thumbOf(u)} alt="" loading="lazy" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
