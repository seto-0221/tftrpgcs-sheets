import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import "@/components/map/map.css";
import V2Frame from "@/components/V2Frame";
import V2Loading from "@/components/V2Loading";
import useSheets from "@/components/useSheets";
import { TOOLS, LIMIT, newMap, newFloor, resize, key, normalize, colName } from "@/lib/map/model";
import { drawBoard, cellAt } from "@/lib/map/render";
import { listMaps, getMap, putMap, deleteMap } from "@/lib/map/store";
import { exportBoardPng, exportFramePng, exportRoomZip, exportMapJson, readUnderlay } from "@/lib/map/export";

// 作戦図（タクティカル祓魔師の戦闘用マップ）を作る。保存はこの端末のブラウザの中だけ
export default function MapPage() {
  const [sp] = useSearchParams();
  const id = sp.get("id");
  const { data } = useSheets();
  return (
    <V2Frame user={data?.user} active="map">
      {id ? <Editor id={id} /> : <MapList />}
    </V2Frame>
  );
}

const fmt = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

function MapList() {
  const nav = useNavigate();
  const [maps, setMaps] = useState(null);
  const fileRef = useRef(null);
  const load = () => listMaps().then(setMaps, () => setMaps([]));
  useEffect(() => { load(); }, []);
  const create = async () => { const m = newMap(); await putMap(m); nav(`/map?id=${m.id}`); };
  const importFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try {
      const m = normalize(JSON.parse(await f.text()));
      if (!m) throw new Error();
      await putMap(m); toast.success("作戦図を読み込みました"); nav(`/map?id=${m.id}`);
    } catch { toast.error("作戦図ファイルとして読めませんでした"); }
  };
  const dup = async (m) => { const c = { ...structuredClone(m), id: newMap().id, name: `${m.name} のコピー`, created: Date.now() }; await putMap(c); load(); };
  const del = async (m) => { if (!window.confirm(`「${m.name}」を削除しますか？ この端末から消え、元に戻せません。`)) return; await deleteMap(m.id); load(); };
  return (
    <div className="wrap mp-list">
      <p className="mp-kick">環境庁 神祇部　作戦図</p>
      <h1>作戦図</h1>
      <p className="mp-lead">戦闘用のマス目マップを作り、画像やユドナリウム系の部屋データで書き出せます。作った作戦図はこの端末のブラウザにだけ保存されます（サーバーには送りません）。別の端末で続けるときは「作戦図ファイル」で持ち運んでください。</p>
      <div className="mp-acts">
        <button type="button" className="btn fill press" onClick={create}>新しい作戦図をつくる</button>
        <button type="button" className="btn press" onClick={() => fileRef.current?.click()}>作戦図ファイルを読み込む</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importFile} />
      </div>
      {!maps ? <V2Loading msg="作戦図を探しています" steps={["保管庫を開く", "作戦図を照合"]} />
        : maps.length === 0 ? <p className="mp-empty">この端末に保存された作戦図はまだありません。</p>
          : <ul className="mp-cards">{maps.map((m) => (
            <li key={m.id}>
              <Link to={`/map?id=${m.id}`} className="mp-card">
                <b>{m.name}</b>
                <span className="num">{m.w}×{m.h}マス　{m.floors.length}階層</span>
                <small className="num">更新 {fmt(m.updated)}</small>
              </Link>
              <div className="mp-cardacts">
                <button type="button" onClick={() => dup(m)}>複製</button>
                <button type="button" onClick={() => del(m)}>削除</button>
              </div>
            </li>))}</ul>}
    </div>
  );
}

