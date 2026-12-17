import { useState } from "react";
import { rebuildAutoTags } from "@/lib/tagUtils";

// タグ。分類・所属から自動で付くものは外せない。自分で付けたものは自由に増減できる
export default function EditTags({ d, t, manual, onChange }) {
  const [s, setS] = useState("");
  const auto = rebuildAutoTags(d, t).map((x) => x.name);
  const add = () => {
    const names = s.split(/[,、\s]+/).map((x) => x.trim()).filter((x) => x && !auto.includes(x) && !manual.includes(x));
    if (names.length) onChange([...manual, ...names]);
    setS("");
  };
  return (
    <div className="tags">
      <ul className="tg">
        {auto.map((x) => <li key={x} className="auto" title="分類・所属から自動で付くタグ">{x}</li>)}
        {manual.map((x) => (
          <li key={x}>{x}<button type="button" onClick={() => onChange(manual.filter((y) => y !== x))} aria-label={`${x}を外す`}>×</button></li>
        ))}
      </ul>
      <div className="tagin">
        <input type="text" value={s} placeholder="タグを入力（読点・スペースで区切って複数）" aria-label="追加するタグ"
          onChange={(e) => setS(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="press" onClick={add}>追加</button>
      </div>
    </div>
  );
}
