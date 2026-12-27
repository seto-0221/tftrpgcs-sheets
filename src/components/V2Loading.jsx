import { useState } from "react";

// 照会中の表示。端末が台帳に問い合わせている様子を、記録の照合ログとして見せる
// 速く終わるときに一瞬ちらつかないよう、少し遅れて現れる（CSS）。動きを減らす設定では止まった状態で出す
// page：ルーティング前（サイトの枠がまだ無い）ときに、枠ごと出す
export default function V2Loading({ msg = "記録を照会しています", page = false, steps = ["台帳に接続", "記録を照合", "閲覧権限を確認"] }) {
  const [q] = useState(() => Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, "0"));
  const body = (
    <div className="ldw" role="status" aria-live="polite" aria-label={msg}>
      <div className="ldbox">
        <div className="ldm" aria-hidden="true">
          <svg viewBox="0 0 100 100" className="ring"><circle cx="50" cy="50" r="46" className="r1" /><circle cx="50" cy="50" r="46" className="r2" /></svg>
          <img src={`${import.meta.env.BASE_URL}emblem.svg`} alt="" />
        </div>
        <div className="ldt">
          <p className="ldk">環境庁 神祇部 ／ 人物照会DB</p>
          <b className="ldh">照会中</b>
          <p className="ldl">{msg}</p>
          <ol className="ldlog" aria-hidden="true">
            {steps.map((s, i) => <li key={s} style={{ "--i": i }}><span>{s}</span></li>)}
          </ol>
          <div className="ldbar" aria-hidden="true"><i /></div>
          <p className="ldq num" aria-hidden="true">QUERY #{q}　ENV-DEPT / JINGI</p>
        </div>
      </div>
    </div>
  );
  return page ? <div className="v2 ldp">{body}</div> : body;
}
