import { isImplanter, implantCount, implantVessel, IMPLANT_OFF } from "@/lib/implant";

// 名前の横の「異植」チェック。所属先が異植者のときだけ出す（付けてあるものは、所属先を変えても外せるように出す）
export function ImplantCheck({ it, put, d }) {
  const on = isImplanter(d);
  if (!on && !it.implant) return null;
  return (
    <label className="imck" title="異植総数に数える">
      <input type="checkbox" checked={!!it.implant} disabled={!on && !it.implant} onChange={(e) => put({ implant: e.target.checked || undefined })} />
      異植
    </label>
  );
}

export function ImplantBadge({ it, d }) {
  if (!it.implant) return null;
  const off = d && !isImplanter(d);
  return <em className={`implant${off ? " off" : ""}`}><span>異植</span>{off ? "（対象外）" : ""}</em>;
}

// 装備・技能の上に出す集計：異植総数／異植の器
export function ImplantSum({ d }) {
  const n = implantCount(d);
  const on = isImplanter(d);
  if (!on && !n) return null;
  const cap = implantVessel(d);
  return (
    <div className="imsum">
      <p><b>異植総数</b><span className="num">{n}</span><small>／ 異植の器 <span className="num">{cap}</span></small></p>
      <p className="nok">祭具と特技の名前の横の「異植」に印を付けると数えます。異植の器は【体】と【霊】を足して2で割った値（端数切り上げ）です。</p>
      {on && n > cap && <p className="nok warn">異植総数が異植の器を超えています。</p>}
      {!on && <p className="nok warn">{IMPLANT_OFF}</p>}
    </div>
  );
}
