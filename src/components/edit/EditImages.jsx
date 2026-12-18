import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { waitSession } from "@/lib/session";
import { uploadImage, probeUrl, thumbOf } from "@/lib/images";

// 立ち絵の追加・並べ替え・外す。先頭の1枚が一覧とコマの画像になる。
// 追加はファイルを送るか、別の場所に置いた画像のURLを貼るかの2通り
export default function EditImages({ urls, onChange, onUploaded }) {
  const [busy, setBusy] = useState("");
  const [link, setLink] = useState("");

  const add = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    const { user } = await waitSession();
    const up = [];
    for (const [n, file] of files.entries()) {
      setBusy(files.length > 1 ? `縮小して送信中… ${n + 1}/${files.length}` : "縮小して送信中…");
      if (!file.type.startsWith("image/")) { toast.error(`${file.name} は画像ではありません`); continue; }
      if (file.size > 30 * 1024 * 1024) { toast.error(`${file.name} は30MBを超えています`); continue; }
      try {
        up.push(await uploadImage(file, user.id));
      } catch {
        toast.error(`${file.name} を送れませんでした。もう一度試してください`);
      }
    }
    if (up.length) { onUploaded?.(up); onChange([...urls, ...up]); }
    setBusy("");
  };

  const addLink = async (e) => {
    e.preventDefault();
    const u = link.trim();
    if (!u) return;
    if (urls.includes(u)) return toast("その画像はもう入っています");
    setBusy("画像を確かめています…");
    const ok = await probeUrl(u);
    setBusy("");
    if (!ok) return toast.error("この画像は表示できませんでした。https:// で始まる、画像そのもののURLか確かめてください");
    onChange([...urls, u]);
    setLink("");
  };

  const move = (i) => { const n = [...urls]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); };
  return (
    <>
      <div className="imgs">
        {urls.map((u, i) => (
          <figure key={u}>
            <img src={thumbOf(u)} alt={`${i + 1}枚目`} referrerPolicy="no-referrer" />
            {i === 0 && <figcaption>メイン</figcaption>}
            <div>
              {i > 0 && <button type="button" className="press" onClick={() => move(i)}>前へ</button>}
              <button type="button" className="press" onClick={() => onChange(urls.filter((_, k) => k !== i))}>外す</button>
            </div>
          </figure>
        ))}
        <label className={`addimg${busy ? " busy" : ""}`}>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={add} disabled={!!busy} />
          <b>{busy || "＋ 立ち絵を追加"}</b>
          <small>背景が透過したPNGがきれいに出ます。自動で軽く縮めて保存します</small>
        </label>
      </div>
      <form className="imglink" onSubmit={addLink}>
        <label htmlFor="imglink">画像のURLで追加</label>
        <div>
          <input id="imglink" type="url" inputMode="url" placeholder="https://i.gyazo.com/…png" value={link} onChange={(e) => setLink(e.target.value)} disabled={!!busy} />
          <button type="submit" className="press" disabled={!!busy || !link.trim()}>URLを追加</button>
        </div>
        <small>GyazoやXなど、別の場所に置いた画像を使えます。元の画像が消えると、ここでも表示されなくなります</small>
      </form>
      <p className="imgrule">載せられるのは、自分で描いた絵か、描いた人に許可をもらった画像だけです。縮小や共有用カードへの切り抜きなど、表示のための加工をします。<Link to="/terms#s4" target="_blank">画像の扱い（利用規約）</Link></p>
    </>
  );
}
