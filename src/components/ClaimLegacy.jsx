import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { invalidateSheets } from "@/lib/sheets";

// 旧サイト（Base44版）の引き継ぎコードで、旧サイトで作ったシートを自分のものにする
export default function ClaimLegacy({ onDone, initialCode = "", lead = true }) {
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.rpc("claim_legacy", { code });
    setBusy(false);
    if (error) return toast.error("引き継げませんでした。通信を確かめて、もう一度押してください");
    if (data < 0) return toast.error("コードが正しくありません。旧サイトに表示されたとおりに入力してください");
    invalidateSheets();
    setCode("");
    if (data === 0) toast("このコードのシートは、すでに引き継ぎ済みです");
    else { toast.success(`${data}件のシートを引き継ぎました`); onDone?.(); }
  };
  return (
    <form className="claim" onSubmit={submit}>
      {lead && <p className="lead">旧サイトで作ったシートは、こちらにも移してあります。旧サイトの「引き継ぎ」ページに出るコードを入れると、あなたのシートになって編集できるようになります。</p>}
      <div>
        <input className="mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label="引き継ぎコード" maxLength={24} />
        <button type="submit" className="fill press" disabled={busy || code.replace(/[^0-9A-Za-z]/g, "").length !== 16}>{busy ? "確認中…" : "引き継ぐ"}</button>
      </div>
      <a href="https://tftrpgcharactersheet-informal.base44.app/Transfer" target="_blank" rel="noreferrer">旧サイトでコードを確かめる</a>
    </form>
  );
}
