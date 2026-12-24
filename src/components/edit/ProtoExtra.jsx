// 祭具開発課の試作型祭具（Ex-7-5-1）：攻性・防性祭具を試作型に指定し、改造を付ける
// 指定できる数は1つ（【複数企画】で2つ）。試作用スロットは2（【追加改造】で4）
// 特技は名前の書き方がまちまちなので、括弧・空白・全角半角をそろえ、読み（カタカナ）でも探す。見つからなくても止めない（警告だけ）
import { hasSkill } from "@/lib/skills";

const protoCount = (d) => [...(d.offensive_implements || []), ...(d.defensive_implements || [])].filter((x) => x.prototype).length;
export const PROTO_OFF = "所属先が祭具開発課ではないため、試作型祭具の対象外です。";

export default function ProtoExtra({ it, put, d }) {
  const dev = d.affiliation === "祭具開発課";
  if (!dev && !it.prototype) return null; // 所属先を変えても、付けてあるものは外せるように出す
  const multi = hasSkill(d, ["複数企画", "マルチプロジェクト"]);
  const more = hasSkill(d, ["追加改造"]);
  const n = protoCount(d);
  const over = it.prototype && n > (multi ? 2 : 1);
  return (
    <div className="ske">
      <label className="ck2">
        <input type="checkbox" checked={!!it.prototype} disabled={!dev && !it.prototype}
          onChange={(e) => put(e.target.checked ? { prototype: true } : { prototype: undefined, mods: undefined })} />
        試作型祭具にする
      </label>
      {it.prototype && !dev && <p className="nok warn">{PROTO_OFF}</p>}
      {over && <p className="nok warn">試作型祭具が{n}つあります。指定できるのは1つまでで、【複数企画】を修得していれば2つまでです。{multi ? "" : "（特技の欄に【複数企画】が見つかりません）"}</p>}
      {it.prototype && <p className="nok">試作用スロット：{more ? "4（【追加改造】）" : "2（【追加改造】を修得していれば4）"}。改造は【余暇】を1つ使って施します。スロット消費数は、改造の説明に書いておくと分かりやすいです。</p>}
    </div>
  );
}

export function ProtoBadge({ it, d }) {
  if (!it.prototype) return null;
  return <em className={`prototype${d && d.affiliation !== "祭具開発課" ? " off" : ""}`}><span>試作型</span>{d && d.affiliation !== "祭具開発課" ? "（対象外）" : ""}</em>;
}
