// 祭具開発課の試作型祭具（Ex-7-5-1）：攻性・防性祭具を試作型に指定し、改造を付ける
// 指定できる数は1つ（【複数企画】で2つ）。試作用スロットは2（【追加改造】で4）
// 特技の有無は見ない（名前の書き方がまちまちで、誤判定が不具合に見えるため）。3つ以上のときだけ警告する

const protoCount = (d) => [...(d.offensive_implements || []), ...(d.defensive_implements || [])].filter((x) => x.prototype).length;
export const PROTO_OFF = "所属先が祭具開発課ではないため、試作型祭具の対象外です。";

export default function ProtoExtra({ it, put, d }) {
  const dev = d.affiliation === "祭具開発課";
  if (!dev && !it.prototype) return null; // 所属先を変えても、付けてあるものは外せるように出す
  const n = protoCount(d);
  const used = (it.mods || []).reduce((a, m) => a + (Number(m?.slots) || 0), 0);
  const noSlot = (it.mods || []).some((m) => !(Number(m?.slots) > 0));
  return (
    <div className="ske">
      <label className="ck2">
        <input type="checkbox" checked={!!it.prototype} disabled={!dev && !it.prototype}
          onChange={(e) => put(e.target.checked ? { prototype: true } : { prototype: undefined, mods: undefined })} />
        試作型祭具にする
      </label>
      {it.prototype && !dev && <p className="nok warn">{PROTO_OFF}</p>}
      {it.prototype && n >= 3 && <p className="nok warn">試作型祭具が3つ以上あります。</p>}
      {it.prototype && <p className="nok">試作用スロット：2（【追加改造】で4）。使用中：{used}。改造は【余暇】を1つ使って施します。</p>}
      {it.prototype && noSlot && <p className="nok warn">消費スロットが入っていない改造があります。</p>}
    </div>
  );
}

export function ProtoBadge({ it, d }) {
  if (!it.prototype) return null;
  return <em className={`prototype${d && d.affiliation !== "祭具開発課" ? " off" : ""}`}><span>試作型</span>{d && d.affiliation !== "祭具開発課" ? "（対象外）" : ""}</em>;
}
