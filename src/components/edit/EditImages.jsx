import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { waitSession } from "@/lib/session";

// 立ち絵の追加・並べ替え・削除。先頭の1枚が一覧とコマの画像になる
export default function EditImages({ urls, onChange }) {
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    try {
      const { user } = await waitSession();
      const up = [];
      for (const file of files) {
        if (file.size > 8 * 1024 * 1024) { toast.error(`${file.name} は8MBを超えています`); continue; }
        const ext = (file.name.split(".").pop() || "png").toLowerCase();
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
        if (error) throw error;
        up.push(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl);
      }
      onChange([...urls, ...up]);
    } catch {
      toast.error("画像を送れませんでした。もう一度試してください");
    }
    setBusy(false);
  };
  const move = (i) => { const n = [...urls]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); };
  return (
    <div className="imgs">
      {urls.map((u, i) => (
        <figure key={u}>
          <img src={u} alt={`${i + 1}枚目`} />
          {i === 0 && <figcaption>メイン</figcaption>}
          <div>
            {i > 0 && <button type="button" className="press" onClick={() => move(i)}>前へ</button>}
            <button type="button" className="press" onClick={() => onChange(urls.filter((_, k) => k !== i))}>外す</button>
          </div>
        </figure>
      ))}
      <label className={`addimg${busy ? " busy" : ""}`}>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={add} disabled={busy} />
        <b>{busy ? "送信中…" : "＋ 立ち絵を追加"}</b>
        <small>背景が透過したPNGがきれいに出ます（8MBまで）</small>
      </label>
    </div>
  );
}
