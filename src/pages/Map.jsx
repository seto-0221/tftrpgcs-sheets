import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import "@/components/map/map.css";
import V2Frame from "@/components/V2Frame";
import V2Loading from "@/components/V2Loading";
import { useSession } from "@/lib/session";
import { TOOLS, LIMIT, DIRS, DIR_NAME, CELL_PX, newMap, newFloor, resize, key, normalize, colName, doorAxis, normRect, inRect, takeRect, clearRect, putClip, PALETTE, isHex, alphaOf } from "@/lib/map/model";
import { drawBoard, drawSelection, cellAt } from "@/lib/map/render";
import { listMaps, getMap, putMap, deleteMap } from "@/lib/map/store";
import { exportBoardPng, exportFramePng, exportRoomZip, exportMapJson, readUnderlay } from "@/lib/map/export";

// 作戦図（タクティカル祓魔師の戦闘用マップ）を作る。保存はこの端末のブラウザの中だけ
export default function MapPage() {
  const [sp] = useSearchParams();
  const id = sp.get("id");
  // ヘッダーのログイン表示だけ。シートの一覧は読まない（作戦図はサーバーを使わない）
  const { user } = useSession();
  return (
    <V2Frame user={user} active="map">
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
  const [map, setMapState] = useState(null);
  const [missing, setMissing] = useState(false);
  const [fi, setFi] = useState(0);
  const [tool, setToolState] = useState("select");
  const [cell, setCell] = useState(36);
  const [sel, setSel] = useState(null);   // 扉・階段・文字の道具で押したマス
  // 塗りの色。最後に使った色と、最近使った色（6つ）はこのブラウザに残す
  const [color, setColorRaw] = useState(() => { try { const c = localStorage.getItem("tfcs.map.color"); return isHex(c) ? c : PALETTE[0][0]; } catch { return PALETTE[0][0]; } });
  const [recent, setRecent] = useState(() => { try { return (JSON.parse(localStorage.getItem("tfcs.map.recent") || "[]") || []).filter(isHex).slice(0, 6); } catch { return []; } });
  const [hex, setHex] = useState(color);
  const setColor = (c) => {
    if (!isHex(c)) return;
    c = c.toLowerCase();
    setColorRaw(c); setHex(c);
    try { localStorage.setItem("tfcs.map.color", c); } catch { /* 保存できなくても続ける */ }
  };
  const remember = (c) => setRecent((r) => { const n = [c, ...r.filter((x) => x !== c)].slice(0, 6); try { localStorage.setItem("tfcs.map.recent", JSON.stringify(n)); } catch { /* 同上 */ } return n; });
  const [area, setArea] = useState(null); // 選択の道具で選んだ範囲 { x, y, w, h }
  const [flo, setFlo] = useState(null);   // 持ち上げて動かしている中身 { clip, x, y }
  const [hover, setHover] = useState(null);
  const [saved, setSaved] = useState(true);
  const [busy, setBusy] = useState("");
  const [hasClip, setHasClip] = useState(false);
  const mapRef = useRef(null);
  const hist = useRef({ past: [], future: [] });
  const clipRef = useRef(null);
  const cv = useRef(null), scroller = useRef(null), underFile = useRef(null), labelInput = useRef(null);
  const underImg = useRef(null);
  const [underTick, setUnderTick] = useState(0);
  const drag = useRef(null);

  // 盤面の更新。record=true のときだけ「戻す」の履歴に積む
  const apply = useCallback((next, record) => {
    if (record && mapRef.current) {
      hist.current.past.push(mapRef.current);
      if (hist.current.past.length > 100) hist.current.past.shift();
      hist.current.future = [];
    }
    mapRef.current = next;
    setMapState(next);
  }, []);

  useEffect(() => { getMap(id).then((m) => (m ? (mapRef.current = m, setMapState(m)) : setMissing(true)), () => setMissing(true)); }, [id]);
  // 自動保存
  useEffect(() => {
    if (!map) return;
    setSaved(false);
    const t = setTimeout(() => putMap(map).then(() => setSaved(true), () => toast.error("保存できませんでした。ブラウザの保存領域がいっぱいかもしれません")), 600);
    return () => clearTimeout(t);
  }, [map]);
  const fIndex = map ? Math.min(fi, map.floors.length - 1) : 0;
  const floor = map?.floors[fIndex];
  useEffect(() => {
    underImg.current = null;
    if (!floor?.under?.src) return setUnderTick((n) => n + 1);
    const i = new Image(); i.onload = () => { underImg.current = i; setUnderTick((n) => n + 1); }; i.src = floor.under.src;
  }, [floor?.under?.src]);

  const withFloor = (m, fn) => ({ ...m, floors: m.floors.map((x, i) => (i === fIndex ? fn(x) : x)) });
  const edit = (fn, record = true) => apply(withFloor(mapRef.current, fn), record);

  // 持ち上げている中身を盤面に置く（持ち上げた時点で履歴に積んであるので、ここでは積まない）
  const settle = () => {
    if (!flo) return null;
    const r = { x: flo.x, y: flo.y, w: flo.clip.w, h: flo.clip.h };
    apply(withFloor(mapRef.current, (f) => putClip(f, flo.clip, flo.x, flo.y, mapRef.current)), false);
    setFlo(null);
    return r;
  };
  const clearPick = () => { settle(); setArea(null); };
  const setTool = (t) => { if (t !== tool) { clearPick(); setSel(null); } setToolState(t); };

  const undo = () => {
    if (flo) setFlo(null);
    const p = hist.current.past.pop();
    if (p) { hist.current.future.push(mapRef.current); mapRef.current = p; setMapState(p); }
    setArea(null); setSel(null);
  };
  const redo = () => {
    const n = hist.current.future.pop();
    if (n) { settle(); hist.current.past.push(mapRef.current); mapRef.current = n; setMapState(n); }
  };

  // 範囲の操作
  const curRect = flo ? { x: flo.x, y: flo.y, w: flo.clip.w, h: flo.clip.h } : area;
  const copy = () => {
    const clip = flo ? flo.clip : area ? takeRect(floor, area) : null;
    if (!clip) return;
    clipRef.current = structuredClone(clip); setHasClip(true);
    toast.success(`${clip.w}×${clip.h}マスをコピーしました`);
  };
  const del = () => {
    if (flo) { setFlo(null); setArea(null); return; } // 持ち上げた時点で元の場所からは消えている
    if (area) { edit((f) => clearRect(f, area)); }
  };
  const cut = () => { copy(); del(); };
  const paste = () => {
    const clip = clipRef.current;
    if (!clip || !map) return;
    settle();
    const base = area || (hover ? { x: hover.x, y: hover.y } : { x: 0, y: 0 });
    const x = Math.max(0, Math.min(map.w - clip.w, base.x)), y = Math.max(0, Math.min(map.h - clip.h, base.y));
    apply(mapRef.current, true); // 貼る前を履歴に
    setFlo({ clip: structuredClone(clip), x, y }); setArea(null);
    setToolState("select");
  };
  const lift = () => {
    if (flo || !area) return;
    const clip = takeRect(floor, area);
    apply(withFloor(mapRef.current, (f) => clearRect(f, area)), true);
    setFlo({ clip, x: area.x, y: area.y });
    return clip;
  };
  const nudge = (dx, dy) => {
    if (!flo && !area) return;
    let f = flo;
    if (!f) { const clip = lift(); f = { clip, x: area.x, y: area.y }; }
    const x = Math.max(0, Math.min(map.w - f.clip.w, f.x + dx)), y = Math.max(0, Math.min(map.h - f.clip.h, f.y + dy));
    setFlo({ ...f, x, y });
  };
  // 扉・階段の向きを回す
  const rotateSel = () => {
    if (!sel) return;
    const c = floor.cells[key(sel.x, sel.y)];
    if (c?.t === "door") edit((f) => ({ ...f, cells: { ...f.cells, [key(sel.x, sel.y)]: { ...c, axis: (c.axis || doorAxis(f.cells, sel.x, sel.y)) === "h" ? "v" : "h" } } }));
    if (c?.t === "stairs") edit((f) => ({ ...f, cells: { ...f.cells, [key(sel.x, sel.y)]: { ...c, dir: DIRS[(DIRS.indexOf(c.dir || "n") + 1) % 4] } } }));
  };

  // 描画
  useLayoutEffect(() => {
    const c = cv.current;
    if (!c || !map || !floor) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = map.w * cell * dpr; c.height = map.h * cell * dpr;
    c.style.width = `${map.w * cell}px`; c.style.height = `${map.h * cell}px`;
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const shown = flo ? putClip(floor, flo.clip, flo.x, flo.y, map) : floor;
    drawBoard(g, map, shown, cell, { underImg: underImg.current });
    const mark = (p, color, w) => { if (!p) return; g.strokeStyle = color; g.lineWidth = w; g.strokeRect(p.x * cell + w / 2, p.y * cell + w / 2, cell - w, cell - w); };
    if (hover && tool !== "pan" && tool !== "select") mark(hover, "rgba(200,40,46,.55)", 2);
    if (tool !== "select") mark(sel, "#c8282e", 3);
    drawSelection(g, curRect, cell, !!flo);
  }, [map, floor, cell, hover, sel, tool, underTick, flo, area]); // eslint-disable-line react-hooks/exhaustive-deps

  const fit = useCallback(() => {
    if (!mapRef.current || !scroller.current) return;
    const w = scroller.current.clientWidth - 24;
    setCell(Math.max(12, Math.min(64, Math.floor(w / mapRef.current.w))));
  }, []);
  useEffect(() => { if (map) fit(); }, [!!map]); // eslint-disable-line react-hooks/exhaustive-deps

  // キー操作
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input,textarea,select")) return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (mod && k === "y") { e.preventDefault(); redo(); return; }
      if (mod && k === "c") { if (curRect) { e.preventDefault(); copy(); } return; }
      if (mod && k === "x") { if (curRect) { e.preventDefault(); cut(); } return; }
      if (mod && k === "v") { e.preventDefault(); paste(); return; }
      if (mod || e.altKey) return;
      if ((k === "delete" || k === "backspace") && curRect) { e.preventDefault(); del(); return; }
      if (k === "escape") { clearPick(); setSel(null); return; }
      if (k === "enter" && flo) { const r = settle(); setArea(r); return; }
      const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
      if (arrows[k] && curRect) { e.preventDefault(); nudge(...arrows[k]); return; }
      if (k === "r") { rotateSel(); return; }
      const t = Object.entries(TOOLS).find(([, v]) => v.key === e.key);
      if (t) setTool(t[0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (missing) return <div className="wrap mp-list"><h1>作戦図が見つかりません</h1><p className="mp-lead">この端末には保存されていないか、削除されました。</p><Link className="btn press" to="/map">作戦図の一覧へ</Link></div>;
  if (!map || !floor) return <V2Loading msg="作戦図を開いています" steps={["保管庫を開く", "盤面を展開"]} />;

  const cur = sel ? floor.cells[key(sel.x, sel.y)] : null;
  const labelAt = sel ? floor.labels.find((l) => l.x === sel.x && l.y === sel.y) : null;
  const pos = (e, clampIn) => {
    const r = cv.current.getBoundingClientRect();
    if (clampIn) {
      const x = Math.max(0, Math.min(map.w - 1, Math.floor((e.clientX - r.left) / cell))), y = Math.max(0, Math.min(map.h - 1, Math.floor((e.clientY - r.top) / cell)));
      return { x, y };
    }
    return cellAt(map, e.clientX - r.left, e.clientY - r.top, cell);
  };
  const paint = (p, mode) => edit((f) => {
    const k = key(p.x, p.y), cells = { ...f.cells };
    let labels = f.labels;
    if (mode === "wall") cells[k] = { t: "wall" };
    const paintL = { ...(f.paint || {}) };
    if (mode === "erase") { delete cells[k]; delete paintL[k]; labels = labels.filter((l) => !(l.x === p.x && l.y === p.y)); }
    if (mode === "color") paintL[k] = color;
    if (mode === "uncolor") delete paintL[k];
    return { ...f, cells, labels, paint: paintL };
  }, false);

  const onDown = (e) => {
    if (tool === "pan") {
      drag.current = { pan: true, x: e.clientX, y: e.clientY, sl: scroller.current.scrollLeft, st: scroller.current.scrollTop };
      e.currentTarget.setPointerCapture(e.pointerId); return;
    }
    if (tool === "select") {
      const p = pos(e, true);
      e.currentTarget.setPointerCapture(e.pointerId);
      if (flo && inRect(curRect, p)) { drag.current = { move: true, sx: p.x, sy: p.y, ox: flo.x, oy: flo.y, clip: flo.clip }; return; }
      if (!flo && area && inRect(area, p)) {
        const clip = lift();
        drag.current = { move: true, sx: p.x, sy: p.y, ox: area.x, oy: area.y, clip }; return;
      }
      settle();
      drag.current = { rect: true, a: p };
      setArea({ x: p.x, y: p.y, w: 1, h: 1 });
      return;
    }
    const p = pos(e);
    if (!p) return;
    const k = key(p.x, p.y), c = floor.cells[k];
    // スポイト：塗りの道具で Alt（Option）を押しながらマスを押すと、その色を拾う
    if (tool === "paint" && e.altKey) { const c0 = floor.paint?.[k]; if (c0) { setColor(c0); toast(`${c0} を拾いました`); } return; }
    if (tool === "wall" || tool === "erase" || tool === "paint") {
      const mode = tool === "paint" ? (e.button === 2 ? "uncolor" : "color") : tool === "erase" || e.button === 2 ? "erase" : "wall";
      if (mode === "color") remember(color);
      apply(mapRef.current, true); // 押した時点を履歴に
      drag.current = { mode, last: k };
      paint(p, mode);
      e.currentTarget.setPointerCapture(e.pointerId);
      setSel(null);
      return;
    }
    setSel(p);
    if (tool === "door") {
      edit((f) => ({ ...f, cells: { ...f.cells, [k]: c?.t === "door" ? { ...c, open: !c.open } : { t: "door", open: false, axis: doorAxis(f.cells, p.x, p.y), flip: false } } }));
    } else if (tool === "stairs") {
      edit((f) => ({ ...f, cells: { ...f.cells, [k]: c?.t === "stairs" ? { ...c, dir: DIRS[(DIRS.indexOf(c.dir || "n") + 1) % 4] } : { t: "stairs", dir: "n" } } }));
    } else if (tool === "label") {
      if (!floor.labels.some((l) => l.x === p.x && l.y === p.y)) edit((f) => ({ ...f, labels: [...f.labels, { id: newMap().id, x: p.x, y: p.y, text: "部屋" }] }));
      setTimeout(() => { labelInput.current?.focus(); labelInput.current?.select(); }, 30);
    }
  };
  const onMove = (e) => {
    const d = drag.current;
    if (d?.pan) {
      scroller.current.scrollLeft = d.sl - (e.clientX - d.x);
      scroller.current.scrollTop = d.st - (e.clientY - d.y);
      return;
    }
    if (d?.rect) { setArea(normRect(d.a, pos(e, true))); return; }
    if (d?.move) {
      const p = pos(e, true);
      const x = Math.max(0, Math.min(map.w - d.clip.w, d.ox + p.x - d.sx)), y = Math.max(0, Math.min(map.h - d.clip.h, d.oy + p.y - d.sy));
      setFlo((f) => (f && (f.x !== x || f.y !== y) ? { ...f, x, y } : f));
      return;
    }
    const p = pos(e);
    setHover((h) => (h?.x === p?.x && h?.y === p?.y ? h : p));
    if (d?.mode && p) {
      const k = key(p.x, p.y);
      if (k !== d.last) { d.last = k; paint(p, d.mode); }
    }
  };
  const onUp = () => { drag.current = null; };

  const setCellProp = (patch) => edit((f) => ({ ...f, cells: { ...f.cells, [key(sel.x, sel.y)]: { ...f.cells[key(sel.x, sel.y)], ...patch } } }));
  const setLabel = (text) => edit((f) => ({ ...f, labels: f.labels.map((l) => (l.id === labelAt.id ? { ...l, text: text.slice(0, 30) } : l)) }), false);
  const removeSel = () => edit((f) => { const cells = { ...f.cells }; delete cells[key(sel.x, sel.y)]; return { ...f, cells, labels: f.labels.filter((l) => !(l.x === sel.x && l.y === sel.y)) }; });

  const goFloor = (i) => { clearPick(); setSel(null); setFi(i); };
  const addFloor = () => { clearPick(); apply({ ...mapRef.current, floors: [...mapRef.current.floors, newFloor(`${mapRef.current.floors.length + 1}F`)] }, true); setFi(map.floors.length); setSel(null); };
  const renameFloor = (name) => edit((f) => ({ ...f, name: name.slice(0, 12) }), false);
  const removeFloor = () => {
    if (map.floors.length < 2 || !window.confirm(`「${floor.name}」を削除しますか？`)) return;
    clearPick();
    apply({ ...mapRef.current, floors: mapRef.current.floors.filter((_, i) => i !== fIndex) }, true); setFi(Math.max(0, fIndex - 1)); setSel(null);
  };
  const onUnder = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { const src = await readUnderlay(f); edit((x) => ({ ...x, under: { src, opacity: 0.5, fit: "stretch" } })); }
    catch { toast.error("画像を読み込めませんでした"); }
  };
  const run = async (label, fn) => { settle(); setBusy(label); try { await fn(); toast.success(`${label}を保存しました`); } catch { toast.error(`${label}を作れませんでした`); } finally { setBusy(""); } };
  const exCell = CELL_PX.includes(map.cellPx) ? map.cellPx : 96;

  return (
    <div className="mp-ed">
      <div className="mp-top wrap">
        <Link to="/map">← 作戦図の一覧</Link>
        <input className="mp-name" value={map.name} maxLength={40} aria-label="作戦図の名前" onChange={(e) => apply({ ...mapRef.current, name: e.target.value }, false)} />
        <span className={`mp-saved${saved ? "" : " ing"}`} role="status"><i aria-hidden="true" />{saved ? "保存済み" : "保存中"}</span>
      </div>

      <div className="mp-body wrap">
        <div className="mp-tools" role="toolbar" aria-label="道具">
          {Object.entries(TOOLS).map(([k, v]) => (
            <button key={k} type="button" className={`mp-tool${tool === k ? " on" : ""}`} aria-pressed={tool === k} title={`${v.n}（${v.key}）：${v.d}`} onClick={() => setTool(k)}>
              <ToolIcon k={k} /><span>{v.n}</span><kbd>{v.key}</kbd>
            </button>
          ))}
          <span className="mp-sep" />
          <button type="button" className="mp-tool" onClick={undo} disabled={!hist.current.past.length && !flo} title="戻す（Ctrl+Z）"><ToolIcon k="undo" /><span>戻す</span></button>
          <button type="button" className="mp-tool" onClick={redo} disabled={!hist.current.future.length} title="やり直す（Ctrl+Shift+Z）"><ToolIcon k="redo" /><span>やり直す</span></button>
        </div>

        <div className="mp-stage">
          <div className="mp-floors" role="tablist" aria-label="階層">
            {map.floors.map((f, i) => <button key={f.id} type="button" role="tab" aria-selected={i === fIndex} className={i === fIndex ? "on" : ""} onClick={() => goFloor(i)}>{f.name}</button>)}
            <button type="button" className="mp-addf" onClick={addFloor}>＋ 階層を足す</button>
            <span className="mp-zoom">
              <button type="button" onClick={() => setCell((c) => Math.max(12, c - 6))} aria-label="縮小">−</button>
              <button type="button" onClick={fit}>全体</button>
              <button type="button" onClick={() => setCell((c) => Math.min(96, c + 6))} aria-label="拡大">＋</button>
            </span>
          </div>
          <div className="mp-selbar" aria-label="範囲の操作">
            <span className="mp-selinfo num">{curRect ? `${colName(curRect.x)}${curRect.y + 1}〜${colName(curRect.x + curRect.w - 1)}${curRect.y + curRect.h}（${curRect.w}×${curRect.h}）` : "範囲未選択"}</span>
            <button type="button" onClick={copy} disabled={!curRect}>コピー</button>
            <button type="button" onClick={cut} disabled={!curRect}>切り取り</button>
            <button type="button" onClick={paste} disabled={!hasClip}>貼り付け</button>
            <button type="button" onClick={del} disabled={!curRect}>削除</button>
            <button type="button" onClick={() => { const r = settle(); setArea(r); }} disabled={!flo}>確定</button>
          </div>
          <div className="mp-scroll" ref={scroller}>
            <canvas ref={cv} className={`mp-cv mp-c-${tool}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={() => setHover(null)} onContextMenu={(e) => e.preventDefault()} />
          </div>
          <div className="mp-hint"><p>{TOOLS[tool].d}{tool === "wall" && "。パソコンでは右クリックでなぞると消せます"}{tool === "paint" && "。右クリックでなぞると色を消し、Alt（Option）を押しながら押すとその色を拾います"}</p><span className="num">{hover ? `${colName(hover.x)}${hover.y + 1}` : ""}</span></div>
        </div>

        <aside className="mp-side">
          {tool === "paint" && <section className="mp-paint">
            <h2>塗りの色<span className="mp-cur" style={{ background: color }} aria-hidden="true" /><span className="num">{color}</span></h2>
            <div className="mp-pal" role="group" aria-label="色を選ぶ">
              {PALETTE.map(([c, n]) => <button key={c} type="button" className={color === c ? "on" : ""} aria-pressed={color === c} title={`${n}　${c}`} aria-label={n} style={{ background: c }} onClick={() => setColor(c)} />)}
            </div>
            {recent.filter((c) => !PALETTE.some(([p]) => p === c)).length > 0 && <>
              <p className="mp-note">最近使った色</p>
              <div className="mp-pal" role="group" aria-label="最近使った色">{recent.filter((c) => !PALETTE.some(([p]) => p === c)).map((c) => <button key={c} type="button" className={color === c ? "on" : ""} aria-pressed={color === c} title={c} aria-label={c} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
            </>}
            <div className="mp-hex">
              <input type="color" value={color} aria-label="色を選ぶ" onChange={(e) => setColor(e.target.value)} />
              <label className="mp-f">カラーコード<input className="num" value={hex} maxLength={7} spellCheck={false} placeholder="#e9483b" onChange={(e) => { let v = e.target.value.trim(); if (v && !v.startsWith("#")) v = `#${v}`; setHex(v); if (/^#[0-9a-f]{3}$/i.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`; if (isHex(v)) setColor(v); }} /></label>
            </div>
            {hex && !isHex(hex) && !/^#[0-9a-f]{3}$/i.test(hex) && <p className="mp-warn">#と6桁（例：#4a90d9）か3桁（#49d）で入れてください</p>}
            <label className="mp-f">濃さ<span className="mp-range"><input type="range" min="0.15" max="1" step="0.05" value={alphaOf(map.paintAlpha)} onChange={(e) => apply({ ...mapRef.current, paintAlpha: alphaOf(e.target.value) }, false)} onPointerDown={() => apply(mapRef.current, true)} /><output className="num">{Math.round(alphaOf(map.paintAlpha) * 100)}%</output></span></label>
            <p className="mp-note">濃さはこの作戦図の全部の色に効きます。下げると下敷きが透けます。</p>
            {Object.keys(floor.paint || {}).length > 0 && <button type="button" className="mp-link" onClick={() => window.confirm(`この階層の色（${Object.keys(floor.paint).length}マス）を全部消します。`) && edit((f) => ({ ...f, paint: {} }))}>この階層の色を全部消す</button>}
          </section>}
          <section>
            <h2>選んだマス{sel && tool !== "select" && <span className="num">{colName(sel.x)}{sel.y + 1}</span>}</h2>
            {(!sel || tool === "select") && <p className="mp-note">扉・階段・文字の道具でマスを押すと、ここで細かく設定できます。</p>}
            {sel && tool !== "select" && <>
              {cur?.t === "door" && <>
                <div className="mp-seg">{[[false, "閉（射線が通らない）"], [true, "開（通れる・射線が通る）"]].map(([v, n]) => <button key={n} type="button" className={!!cur.open === v ? "on" : ""} aria-pressed={!!cur.open === v} onClick={() => setCellProp({ open: v })}>{n}</button>)}</div>
                <div className="mp-seg">{[["h", "横向き"], ["v", "縦向き"]].map(([v, n]) => { const ax = cur.axis || doorAxis(floor.cells, sel.x, sel.y); return <button key={v} type="button" className={ax === v ? "on" : ""} aria-pressed={ax === v} onClick={() => setCellProp({ axis: v })}>{n}</button>; })}</div>
                <button type="button" className="mp-link" onClick={() => setCellProp({ flip: !cur.flip })}>開く側を反対にする</button>
              </>}
              {cur?.t === "stairs" && <>
                <p className="mp-note">上る向き（Rキーか、階段の道具でもう一度押すと回ります）</p>
                <div className="mp-seg">{DIRS.map((v) => <button key={v} type="button" className={(cur.dir || "n") === v ? "on" : ""} aria-pressed={(cur.dir || "n") === v} onClick={() => setCellProp({ dir: v })}>{DIR_NAME[v]}</button>)}</div>
              </>}
              {labelAt && <label className="mp-f">文字<input ref={labelInput} value={labelAt.text} maxLength={30} onChange={(e) => setLabel(e.target.value)} /></label>}
              {cur?.t === "wall" && <p className="mp-note">遮蔽：通れず、射線も通りません。</p>}
              {(cur || labelAt) ? <button type="button" className="mp-link" onClick={removeSel}>このマスの中身を消す</button> : <p className="mp-note">何も置かれていないマスです。</p>}
            </>}
          </section>

          <section>
            <h2>盤面</h2>
            <div className="mp-size">
              <label className="mp-f">横<input type="number" min={LIMIT.min} max={LIMIT.max} defaultValue={map.w} key={`w${map.w}`} onBlur={(e) => Number(e.target.value) !== map.w && (clearPick(), apply(resize(mapRef.current, e.target.value, mapRef.current.h), true))} /></label>
              <span>×</span>
              <label className="mp-f">縦<input type="number" min={LIMIT.min} max={LIMIT.max} defaultValue={map.h} key={`h${map.h}`} onBlur={(e) => Number(e.target.value) !== map.h && (clearPick(), apply(resize(mapRef.current, mapRef.current.w, e.target.value), true))} /></label>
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
              <label className="mp-row">濃さ<input type="range" min="0.1" max="1" step="0.05" value={floor.under.opacity} onChange={(e) => edit((f) => ({ ...f, under: { ...f.under, opacity: Number(e.target.value) } }), false)} /><output className="num">{Math.round(floor.under.opacity * 100)}%</output></label>
              <div className="mp-seg">{[["stretch", "盤面に合わせる"], ["contain", "比率を保つ"]].map(([v, n]) => <button key={v} type="button" className={floor.under.fit === v ? "on" : ""} aria-pressed={floor.under.fit === v} onClick={() => edit((f) => ({ ...f, under: { ...f.under, fit: v } }))}>{n}</button>)}</div>
              <button type="button" className="mp-link" onClick={() => edit((f) => ({ ...f, under: null }))}>下敷きを外す</button>
            </>}
          </section>

          <section>
            <h2>書き出す</h2>
            <label className="mp-row">1マス<select value={exCell} onChange={(e) => apply({ ...mapRef.current, cellPx: Number(e.target.value) }, false)}>{CELL_PX.map((v) => <option key={v} value={v}>{v}px{v === 96 ? "（ココフォリアの4マス分）" : ""}</option>)}</select></label>
            <button type="button" className="btn fill press mp-wide" disabled={!!busy} onClick={() => run("盤面の画像", () => exportBoardPng(mapRef.current, mapRef.current.floors[fIndex], exCell))}>盤面の画像（PNG）</button>
            <p className="mp-note">余白なしで、1マスがちょうどの大きさ。この階層だけを書き出します。ココフォリアでは前景か背景に置き、大きさを <b className="num">横{map.w * 4}×縦{map.h * 4}</b> にすると、1マスがサイズ4のコマ1個分になります。</p>
            <button type="button" className="btn press mp-wide" disabled={!!busy} onClick={() => run("図面の画像", () => exportFramePng(mapRef.current, mapRef.current.floors[fIndex], exCell))}>図面の画像（座標・表題つき）</button>
            <button type="button" className="btn press mp-wide" disabled={!!busy} onClick={() => run("部屋データ", () => exportRoomZip(mapRef.current))}>ユドナリウム用の部屋データ（ZIP）</button>
            <p className="mp-note">全階層をテーブルとして入れます。ユドナリウムやAxeの「ZIP読込」で開いてください。</p>
            <button type="button" className="btn press mp-wide" disabled={!!busy} onClick={() => run("作戦図ファイル", async () => exportMapJson(mapRef.current))}>作戦図ファイル（あとで続きを作る）</button>
            <p className="mp-note mp-busy" role="status">{busy ? `${busy}を作っています…` : ""}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}


// 道具の印：盤面に描かれるものと同じ形にして、押す前に何が置かれるか分かるようにする
function ToolIcon({ k }) {
  const p = { width: 22, height: 22, viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.8 };
  if (k === "wall") return <svg {...p}><rect x="4" y="4" width="16" height="16" fill="currentColor" stroke="none" /></svg>;
  if (k === "door") return <svg {...p}><path d="M3 12h3M18 12h3" strokeWidth="4" /><path d="M6 12h12" strokeWidth="3.4" /></svg>;
  if (k === "stairs") return <svg {...p}><path d="M5 3v18M19 3v18M5 4h14M5 8h14M5 12h14M5 16h14M5 20h14" strokeWidth="1.2" /><path d="M12 18V7" strokeWidth="2" /><path d="M8.5 9.5L12 5l3.5 4.5z" fill="currentColor" strokeWidth="1" /></svg>;
  if (k === "label") return <svg {...p}><path d="M5 6h14M12 6v13" strokeWidth="2.4" /></svg>;
  if (k === "paint") return <svg {...p}><path d="M5 13l7-7 6 6-7 7z" fill="currentColor" fillOpacity=".25" /><path d="M5 13l7-7 6 6-7 7zM9 6l3-3" /><path d="M19 15c1.2 1.8 1.8 2.9 1.8 3.6a1.8 1.8 0 01-3.6 0c0-.7.6-1.8 1.8-3.6z" fill="currentColor" strokeWidth="1" /></svg>;
  if (k === "erase") return <svg {...p}><path d="M4 16l8-8 6 6-5 5H8z" /><path d="M10 19h10" /></svg>;
  if (k === "pan") return <svg {...p}><path d="M12 3v18M3 12h18M12 3l-3 3m3-3l3 3M12 21l-3-3m3 3l3-3M3 12l3-3m-3 3l3 3M21 12l-3-3m3 3l-3 3" /></svg>;
  if (k === "select") return <svg {...p}><rect x="4" y="4" width="16" height="16" strokeDasharray="3 2.4" /><path d="M11 11l7 3.2-3 1-1 3z" fill="currentColor" strokeWidth="1.2" /></svg>;
  if (k === "undo") return <svg {...p}><path d="M8.5 5L4 9.5 8.5 14" /><path d="M4 9.5h10a5 5 0 010 10h-4" /></svg>;
  if (k === "redo") return <svg {...p}><path d="M15.5 5L20 9.5 15.5 14" /><path d="M20 9.5H10a5 5 0 000 10h4" /></svg>;
  return null;
}
