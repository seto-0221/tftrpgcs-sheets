// 枠いっぱいに立ち絵を収める
//   背景が透明な立ち絵：描かれている部分（透明な余白を除いた範囲）を、枠の下に揃えて大きく
//   背景のある絵（四隅が不透明）：枠を埋めるように切り抜く（顔が切れないよう上寄せ）
// 透明な余白は、アップロード時に詰める前の古い画像にも残っているので、表示のたびに測る（結果は覚えておく）
import { useState } from "react";

const cache = new Map();
function measure(el) {
  const W = 96, H = Math.max(1, Math.round((96 * el.naturalHeight) / el.naturalWidth));
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(el, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, A = (x, y) => d[(y * W + x) * 4 + 3];
  const corners = [A(0, 0), A(W - 1, 0), A(0, H - 1), A(W - 1, H - 1)];
  if (corners.every((v) => v > 250)) return { opaque: true };
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (A(x, y) > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { opaque: false, box: null };
  return { opaque: false, box: { x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H } };
}

// ratio：枠の 高さ÷幅（3:4 なら 4/3）
export default function FitArt({ src, ratio = 4 / 3, pad = 0.04, className = "" }) {
  const [m, setM] = useState(() => cache.get(src) || null);
  const [noCors, setNoCors] = useState(false); // 外部の画像で読み取りが許されないときは、そのまま収める
  const onLoad = (e) => {
    if (noCors) return setM({ fail: true });
    if (cache.has(src)) return setM(cache.get(src));
    let r;
    try { r = measure(e.currentTarget); } catch { r = { fail: true }; } // 読み取れない画像は、そのまま収める
    r.ar = e.currentTarget.naturalHeight / e.currentTarget.naturalWidth;
    cache.set(src, r); setM(r);
  };
  let style = { opacity: m ? 1 : 0 };
  if (m && m.opaque) style = { ...style, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 18%" };
  else if (m && m.box) {
    // 枠の幅を1として、描かれている範囲が枠に収まる倍率を求め、下揃え・左右中央に置く
    const bw = m.box.w, bh = m.box.h * m.ar; // 画像の幅を1としたときの、描かれている範囲の幅・高さ
    const s = Math.min((1 - pad * 2) / bw, (ratio - pad) / bh);
    const left = (1 - bw * s) / 2 - m.box.x * s;
    const top = ratio - bh * s - m.box.y * m.ar * s;
    style = { ...style, position: "absolute", width: `${s * 100}%`, maxWidth: "none", height: "auto", objectFit: "fill", left: `${left * 100}%`, top: `${(top / ratio) * 100}%` };
  } else if (m) style = { ...style, width: "100%", height: "100%", objectFit: "contain", objectPosition: "50% 100%" };
  return <img key={noCors ? "plain" : "cors"} src={src} alt="" crossOrigin={noCors ? undefined : "anonymous"} referrerPolicy="no-referrer" decoding="async" className={className} style={style} onLoad={onLoad} onError={() => !noCors && setNoCors(true)} />;
}
