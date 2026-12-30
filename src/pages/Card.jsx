import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import "@fontsource/shippori-mincho-b1/800.css";
import "@fontsource/zen-antique/400.css";
import "@fontsource/yuji-syuku/400.css";
import "@fontsource/chakra-petch/600.css";
import "@fontsource/chakra-petch/700.css";
import "@fontsource/share-tech-mono/400.css";
import "@fontsource/noto-sans-jp/500.css";
import "@fontsource/noto-sans-jp/700.css";
import "@fontsource/noto-sans-jp/800.css";
import "@/components/card/card.css";
import V2Frame from "@/components/V2Frame";
import V2Loading from "@/components/V2Loading";
import CardStage from "@/components/card/CardStage";
import useSheets from "@/components/useSheets";
import { getSheet, sheetPath } from "@/lib/sheets";
import { redact } from "@/lib/vis";
import { cardModel, loadLayout, saveLayout, clearLayout, exportPng, SIZES, LINE_FONTS, stripsFor, DEFAULTS } from "@/lib/card";

// 紹介カード：シートから立ち絵ディスプレイ風の1枚を作る。配置はこの端末にだけ保存し、画像もブラウザの中で作る
export default function Card() {
  const [sp] = useSearchParams();
  const id = sp.get("id");
  const { data } = useSheets();
  const [hit, setHit] = useState(null);
  const [missing, setMissing] = useState(false);
  const [lay, setLay] = useState(() => loadLayout(id));
  const [all, setAll] = useState(false); // 持ち主だけ：非公開の項目も入れる
  const [busy, setBusy] = useState(false);
  const stageRef = useRef(null), stage2Ref = useRef(null);
  const boxRef = useRef(null);
  const [boxW, setBoxW] = useState(0);

  useEffect(() => {
    if (!data || !id) return;
    const x = data.items.find((y) => y.r.id === id);
    if (x) return setHit(x);
    getSheet(id).then((y) => (y ? setHit(y) : setMissing(true)), () => setMissing(true));
  }, [data, id]);
  useEffect(() => { setLay(loadLayout(id)); }, [id]);
  useEffect(() => { if (id) saveLayout(id, lay); }, [id, lay]);
  useLayoutEffect(() => {
    if (!boxRef.current) return;
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width));
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [hit]);

  const r = hit?.r;
  const isOwner = !!(r && data?.isOwner(r));
  const blocked = r && !r.is_public && !isOwner;
  // 既定は「誰でも見られる項目だけ」。鍵付き・非公開は「照会制限」と出す
  const view = useMemo(() => (r ? (isOwner && all ? r : redact(r, { owner: false, open: false })) : null), [r, isOwner, all]);
  const m = useMemo(() => (view ? cardModel(hit.t, view, r) : null), [view, hit, r]);
  const size = SIZES[lay.size] || SIZES.wide;
  // 一覧が表に収まらないときは続紙（2枚目）に分ける。中身や大きさが変わったら測り直す
  const splitKey = m ? JSON.stringify([lay.size, lay.strip, lay.show?.supply, m.supply.length, m.exorcism.length, m.skills.length, m.implements.length, m.attack?.length, m.special?.length, m.name]) : "";
  const [splitFor, setSplitFor] = useState("");
  const split = !!lay.twoPages || splitFor === splitKey;
  const scale = boxW ? Math.min(1, boxW / size.w) : 0.3;

  const set = (patch) => setLay((p) => ({ ...p, ...patch }));
  const setIn = (k, patch) => setLay((p) => ({ ...p, [k]: { ...p[k], ...patch } }));

  // 立ち絵を押したまま動かして位置を決める
  const onArtDown = (e) => {
    if (!m?.imgs.length) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, ox = lay.art.x, oy = lay.art.y;
    const move = (ev) => setIn("art", { x: Math.round(ox + (ev.clientX - sx) / scale), y: Math.round(oy + (ev.clientY - sy) / scale) });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const save = async () => {
    if (isOwner && all && !window.confirm("非公開・鍵付きの項目も入った画像になります。共有しても大丈夫か確かめてから使ってください。書き出しますか？")) return;
    setBusy(true);
    try {
      const base = `紹介カード_${m.name.replace(/[\\/:*?"<>|\s]+/g, "")}_${lay.size === "tall" ? "4x5" : "16x9"}`;
      await exportPng(stageRef.current, size, split ? `${base}_1.png` : `${base}.png`);
      if (split && stage2Ref.current) await exportPng(stage2Ref.current, size, `${base}_2.png`);
      toast.success(split ? "2枚の画像を保存しました" : "画像を保存しました");
    } catch {
      toast.error("画像を作れませんでした。立ち絵が外部サイトのURLだと書き出せないことがあります");
    } finally { setBusy(false); }
  };

  if (!id) return <V2Frame user={data?.user} active="ledger"><div className="wrap narrow cdp-msg"><h1>シートが指定されていません</h1><Link className="btn press" to="/ledger">台帳へ</Link></div></V2Frame>;
  return (
    <V2Frame user={data?.user} active="ledger">
      {!r && !missing && <V2Loading msg="紹介カードを組んでいます" />}
      {(missing || blocked) && (
        <div className="wrap narrow cdp-msg">
          <h1>{missing ? "シートが見つかりません" : "このシートは非公開です"}</h1>
          <Link className="btn press" to={r ? sheetPath(hit.t, r.id) : "/"}>{r ? "シートへ戻る" : "ホームへ"}</Link>
        </div>
      )}
      {r && !blocked && m && (
        <div className="cdp">
          <div className="cdp-head wrap">
            <Link to={sheetPath(hit.t, r.id)}>← シートへ戻る</Link>
            <h1>紹介カード<small>{m.name}</small></h1>
          </div>
          <div className="cdp-body wrap">
            <div className="cdp-prev" ref={boxRef}>
              <CardStage ref={stageRef} m={m} lay={lay} scale={scale} onArtDown={onArtDown} split={split} onSplit={() => setSplitFor(splitKey)} />
              {split && <>
                <p className="cdp-p2">2枚目（続紙）{!lay.twoPages && "：一覧が1枚に収まらないので、分けています"}</p>
                <CardStage ref={stage2Ref} m={m} lay={lay} scale={scale} onArtDown={onArtDown} page={2} />
              </>}
              <p className="cdp-note">立ち絵は、押したまま動かすと位置を変えられます。</p>
            </div>
            <div className="cdp-ctl">
              <button type="button" className="btn fill press cdp-save" onClick={save} disabled={busy}>{busy ? "画像を作っています…" : split ? "画像を保存（PNG・2枚）" : "画像を保存（PNG）"}</button>
              <p className="cdp-priv">画像はこの端末の中で作られ、サーバーには送られません。配置もこのブラウザにだけ保存されます。</p>

              <fieldset><legend>大きさ</legend>
                <div className="cdp-seg">{Object.entries(SIZES).map(([k, v]) => <button key={k} type="button" className={lay.size === k ? "on" : ""} aria-pressed={lay.size === k} onClick={() => set({ size: k })}>{v.n}</button>)}</div>
              </fieldset>

              <fieldset><legend>立ち絵</legend>
                {m.imgs.length > 1 && <label className="cdp-row">使う絵<select value={lay.img} onChange={(e) => set({ img: Number(e.target.value) })}>{m.imgs.map((_, i) => <option key={i} value={i}>{i + 1}枚目</option>)}</select></label>}
                <label className="cdp-row">拡大<input type="range" min="0.5" max="2" step="0.01" value={lay.art.scale} onChange={(e) => setIn("art", { scale: Number(e.target.value) })} /><output>{Math.round(lay.art.scale * 100)}%</output></label>
                <label className="cdp-chk"><input type="checkbox" checked={lay.art.flip} onChange={(e) => setIn("art", { flip: e.target.checked })} />左右を反転</label>
                <button type="button" className="cdp-link" onClick={() => set({ art: { ...DEFAULTS.art } })}>立ち絵の位置と大きさを戻す</button>
              </fieldset>

              <fieldset><legend>{m.kai ? "記録写真" : "証明写真"}の切り抜き</legend>
                <label className="cdp-row">拡大<input type="range" min="1" max="4" step="0.05" value={lay.photo.zoom} onChange={(e) => setIn("photo", { zoom: Number(e.target.value) })} /><output>{lay.photo.zoom.toFixed(1)}倍</output></label>
                <label className="cdp-row">左右<input type="range" min="0" max="100" value={lay.photo.x} onChange={(e) => setIn("photo", { x: Number(e.target.value) })} /></label>
                <label className="cdp-row">上下<input type="range" min="0" max="100" value={lay.photo.y} onChange={(e) => setIn("photo", { y: Number(e.target.value) })} /></label>
              </fieldset>

              <fieldset><legend>載せる内容</legend>
                <label className="cdp-row">短冊の欄<select value={lay.strip} onChange={(e) => set({ strip: e.target.value })}>{Object.entries(stripsFor(hit.t)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label className="cdp-chk"><input type="checkbox" checked={!!lay.twoPages} onChange={(e) => set({ twoPages: e.target.checked })} />一覧をいつも続紙（2枚目）に分ける</label>
                {[["line", "決め台詞"], ["photo", m.kai ? "記録写真" : "証明写真"], ["supply", "支給装備"], ["stamp", m.kai ? "記録済の印" : "照会済の印"], ["bigen", "背景の英字名"], ["bgbust", "背景の顔"]].map(([k, n]) => (
                  <label key={k} className="cdp-chk"><input type="checkbox" checked={lay.show[k]} onChange={(e) => setIn("show", { [k]: e.target.checked })} />{n}</label>
                ))}
                {!m.line && <p className="cdp-hint">決め台詞は、シートの編集の「基本情報」で入れられます。</p>}
              </fieldset>

              <fieldset><legend>決め台詞の書体</legend>
                <div className="cdp-seg">{Object.entries(LINE_FONTS).map(([k, v]) => <button key={k} type="button" className={lay.lineFont === k ? "on" : ""} aria-pressed={lay.lineFont === k} style={{ fontFamily: v.f }} onClick={() => set({ lineFont: k })}>{v.n}</button>)}</div>
              </fieldset>

              {isOwner && (
                <fieldset><legend>公開範囲</legend>
                  <label className="cdp-chk"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />鍵付き・非公開の項目も入れる（自分用）</label>
                  <p className="cdp-hint">ふだんは誰でも見られる項目だけを載せ、ほかは「照会制限」と出します。</p>
                </fieldset>
              )}
              <button type="button" className="cdp-link" onClick={() => { clearLayout(id); setLay(structuredClone(DEFAULTS)); }}>配置をすべて初期に戻す</button>
            </div>
          </div>
        </div>
      )}
    </V2Frame>
  );
}
