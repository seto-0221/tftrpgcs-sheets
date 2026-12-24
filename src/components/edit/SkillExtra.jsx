import { SKILL_CATS, catLabel, isExtension, extensionsOf } from "@/lib/skills";

const exName = (x, i) => x.name || `名称未記入の祓魔術 ${i + 1}`;

// 特技を開いたときの欄：カテゴリと、選択修得なら祓魔術の拡張スキルかどうか
export default function SkillExtra({ it, put, exorcism }) {
  const named = exorcism.filter((x) => x.id);
  const lost = it.extends && !named.some((x) => x.id === it.extends);
  return (
    <div className="skx">
      <div className="skc" role="radiogroup" aria-label={`${it.name || "特技"}のカテゴリ`}>
        {SKILL_CATS.map((c) => (
          <button type="button" key={c.key} role="radio" aria-checked={it.category === c.key} className={`press${it.category === c.key ? " on" : ""}`} title={c.hint}
            onClick={() => put(c.key === "select" ? { category: c.key } : { category: c.key, ext: undefined, extends: undefined })}>{c.label}</button>
        ))}
      </div>
      {it.category === "select" && (
        <div className="ske">
          <label className="ck2">
            <input type="checkbox" checked={!!it.extends || it.ext === true} disabled={!named.length}
              onChange={(e) => put(e.target.checked ? { ext: true, extends: named[0]?.id } : { ext: undefined, extends: undefined })} />
            祓魔術の拡張スキル
          </label>
          {(it.extends || it.ext) && (
            <select value={lost ? "" : it.extends || ""} aria-label="どの祓魔術の拡張スキルか" onChange={(e) => put({ extends: e.target.value || undefined })}>
              {lost && <option value="">（元の祓魔術が見つかりません）</option>}
              {named.map((x, i) => <option key={x.id} value={x.id}>{exName(x, i)}</option>)}
            </select>
          )}
          {!named.length && <p className="nok">拡張スキルにするには、先に祓魔術を追加してください。</p>}
        </div>
      )}
    </div>
  );
}

// 閉じているときの札：カテゴリと、拡張スキルならどの祓魔術のものか
export function SkillBadges({ it, exorcism }) {
  const ex = isExtension(it) ? exorcism.find((x) => x.id === it.extends) : null;
  return (
    <>
      {it.category && <em className="cat"><span>{catLabel(it.category)}</span></em>}
      {ex && <em className="extension"><span>拡張スキル</span>：{ex.name || "名称未記入"}</em>}
    </>
  );
}

// 祓魔術の側：その祓魔術の拡張スキル（特技の欄で書いたもの）を見せる。ここでは書き換えない
export function ExorcismLinks({ ex, skills, badgeOnly }) {
  const xs = extensionsOf(skills, ex);
  if (!xs.length) return null;
  if (badgeOnly) return xs.map((s, j) => <em key={j} className="extension"><span>拡張スキル</span>{s.name ? `：${s.name}` : ""}</em>);
  return (
    <div className="ela">
      {xs.map((s, j) => (
        <div className="elx extension ro" key={j}>
          <div className="elxh"><b>拡張スキル</b><small>特技の欄で編集</small></div>
          <p className="ron"><strong>{s.name || "名称未記入"}</strong>{s.description && <span>{s.description}</span>}</p>
        </div>
      ))}
    </div>
  );
}
