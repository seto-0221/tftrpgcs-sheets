// 祭具開発課の試作型祭具（Ex-7-5-1）：攻性・防性祭具を試作型に指定し、改造を付ける
// 指定できる数は1つ。【複数企画】を修得していれば2つ。試作用スロットは2（【追加改造】で4）
const has = (d, name) => (d.skills || []).some((s) => (s.name || "").startsWith(name));
export const protoLimit = (d) => (has(d, "複数企画") ? 2 : 1);
const protoCount = (d) => [...(d.offensive_implements || []), ...(d.defensive_implements || [])].filter((x) => x.prototype).length;

export default function ProtoExtra({ it, put, d }) {
  const dev = d.affiliation === "祭具開発課";
  if (!dev && !it.prototype) return null; // 祭具開発課でなくなっても、付けてあるものは外せるように出す
  const full = !it.prototype && protoCount(d) >= protoLimit(d);
  return (
    <div className="ske">
      <label className="ck2">
        <input type="checkbox" checked={!!it.prototype} disabled={full || (!dev && !it.prototype)}
          onChange={(e) => put(e.target.checked ? { prototype: true } : { prototype: undefined, mods: undefined })} />
        試作型祭具にする
      </label>
      {full && <p className="nok">試作型祭具は{protoLimit(d)}つまでです（【複数企画】で2つ）。</p>}
      {it.prototype && <p className="nok">試作用スロット：{has(d, "追加改造") ? 4 : 2}。改造は【余暇】を1つ使って施します。スロット消費数は、改造の説明に書いておくと分かりやすいです。{!dev && " 所属先が祭具開発課ではなくなっています。"}</p>}
    </div>
  );
}

export function ProtoBadge({ it }) {
  return it.prototype ? <em className="prototype"><span>試作型</span></em> : null;
}
