// 背景の欄。欄ごとに公開・非公開を選べる。非公開の欄は持ち主だけが読める別の場所に保存される
export default function EditBackground({ sections, onChange }) {
  const set = (i, k, v) => onChange(sections.map((s, n) => (n === i ? { ...s, [k]: v } : s)));
  return (
    <div className="bgs">
      <p className="hint">非公開の欄は、あなたにだけ見える場所に分けて保存されます。公開シートでも他の人には読めません。</p>
      {sections.map((s, i) => (
        <div className={`bgi${s.is_public === false ? " priv" : ""}`} key={i}>
          <div className="seg" role="radiogroup" aria-label={`欄${i + 1}の公開設定`}>
            <button type="button" role="radio" aria-checked={s.is_public !== false} className={s.is_public !== false ? "on" : ""} onClick={() => set(i, "is_public", true)}>公開</button>
            <button type="button" role="radio" aria-checked={s.is_public === false} className={s.is_public === false ? "on" : ""} onClick={() => set(i, "is_public", false)}>非公開</button>
            <button type="button" className="del press" onClick={() => onChange(sections.filter((_, n) => n !== i))}>この欄を削除</button>
          </div>
          <textarea rows={6} value={s.content} aria-label={`背景 欄${i + 1}`} onChange={(e) => set(i, "content", e.target.value)} placeholder="経歴、性格、ほかのPCとの関係など" />
        </div>
      ))}
      <button type="button" className="addrow press" onClick={() => onChange([...sections, { content: "", is_public: true }])}>＋ 欄を追加</button>
    </div>
  );
}
