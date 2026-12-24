import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { createSheet, deleteSheet } from "@/lib/sheets";
import { splitSections, saveNote } from "@/lib/privateNotes";
import { removeImages } from "@/lib/images";

// 公開設定・複製・削除
export default function EditDanger({ t, d, secs, set, children }) {
  const nav = useNavigate();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const dup = async () => {
    setBusy(true);
    try {
      const { publicSections, privateTexts } = splitSections(secs);
      const c = await createSheet(t, { ...d, lock: undefined, background_sections: publicSections, name: `${d.name}（複製）`, is_public: false });
      await saveNote(t, c.r.id, null, privateTexts);
      toast.success("非公開の複製を作りました");
      nav(`/edit?type=${t}&id=${c.r.id}`);
    } catch {
      toast.error("複製できませんでした");
    }
    setBusy(false);
  };
  const del = async () => {
    setBusy(true);
    try {
      await deleteSheet(d.id);
      await removeImages(d.avatar_urls || []);
      toast.success("削除しました");
      nav("/");
    } catch {
      toast.error("削除できませんでした");
      setBusy(false);
    }
  };
  return (
    <div className="ctl">
      <div className="seg" role="radiogroup" aria-label="公開設定">
        <button type="button" role="radio" aria-checked={!!d.is_public} className={d.is_public ? "on" : ""} onClick={() => set("is_public", true)}>公開（台帳に載る）</button>
        <button type="button" role="radio" aria-checked={!d.is_public} className={!d.is_public ? "on" : ""} onClick={() => set("is_public", false)}>非公開</button>
      </div>
      <p className="hint">公開設定は「保存」を押したときに切り替わります。</p>
      {children}
      <div className="two">
        <button type="button" className="btn press" onClick={dup} disabled={busy}>このシートを複製</button>
        <button type="button" className="btn danger press" onClick={() => setAsk(true)} disabled={busy}>このシートを削除</button>
      </div>
      {ask && (
        <div className="confirm" role="alertdialog" aria-labelledby="delt">
          <p id="delt"><b>「{d.name}」を削除します。</b>元に戻せません。非公開の背景欄も一緒に消えます。</p>
          <div className="two">
            <button type="button" className="btn press" onClick={() => setAsk(false)}>やめる</button>
            <button type="button" className="btn danger fill press" onClick={del} disabled={busy}>削除する</button>
          </div>
        </div>
      )}
    </div>
  );
}
