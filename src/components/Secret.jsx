import { createContext, useContext, useState } from "react";
import { MSG, canSee } from "@/lib/vis";

// シートの画面で、鍵を開けたかどうかと、開ける手段を配る。鍵は毎回（ページを開くたび）入れ直す
export const LockCtx = createContext({ owner: false, open: false, unlock: async () => false });
export const useLock = () => useContext(LockCtx);
export const useSee = () => { const c = useLock(); return (level) => canSee(level, c); };

// 見られない部分の代わりに出す。鍵付きなら、押すとその場でパスワードを入れられる
export function Secret({ level, block }) {
  const { unlock } = useLock();
  const [ask, setAsk] = useState(false);
  const [pw, setPw] = useState("");
  const [bad, setBad] = useState(false);
  const Tag = block ? "div" : "span";
  if (level === "private") return <Tag className={`secret${block ? " blk" : ""}`}>{MSG.private}</Tag>;
  const go = async (e) => { e.preventDefault(); const ok = await unlock(pw); setBad(!ok); if (ok) setPw(""); };
  return (
    <Tag className={`secret lk${block ? " blk" : ""}`}>
      {!ask
        ? <button type="button" className="sbtn" onClick={(e) => { e.stopPropagation(); setAsk(true); }}>{MSG.locked}</button>
        : (
          <form className="sform" onSubmit={go} onClick={(e) => e.stopPropagation()}>
            <span>{MSG.locked}</span>
            <input type="password" value={pw} autoFocus aria-label="パスワード" autoComplete="off" onChange={(e) => { setPw(e.target.value); setBad(false); }} />
            <button type="submit" className="press">開く</button>
            {bad && <em role="alert">パスワードが違います</em>}
          </form>
        )}
    </Tag>
  );
}

// 持ち主にだけ出す、公開範囲の小さな印
export function VisMark({ level }) {
  const { owner } = useLock();
  if (!owner || level === "public") return null;
  return <i className={`vmk ${level}`}>{level === "locked" ? "鍵付き" : "非公開"}</i>;
}