function Editor({ id }) {
  const [map, setMap] = useState(null);
  const [missing, setMissing] = useState(false);
  const [fi, setFi] = useState(0);
  const [tool, setTool] = useState("wall");
  const [cell, setCell] = useState(36);
  const [sel, setSel] = useState(null); // { x, y } 選んだマス
  const [hover, setHover] = useState(null);
  const [saved, setSaved] = useState(true);
  const [busy, setBusy] = useState("");
  const [exCell, setExCell] = useState(50);
  const hist = useRef({ past: [], future: [] });
  const cv = useRef(null), scroller = useRef(null), underFile = useRef(null), labelInput = useRef(null);
  const underImg = useRef(null);
  const [underTick, setUnderTick] = useState(0);
  const drag = useRef(null);

  useEffect(() => { getMap(id).then((m) => (m ? (setMap(m), setExCell(m.cellPx || 50)) : setMissing(true)), () => setMissing(true)); }, [id]);
  // 自動保存
  useEffect(() => {
    if (!map) return;
    setSaved(false);
    const t = setTimeout(() => putMap(map).then(() => setSaved(true), () => toast.error("保存できませんでした。ブラウザの保存領域がいっぱいかもしれません")), 500);
    return () => clearTimeout(t);
  }, [map]);
  const floor = map?.floors[Math.min(fi, map.floors.length - 1)];
  // 下敷き画像の読み込み
  useEffect(() => {
    underImg.current = null;
    if (!floor?.under?.src) return setUnderTick((n) => n + 1);
    const i = new Image(); i.onload = () => { underImg.current = i; setUnderTick((n) => n + 1); }; i.src = floor.under.src;
  }, [floor?.under?.src]);

  // 変更：履歴に積んでから反映
  const commit = useCallback((fn) => {
    setMap((m) => { hist.current.past.push(m); if (hist.current.past.length > 80) hist.current.past.shift(); hist.current.future = []; return fn(m); });
  }, []);
  const live = useCallback((fn) => setMap((m) => fn(m)), []); // ドラッグ中（履歴は押した時に1回だけ）
  const setFloor = (m, f) => ({ ...m, floors: m.floors.map((x, i) => (i === fi ? f(x) : x)) });
  const undo = () => { const p = hist.current.past.pop(); if (p) { hist.current.future.push(map); setMap(p); } };
  const redo = () => { const n = hist.current.future.pop(); if (n) { hist.current.past.push(map); setMap(n); } };

  // 描画
  useLayoutEffect(() => {
    const c = cv.current;
    if (!c || !map || !floor) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = map.w * cell * dpr; c.height = map.h * cell * dpr;
    c.style.width = `${map.w * cell}px`; c.style.height = `${map.h * cell}px`;
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBoard(g, map, floor, cell, { underImg: underImg.current });
    const mark = (p, color, w) => { if (!p) return; g.strokeStyle = color; g.lineWidth = w; g.strokeRect(p.x * cell + w / 2, p.y * cell + w / 2, cell - w, cell - w); };
    if (hover && tool !== "pan") mark(hover, "rgba(200,40,46,.55)", 2);
    mark(sel, "#c8282e", 3);
  }, [map, floor, cell, hover, sel, tool, underTick]);

  // ちょうど収まる大きさ
  const fit = useCallback(() => {
    if (!map || !scroller.current) return;
    const w = scroller.current.clientWidth - 24;
    setCell(Math.max(12, Math.min(64, Math.floor(w / map.w))));
  }, [map?.w]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (map) fit(); }, [!!map]); // eslint-disable-line react-hooks/exhaustive-deps

  // キー操作：1〜6で道具、Ctrl+Zで戻す
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input,textarea,select")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
      const t = Object.entries(TOOLS).find(([, v]) => v.key === e.key);
      if (t && !e.ctrlKey && !e.metaKey && !e.altKey) setTool(t[0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (missing) return <div className="wrap mp-list"><h1>作戦図が見つかりません</h1><p className="mp-lead">この端末には保存されていないか、削除されました。</p><Link className="btn press" to="/map">作戦図の一覧へ</Link></div>;
  if (!map || !floor) return <V2Loading msg="作戦図を開いています" steps={["保管庫を開く", "盤面を展開"]} />;

  const cur = sel ? floor.cells[key(sel.x, sel.y)] : null;
  const labelAt = sel ? floor.labels.find((l) => l.x === sel.x && l.y === sel.y) : null;
  const pos = (e) => { const r = cv.current.getBoundingClientRect(); return cellAt(map, e.clientX - r.left, e.clientY - r.top, cell); };
  const paint = (p, mode) => live((m) => setFloor(m, (f) => {
    const k = key(p.x, p.y), cells = { ...f.cells };
    let labels = f.labels;
    if (mode === "wall") cells[k] = { t: "wall" };
    if (mode === "erase") { delete cells[k]; labels = labels.filter((l) => !(l.x === p.x && l.y === p.y)); }
    return { ...f, cells, labels };
  }));

  const onDown = (e) => {
    if (tool === "pan") {
      drag.current = { pan: true, x: e.clientX, y: e.clientY, sl: scroller.current.scrollLeft, st: scroller.current.scrollTop };
      e.currentTarget.setPointerCapture(e.pointerId); return;
    }
    const p = pos(e);
    if (!p) return;
    const k = key(p.x, p.y), c = floor.cells[k];
    if (tool === "wall" || tool === "erase") {
      // 遮蔽の道具は置くだけ（角から続けて引いても消えない）。右クリックで押したときだけ消す
      const mode = tool === "erase" || e.button === 2 ? "erase" : "wall";
      commit((m) => m); // 押した時点を履歴に
      drag.current = { mode, last: k };
      paint(p, mode);
      e.currentTarget.setPointerCapture(e.pointerId);
      setSel(null);
      return;
    }
    setSel(p);
    if (tool === "door") {
      commit((m) => setFloor(m, (f) => ({ ...f, cells: { ...f.cells, [k]: c?.t === "door" ? { ...c, open: !c.open } : { t: "door", open: false } } })));
    } else if (tool === "stairs") {
      if (c?.t !== "stairs") {
        const next = map.floors[fi + 1]?.name || map.floors[fi - 1]?.name || "";
        commit((m) => setFloor(m, (f) => ({ ...f, cells: { ...f.cells, [k]: { t: "stairs", dir: map.floors[fi + 1] || !map.floors[fi - 1] ? "up" : "down", to: next } } })));
      }
    } else if (tool === "label") {
      if (!floor.labels.some((l) => l.x === p.x && l.y === p.y)) {
        commit((m) => setFloor(m, (f) => ({ ...f, labels: [...f.labels, { id: newMap().id, x: p.x, y: p.y, text: "部屋" }] })));
      }
      setTimeout(() => { labelInput.current?.focus(); labelInput.current?.select(); }, 30);
    }
  };
  const onMove = (e) => {
    if (drag.current?.pan) {
      scroller.current.scrollLeft = drag.current.sl - (e.clientX - drag.current.x);
      scroller.current.scrollTop = drag.current.st - (e.clientY - drag.current.y);
      return;
    }
    const p = pos(e);
    setHover(p);
    if (drag.current?.mode && p) {
      const k = key(p.x, p.y);
      if (k !== drag.current.last) { drag.current.last = k; paint(p, drag.current.mode); }
    }
  };
  const onUp = () => { drag.current = null; };

  const setCellProp = (patch) => commit((m) => setFloor(m, (f) => ({ ...f, cells: { ...f.cells, [key(sel.x, sel.y)]: { ...f.cells[key(sel.x, sel.y)], ...patch } } })));
  const setLabel = (text) => live((m) => setFloor(m, (f) => ({ ...f, labels: f.labels.map((l) => (l.id === labelAt.id ? { ...l, text: text.slice(0, 30) } : l)) })));
  const removeSel = () => commit((m) => setFloor(m, (f) => { const cells = { ...f.cells }; delete cells[key(sel.x, sel.y)]; return { ...f, cells, labels: f.labels.filter((l) => !(l.x === sel.x && l.y === sel.y)) }; }));

  const addFloor = () => { commit((m) => ({ ...m, floors: [...m.floors, newFloor(`${m.floors.length + 1}F`)] })); setFi(map.floors.length); setSel(null); };
  const renameFloor = (name) => live((m) => setFloor(m, (f) => ({ ...f, name: name.slice(0, 12) })));
  const removeFloor = () => {
    if (map.floors.length < 2) return;
    if (!window.confirm(`「${floor.name}」を削除しますか？`)) return;
    commit((m) => ({ ...m, floors: m.floors.filter((_, i) => i !== fi) })); setFi(Math.max(0, fi - 1)); setSel(null);
  };
  const onUnder = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { const src = await readUnderlay(f); commit((m) => setFloor(m, (x) => ({ ...x, under: { src, opacity: 0.5, fit: "stretch" } }))); }
    catch { toast.error("画像を読み込めませんでした"); }
  };
  const run = async (label, fn) => { setBusy(label); try { await fn(); toast.success(`${label}を保存しました`); } catch { toast.error(`${label}を作れませんでした`); } finally { setBusy(""); } };

  return (
    <div className="mp-ed">
      <div className="mp-top wrap">
        <Link to="/map">← 作戦図の一覧</Link>
        <input className="mp-name" value={map.name} maxLength={40} aria-label="作戦図の名前" onChange={(e) => live((m) => ({ ...m, name: e.target.value }))} />
        <span className={`mp-saved${saved ? "" : " ing"}`} role="status">{saved ? "この端末に保存済み" : "保存中…"}</span>
      </div>

      <div className="mp-body wrap">
        <div className="mp-tools" role="toolbar" aria-label="道具">
          {Object.entries(TOOLS).map(([k, v]) => (
            <button key={k} type="button" className={`mp-tool mp-t-${k}${tool === k ? " on" : ""}`} aria-pressed={tool === k} title={`${v.n}（${v.key}）：${v.d}`} onClick={() => setTool(k)}>
              <ToolIcon k={k} /><span>{v.n}</span><kbd>{v.key}</kbd>
            </button>
          ))}
          <span className="mp-sep" />
          <button type="button" className="mp-tool mp-t-undo" onClick={undo} disabled={!hist.current.past.length} title="戻す（Ctrl+Z）"><ToolIcon k="undo" /><span>戻す</span></button>
          <button type="button" className="mp-tool mp-t-redo" onClick={redo} disabled={!hist.current.future.length} title="やり直す（Ctrl+Shift+Z）"><ToolIcon k="redo" /><span>やり直す</span></button>
        </div>

        <div className="mp-stage">
          <div className="mp-floors" role="tablist" aria-label="階層">
            {map.floors.map((f, i) => <button key={f.id} type="button" role="tab" aria-selected={i === fi} className={i === fi ? "on" : ""} onClick={() => { setFi(i); setSel(null); }}>{f.name}</button>)}
            <button type="button" className="mp-addf" onClick={addFloor}>＋ 階層を足す</button>
            <span className="mp-zoom">
              <button type="button" onClick={() => setCell((c) => Math.max(12, c - 6))} aria-label="縮小">−</button>
              <button type="button" onClick={fit}>全体</button>
              <button type="button" onClick={() => setCell((c) => Math.min(96, c + 6))} aria-label="拡大">＋</button>
            </span>
          </div>
          <div className="mp-scroll" ref={scroller}>
            <canvas ref={cv} className={`mp-cv mp-c-${tool}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={() => setHover(null)} onContextMenu={(e) => e.preventDefault()} />
          </div>
          <p className="mp-hint">{TOOLS[tool].d}{tool === "wall" && "。なぞると続けて置けます（パソコンでは右クリックでなぞると消せます）"}{hover && <span className="num">　{colName(hover.x)}{hover.y + 1}</span>}</p>
        </div>

        <aside className="mp-side">
          <section>
            <h2>選んだマス{sel && <span className="num">{colName(sel.x)}{sel.y + 1}</span>}</h2>
            {!sel && <p className="mp-note">扉・階段・文字の道具でマスを押すと、ここで細かく設定できます。</p>}
            {sel && cur?.t === "door" && (
              <div className="mp-seg">{[[false, "閉（射線が通らない）"], [true, "開（通れる・射線が通る）"]].map(([v, n]) => <button key={n} type="button" className={!!cur.open === v ? "on" : ""} aria-pressed={!!cur.open === v} onClick={() => setCellProp({ open: v })}>{n}</button>)}</div>
            )}
            {sel && cur?.t === "stairs" && <>
              <div className="mp-seg">{[["up", "上り"], ["down", "下り"]].map(([v, n]) => <button key={v} type="button" className={cur.dir === v ? "on" : ""} aria-pressed={cur.dir === v} onClick={() => setCellProp({ dir: v })}>{n}</button>)}</div>
              <label className="mp-f">行き先の階<input value={cur.to || ""} maxLength={12} list="mp-floorlist" onChange={(e) => live((m) => setFloor(m, (f) => ({ ...f, cells: { ...f.cells, [key(sel.x, sel.y)]: { ...cur, to: e.target.value } } })))} /></label>
              <datalist id="mp-floorlist">{map.floors.map((f) => <option key={f.id} value={f.name} />)}</datalist>
            </>}
            {sel && labelAt && <label className="mp-f">文字<input ref={labelInput} value={labelAt.text} maxLength={30} onChange={(e) => setLabel(e.target.value)} /></label>}
            {sel && cur?.t === "wall" && <p className="mp-note">遮蔽：通れず、射線も通りません。</p>}
            {sel && (cur || labelAt) && <button type="button" className="mp-link" onClick={removeSel}>このマスの中身を消す</button>}
            {sel && !cur && !labelAt && <p className="mp-note">何も置かれていないマスです。</p>}
          </section>

          <section>
            <h2>盤面</h2>
            <div className="mp-size">
              <label className="mp-f">横<input type="number" min={LIMIT.min} max={LIMIT.max} defaultValue={map.w} key={`w${map.w}`} onBlur={(e) => Number(e.target.value) !== map.w && commit((m) => resize(m, e.target.value, m.h))} /></label>
              <span>×</span>
              <label className="mp-f">縦<input type="number" min={LIMIT.min} max={LIMIT.max} defaultValue={map.h} key={`h${map.h}`} onBlur={(e) => Number(e.target.value) !== map.h && commit((m) => resize(m, m.w, e.target.value))} /></label>
              <span className="mp-unit">マス</span>
            </div>
            <p className="mp-note">{LIMIT.min}〜{LIMIT.max}マス。小さくすると、はみ出した部分は消えます。</p>
            <label className="mp-f">階層の名前<input value={floor.name} maxLength={12} onChange={(e) => renameFloor(e.target.value)} /></label>
            {map.floors.length > 1 && <button type="button" className="mp-link" onClick={removeFloor}>この階層を削除</button>}
          </section>

          <section>
            <h2>下敷き画像</h2>
            <p className="mp-note">背景の絵や写真を敷いて、その上にマスと地形を描けます。画像はこの端末の中だけで使います。</p>
            <button type="button" className="btn press mp-wide" onClick={() => underFile.current?.click()}>{floor.under ? "画像を差し替える" : "画像を選ぶ"}</button>
            <input ref={underFile} type="file" accept="image/*" hidden onChange={onUnder} />
            {floor.under && <>
              <label className="mp-row">濃さ<input type="range" min="0.1" max="1" step="0.05" value={floor.under.opacity} onChange={(e) => live((m) => setFloor(m, (f) => ({ ...f, under: { ...f.under, opacity: Number(e.target.value) } })))} /><output className="num">{Math.round(floor.under.opacity * 100)}%</output></label>
              <div className="mp-seg">{[["stretch", "盤面に合わせる"], ["contain", "比率を保つ"]].map(([v, n]) => <button key={v} type="button" className={floor.under.fit === v ? "on" : ""} aria-pressed={floor.under.fit === v} onClick={() => commit((m) => setFloor(m, (f) => ({ ...f, under: { ...f.under, fit: v } })))}>{n}</button>)}</div>
              <button type="button" className="mp-link" onClick={() => commit((m) => setFloor(m, (f) => ({ ...f, under: null })))}>下敷きを外す</button>
            </>}
          </section>

          <section>
            <h2>書き出す</h2>
            <label className="mp-row">1マス<select value={exCell} onChange={(e) => { setExCell(Number(e.target.value)); live((m) => ({ ...m, cellPx: Number(e.target.value) })); }}>{[32, 50, 64, 100].map((v) => <option key={v} value={v}>{v}px</option>)}</select></label>
            <button type="button" className="btn fill press mp-wide" disabled={!!busy} onClick={() => run("盤面の画像", () => exportBoardPng(map, floor, exCell))}>盤面の画像（PNG）</button>
            <p className="mp-note">余白なしで、1マスがちょうどの大きさ。ココフォリアなどの背景に。この階層だけを書き出します。</p>
            <button type="button" className="btn press mp-wide" disabled={!!busy} onClick={() => run("図面の画像", () => exportFramePng(map, floor, exCell))}>図面の画像（座標・表題つき）</button>
            <button type="button" className="btn press mp-wide" disabled={!!busy} onClick={() => run("部屋データ", () => exportRoomZip(map))}>ユドナリウム用の部屋データ（ZIP）</button>
            <p className="mp-note">全階層をテーブルとして入れます。ユドナリウムやAxeの「ZIP読込」で開いてください。</p>
            <button type="button" className="btn press mp-wide" disabled={!!busy} onClick={() => run("作戦図ファイル", async () => exportMapJson(map))}>作戦図ファイル（あとで続きを作る）</button>
            {busy && <p className="mp-note" role="status">{busy}を作っています…</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}

// 道具の印：盤面に描かれるものと同じ形にして、押す前に何が置かれるか分かるようにする
function ToolIcon({ k }) {
  const p = { width: 22, height: 22, viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.8 };
  if (k === "wall") return <svg {...p}><rect x="3" y="3" width="18" height="18" fill="currentColor" stroke="none" /><path d="M3 15L15 3M3 21L21 3M9 21L21 9" stroke="#fff" strokeOpacity=".35" /></svg>;
  if (k === "door") return <svg {...p}><path d="M3 12h3M18 12h3" strokeWidth="4" /><path d="M6 12h12" strokeWidth="3.4" /></svg>;
  if (k === "stairs") return <svg {...p}><rect x="4" y="4" width="16" height="16" /><path d="M4 8h16M4 12h16M4 16h16" strokeWidth="1.2" /><path d="M12 18V6m-3 3l3-3 3 3" strokeWidth="2" /></svg>;
  if (k === "label") return <svg {...p}><path d="M5 6h14M12 6v13" strokeWidth="2.4" /></svg>;
  if (k === "erase") return <svg {...p}><path d="M4 16l8-8 6 6-5 5H8z" /><path d="M10 19h10" /></svg>;
  if (k === "pan") return <svg {...p}><path d="M12 3v18M3 12h18M12 3l-3 3m3-3l3 3M12 21l-3-3m3 3l3-3M3 12l3-3m-3 3l3 3M21 12l-3-3m3 3l-3 3" /></svg>;
  if (k === "undo") return <svg {...p}><path d="M9 7L4 12l5 5" /><path d="M4 12h10a6 6 0 010 12" transform="translate(0 -6)" /></svg>;
  if (k === "redo") return <svg {...p}><path d="M15 7l5 5-5 5" /><path d="M20 12H10a6 6 0 000 12" transform="translate(0 -6)" /></svg>;
  return null;
}
