import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import "@/components/scenario/scenario.css";
import V2Frame from "@/components/V2Frame";
import V2Loading from "@/components/V2Loading";
import { useSession } from "@/lib/session";
import { PHASES, BLOCKS, DIFFS, STATS, newScenario, newChapter, newBlock, newEnemy, newNpc, newTask, newId, chapterNo, chapterLabel, normalize, enemyFromSheet } from "@/lib/scenario/model";
import { listScenarios, getScenario, putScenario, deleteScenario, deleteImage, listSnapshots, putSnapshot, deleteSnapshot, deleteSnapshotsOf } from "@/lib/scenario/store";
import { wrapField, PHRASES, makeRe, findAll, replaceAll } from "@/lib/scenario/textops";
import { saveImageFile, useImageUrl, collectImages, restoreImages, imageDataOf } from "@/lib/scenario/images";
import { listMaps } from "@/lib/map/store";
import useSheets from "@/components/useSheets";
import { imgsOf, thumbOfSafe } from "@/lib/scenario/sheetpick";
import { humanSecondary } from "@/lib/koma";
import { scenarioText, scenarioHtml, scenarioJson, sceneImagesZip, download, fileName } from "@/lib/scenario/export";
import { FlowView, PlotView } from "@/components/scenario/Diagrams";
import { urlOk, siteOf } from "@/lib/links";
import { DRAFT_KEY } from "@/components/mission/MissionForm";
import { publish, getMine, getMineData, mergePublic, setListed, unpublish, countImages, publicPath } from "@/lib/scenario/publish";
import PlayView from "@/components/scenario/Play";


export default function ScenarioPage() {
  const [sp] = useSearchParams();
  const id = sp.get("id");
  const { ready, user } = useSession();
  return (
    <V2Frame user={user} active="scenario">
      {!ready ? <V2Loading msg="照会しています" /> : id ? <Editor id={id} /> : <List />}
    </V2Frame>
  );
}

const fmt = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

function List() {
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const fileRef = useRef(null);
  const load = () => listScenarios().then(setItems, () => setItems([]));
  useEffect(() => { load(); }, []);
  const create = async () => { const s = newScenario(); await putScenario(s); nav(`/scenario?id=${s.id}`); };
  const importFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { const s = normalize(await restoreImages(JSON.parse(await f.text()))); if (!s) throw new Error(); await putScenario(s); toast.success("シナリオを読み込みました"); nav(`/scenario?id=${s.id}`); }
    catch { toast.error("シナリオファイルとして読めませんでした"); }
  };
  const dup = async (s) => { await putScenario({ ...structuredClone(s), id: newId(), title: `${s.title} のコピー`, created: Date.now() }); load(); };
  const del = async (s) => { if (!window.confirm(`「${s.title}」を削除しますか？ この端末から消え、元に戻せません。`)) return; await deleteScenario(s.id); await deleteSnapshotsOf(s.id).catch(() => {});
    const imgIds = (x) => [x.thumb?.img, ...(x.chapters || []).flatMap((c) => (c.blocks || []).map((b) => (b.t === "image" ? b.img : "")))].filter(Boolean);
    const rest = await listScenarios();
    const snaps = (await Promise.all(rest.map((x) => listSnapshots(x.id).catch(() => [])))).flat().map((x) => x.data);
    const used = new Set([...rest, ...snaps].flatMap(imgIds));
    for (const i of imgIds(s)) if (!used.has(i)) deleteImage(i).catch(() => {});
    load(); };
  return (
    <div className="wrap sc-list">
      <h1>作戦立案</h1>
      <p className="sc-note"><Link className="ulink" to="/scenarios">公開シナリオを読む →</Link></p>
      <p className="sc-lead">タクティカル祓魔師TRPGのシナリオを、公式の作法（ブリーフィング→ミッション→査定、描写・解説・処理・台詞）で書けます。セッション中は「進行」に切り替えて読みながら回せて、テキスト・pixiv・印刷にも書き出せます。</p>
      <p className="sc-note sc-local">書いたシナリオは、この端末のブラウザにだけ保存されます（サーバーには送られず、ログインも要りません）。別の端末で続きを書くときや控えを取るときは、「書き出す」の「シナリオファイル」で保存してください。ブラウザのデータを消すと、シナリオも消えます。</p>
      <div className="sc-acts">
        <button type="button" className="btn fill press" onClick={create}>新しいシナリオを書く</button>
        <button type="button" className="btn press" onClick={() => fileRef.current?.click()}>シナリオファイルを読み込む</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importFile} />
      </div>
      {!items ? <V2Loading msg="シナリオを探しています" steps={["保管庫を開く"]} />
        : !items.length ? <p className="sc-empty">この端末に保存されたシナリオはまだありません。</p>
          : <ul className="sc-cards">{items.map((s) => (
            <li key={s.id}>
              <Link to={`/scenario?id=${s.id}`} className="sc-card">{s.thumb?.src && <CardThumb t={s.thumb} />}<b>{s.title}</b><span>{s.meta?.pcs}　{s.meta?.diff}　{s.chapters?.length || 0}章</span><small className="num">更新 {fmt(s.updated)}</small></Link>
              <div className="sc-cardacts"><button type="button" onClick={() => dup(s)}>複製</button><button type="button" onClick={() => del(s)}>削除</button></div>
            </li>))}</ul>}
    </div>
  );
}

function CardThumb({ t }) {
  const url = useImageUrl(t);
  return <span className="sc-cth">{url && <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" />}</span>;
}

// 入力欄：文字数に合わせて高さが伸びる
function Area({ value, onChange, placeholder, rows = 2, onKeyDown, autoFocus, className = "" }) {
  const r = useRef(null);
  useLayoutEffect(() => { const el = r.current; if (!el) return; el.style.height = "auto"; el.style.height = `${el.scrollHeight + 2}px`; }, [value]);
  return <textarea ref={r} className={`sc-ta ${className}`} rows={rows} value={value || ""} placeholder={placeholder} autoFocus={autoFocus} onKeyDown={onKeyDown} onChange={(e) => onChange(e.target.value)} />;
}
// 小さなダイアログ（Escか外側を押すと閉じる）
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sc-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sc-mbox">
        <div className="sc-mhead"><h2>{title}</h2><button type="button" onClick={onClose} aria-label="閉じる">閉じる</button></div>
        <div className="sc-mbody">{children}</div>
      </div>
    </div>
  );
}

// 人物照会DBのシートを選ぶ。mode=enemy は界異・人物を、mode=image は立ち絵を選ぶ
function SheetPicker({ mode, onPick, onClose }) {
  const { data } = useSheets();
  const [tab, setTab] = useState(mode === "enemy" ? "kaii" : "all");
  const [q, setQ] = useState("");
  const items = useMemo(() => {
    if (!data) return [];
    return data.items
      .filter((x) => (tab === "all" ? true : tab === "kaii" ? x.t === "kaii" : x.t === "human"))
      .map((x) => ({ ...x, v: x.view || x.r, mine: data.isOwner(x.r) }))
      .filter((x) => !q.trim() || `${x.v.name}${x.v.name_furigana || ""}${(x.v.tags || []).join("")}`.includes(q.trim()))
      .filter((x) => mode !== "image" || imgsOf(x.v).length)
      .sort((a, b) => Number(b.mine) - Number(a.mine));
  }, [data, tab, q, mode]);
  return (
    <Modal title={mode === "enemy" ? "シートからエネミーを追加" : "シートの立ち絵を選ぶ"} onClose={onClose}>
      <div className="sc-pickhead">
        <div className="sc-seg">{(mode === "enemy" ? [["kaii", "界異"], ["human", "人物（呪詛犯罪者など）"]] : [["all", "すべて"], ["human", "人物"], ["kaii", "界異"]]).map(([k, n]) => <button key={k} type="button" className={tab === k ? "on" : ""} aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前・タグで絞り込む" aria-label="絞り込み" />
      </div>
      {!data ? <V2Loading msg="シートを照会しています" /> : !items.length ? <p className="sc-note">該当するシートがありません。</p> : (
        <ul className="sc-plist">
          {items.slice(0, 200).map((x) => (
            <li key={x.key}>
              {mode === "enemy" ? (
                <button type="button" className="sc-prow" onClick={() => onPick(x)}>
                  <span className="sc-pth">{imgsOf(x.v)[0] ? <img src={thumbOfSafe(imgsOf(x.v)[0])} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}</span>
                  <span className="sc-pnm"><b>{x.v.name}</b><small>{x.t === "kaii" ? `界異${x.v.rank ? `・${x.v.rank}` : ""}` : [x.v.classification, x.v.affiliation].filter(Boolean).join("・")}{x.mine ? "　自分のシート" : ""}</small></span>
                  <span className="sc-pgo">追加</span>
                </button>
              ) : (
                <div className="sc-pimgs">
                  <p><b>{x.v.name}</b>{x.mine && <small>自分のシート</small>}</p>
                  <div>{imgsOf(x.v).map((u, i) => <button key={u} type="button" onClick={() => onPick({ url: u, name: x.v.name })} aria-label={`${x.v.name}の${i + 1}枚目を選ぶ`}><img src={thumbOfSafe(u)} alt="" loading="lazy" referrerPolicy="no-referrer" /></button>)}</div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="sc-note">見られる範囲のデータだけを取り込みます（他の人のシートの鍵付き・非公開の項目は入りません）。取り込んだあとは自由に書き換えられ、元のシートには影響しません。</p>
    </Modal>
  );
}

// 作戦図（この端末に保存したもの）から階を選ぶ
function MapPicker({ onPick, onClose }) {
  const [maps, setMaps] = useState(null);
  useEffect(() => { listMaps().then(setMaps, () => setMaps([])); }, []);
  return (
    <Modal title="作戦図から選ぶ" onClose={onClose}>
      {!maps ? <V2Loading msg="作戦図を探しています" /> : !maps.length ? <p className="sc-note">この端末に作戦図がありません。<Link to="/map">作戦図</Link>で作ってから選んでください。</p> : (
        <ul className="sc-plist">
          {maps.map((m) => (
            <li key={m.id} className="sc-pmap">
              <p><b>{m.name}</b><small className="num">{m.w}×{m.h}マス</small></p>
              <div>{m.floors.map((f) => <button key={f.id} type="button" className="btn press" onClick={() => onPick({ map: m.id, floor: f.id, name: `${m.name} ${f.name}` })}>{f.name}</button>)}</div>
            </li>
          ))}
        </ul>
      )}
      <p className="sc-note">作戦図を直すと、シナリオの画像も最新の形になります（この端末の中だけ。書き出すときはその時点の絵が入ります）。</p>
    </Modal>
  );
}

// 画像ブロック
function ImageBlock({ b, set }) {
  const url = useImageUrl(b);
  const [pick, setPick] = useState(null);
  const fileRef = useRef(null);
  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { const img = await saveImageFile(f); set({ src: "file", img, map: "", floor: "", url: "" }); }
    catch { toast.error("画像を読み込めませんでした"); }
  };
  return (
    <div className="sc-img">
      {url ? <figure><img src={url} alt={b.text || "挿入した画像"} referrerPolicy="no-referrer" /></figure> : <div className="sc-imgnone">画像が選ばれていません</div>}
      <div className="sc-imgacts">
        <button type="button" className="btn press" onClick={() => fileRef.current?.click()}>ファイルから</button>
        <button type="button" className="btn press" onClick={() => setPick("map")}>作戦図から</button>
        <button type="button" className="btn press" onClick={() => setPick("sheet")}>シートの立ち絵から</button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
      </div>
      {pick === "map" && <MapPicker onClose={() => setPick(null)} onPick={(x) => { set({ src: "map", map: x.map, floor: x.floor, img: "", url: "", text: b.text || x.name }); setPick(null); }} />}
      {pick === "sheet" && <SheetPicker mode="image" onClose={() => setPick(null)} onPick={(x) => { set({ src: "url", url: x.url, img: "", map: "", floor: "", text: b.text || x.name }); setPick(null); }} />}
    </div>
  );
}

// 記法の1ボタン入力。押しても入力欄からフォーカスが外れないよう mousedown を止める
function Toolbar({ field, onFind, onHistory }) {
  const go = (kind) => (e) => {
    e.preventDefault();
    const el = field.current;
    if (!el || !el.isConnected) return toast("文字を入れる欄を選んでから押してください");
    wrapField(el, kind);
  };
  const keep = (e) => e.preventDefault();
  return (
    <div className="sc-tool wrap" role="toolbar" aria-label="入力の補助">
      <div className="sc-toolg">
        <button type="button" onMouseDown={go("ruby")} onClick={(e) => e.detail === 0 && go("ruby")(e)} title="選んだ文字にルビ　｜漢字《かんじ》">ルビ</button>
        <button type="button" onMouseDown={go("bouten")} onClick={(e) => e.detail === 0 && go("bouten")(e)} title="選んだ文字に傍点　《《文字》》"><em className="sc-bt">傍点</em></button>
        <button type="button" onMouseDown={go("kagi")} onClick={(e) => e.detail === 0 && go("kagi")(e)} title="選んだ文字を「」で囲む">「」</button>
        <button type="button" onMouseDown={go("sumi")} onClick={(e) => e.detail === 0 && go("sumi")(e)} title="選んだ文字を【】で囲む">【】</button>
        <select aria-label="定型文を入れる" value="" onMouseDown={() => {}} onChange={(e) => { const v = e.target.value; const el = field.current; if (el?.isConnected) wrapField(el, v); else toast("文字を入れる欄を選んでから選んでください"); }}>
          <option value="">定型文</option>{PHRASES.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>
      <div className="sc-toolg">
        <button type="button" onMouseDown={keep} onClick={onFind}>検索・置換</button>
        <button type="button" onMouseDown={keep} onClick={onHistory}>版の履歴</button>
      </div>
    </div>
  );
}

function FindModal({ s, up, setView, onClose }) {
  const [q, setQ] = useState(""), [to, setTo] = useState(""), [regex, setRegex] = useState(false), [caseOn, setCaseOn] = useState(false);
  const re = useMemo(() => makeRe(q, { regex, caseOn }), [q, regex, caseOn]);
  const hits = useMemo(() => findAll(s, re), [s, re]);
  const bad = q && !re;
  const doAll = async () => {
    if (!hits.length) return;
    if (!window.confirm(`${hits.length}${hits.length >= 500 ? "件以上" : "件"}を「${to}」に置き換えます。置き換える前の版を履歴に残します。`)) return;
    try { await putSnapshot(s, `置換の前（${q} → ${to || "空欄"}）`); } catch { return toast.error("置換前の版を残せなかったので、置換をやめました"); }
    up((x) => replaceAll(x, makeRe(q, { regex, caseOn }), regex ? to : () => to));
    toast.success(`${hits.length}件を置き換えました。版の履歴から元に戻せます`);
  };
  return (
    <Modal title="検索・置換" onClose={onClose}>
      <div className="sc-find">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="探す言葉" aria-label="探す言葉" autoFocus />
        <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="置き換える言葉" aria-label="置き換える言葉" />
        <div className="sc-findopt">
          <label><input type="checkbox" checked={caseOn} onChange={(e) => setCaseOn(e.target.checked)} />英字の大文字・小文字を区別</label>
          <label><input type="checkbox" checked={regex} onChange={(e) => setRegex(e.target.checked)} />正規表現</label>
        </div>
        <p className="sc-findn num" role="status">{bad ? "正規表現の書き方が正しくありません" : q ? `${hits.length}${hits.length >= 500 ? "件以上" : "件"}見つかりました` : "シナリオ全体（本文・エネミー・報酬・メモ）から探します"}</p>
        <button type="button" className="btn fill press" disabled={!hits.length} onClick={doAll}>すべて置き換える</button>
      </div>
      <ul className="sc-hits">{hits.slice(0, 200).map((h, i) => (
        <li key={i}><button type="button" onClick={() => { setView(h.view); onClose(); }}><small>{h.label}</small><span>{h.before}<mark>{h.hit}</mark>{h.after}</span></button></li>
      ))}</ul>
    </Modal>
  );
}

function HistoryModal({ s, up, onClose }) {
  const [list, setList] = useState(null), [label, setLabel] = useState("");
  const load = () => listSnapshots(s.id).then(setList, () => setList([]));
  useEffect(() => { load(); }, []);
  const chars = (d) => JSON.stringify(d.chapters || []).length;
  const keep = async () => { await putSnapshot(s, label.trim() || "手動で残した版"); setLabel(""); toast.success("今の版を残しました"); load(); };
  const restore = async (x) => {
    if (!window.confirm(`${fmt(x.at)}「${x.label}」の版に戻します。今の内容も「戻す前」として履歴に残ります。`)) return;
    await putSnapshot(s, "戻す前");
    up(() => ({ ...structuredClone(x.data), id: s.id }));
    toast.success("その版に戻しました"); onClose();
  };
  return (
    <Modal title="版の履歴" onClose={onClose}>
      <p className="sc-note">開いたときと置換の前に自動で残ります（自動は20件、手動は30件まで）。この端末の中だけに保存されます。</p>
      <div className="sc-snapadd">
        <input value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} placeholder="版の名前（例：テストプレイ前）" aria-label="版の名前" onKeyDown={(e) => e.key === "Enter" && keep()} />
        <button type="button" className="btn fill press" onClick={keep}>今の版を残す</button>
      </div>
      {!list ? <p className="sc-note">読み込んでいます…</p> : !list.length ? <p className="sc-note">まだ版がありません。</p> : (
        <ul className="sc-snaps">{list.map((x) => (
          <li key={x.id}>
            <div><b>{x.label}</b>{x.auto && <span className="sc-tag">自動</span>}<small className="num">{fmt(x.at)}　{(x.data.chapters || []).length}章　約{Math.round(chars(x.data) / 100) / 10}k字</small></div>
            <span className="sc-mini"><button type="button" onClick={() => restore(x)}>この版に戻す</button><button type="button" onClick={async () => { await deleteSnapshot(x.id); load(); }}>削除</button></span>
          </li>))}</ul>
      )}
    </Modal>
  );
}

// ダイス表：1列目に出目を入れる
const DICE = { "1D6": [1, 2, 3, 4, 5, 6], "2D6": [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "1D10": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], D66: [11, 12, 13, 14, 15, 16, 21, 22, 23, 24, 25, 26, 31, 32, 33, 34, 35, 36, 41, 42, 43, 44, 45, 46, 51, 52, 53, 54, 55, 56, 61, 62, 63, 64, 65, 66] };
function TableBlock({ b, set }) {
  const cols = b.cols || [], rows = b.rows || [];
  const setCell = (r, c, v) => set({ rows: rows.map((x, i) => (i === r ? cols.map((_, j) => (j === c ? v : x[j] || "")) : x)) });
  const dice = (k) => {
    const ns = DICE[k];
    if (rows.some((r) => r.slice(1).some(Boolean)) && rows.length > ns.length && !window.confirm(`${ns.length}行に減らします。はみ出した行は消えます`)) return;
    const nc = [k, ...(cols.length > 1 ? cols.slice(1) : ["結果"])];
    set({ cols: nc, rows: ns.map((n, i) => [String(n), ...nc.slice(1).map((_, j) => rows[i]?.[j + 1] || "")]) });
  };
  return (
    <div className="sc-tbl">
      <input value={b.text} maxLength={200} placeholder="表の題（例：遭遇表、手がかり一覧）" aria-label="表の題" onChange={(e) => set({ text: e.target.value })} />
      <div className="sc-tscroll">
        <table>
          <thead><tr>{cols.map((c, j) => (
            <th key={j}><input value={c} maxLength={60} aria-label={`${j + 1}列目の見出し`} onChange={(e) => set({ cols: cols.map((x, n) => (n === j ? e.target.value : x)) })} />
              {cols.length > 1 && <button type="button" className="sc-x" aria-label={`${j + 1}列目を消す`} onClick={() => set({ cols: cols.filter((_, n) => n !== j), rows: rows.map((r) => r.filter((_, n) => n !== j)) })}>×</button>}</th>
          ))}<th aria-hidden="true" /></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}>{cols.map((_, j) => <td key={j}><Area rows={1} value={r[j] || ""} onChange={(v) => setCell(i, j, v)} /></td>)}
              <td><button type="button" className="sc-x" aria-label={`${i + 1}行目を消す`} onClick={() => set({ rows: rows.filter((_, n) => n !== i) })}>×</button></td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="sc-tacts">
        <button type="button" className="sc-link" onClick={() => set({ rows: [...rows, cols.map(() => "")] })}>＋ 行</button>
        {cols.length < 8 && <button type="button" className="sc-link" onClick={() => set({ cols: [...cols, ""], rows: rows.map((r) => [...r, ""]) })}>＋ 列</button>}
        <span className="sc-tdice">ダイス表にする {Object.keys(DICE).map((k) => <button key={k} type="button" className="sc-link" onClick={() => dice(k)}>{k}</button>)}</span>
      </div>
    </div>
  );
}

function TimelineBlock({ b, set }) {
  const rows = b.rows || [];
  const setRow = (i, patch) => set({ rows: rows.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  return (
    <div className="sc-tl">
      {rows.map((r, i) => (
        <div key={r.id} className="sc-tlr">
          <input value={r.when} maxLength={60} placeholder="いつ（例：10年前、事件当夜 22時）" aria-label="いつ" onChange={(e) => setRow(i, { when: e.target.value })} />
          <Area rows={1} value={r.what} onChange={(v) => setRow(i, { what: v })} placeholder="何が起きたか" />
          <Mini onUp={i > 0 ? () => set({ rows: move(rows, i, -1) }) : null} onDown={i < rows.length - 1 ? () => set({ rows: move(rows, i, 1) }) : null} onDel={() => set({ rows: rows.filter((_, n) => n !== i) })} />
        </div>
      ))}
      <button type="button" className="sc-link" onClick={() => set({ rows: [...rows, { id: newId(), when: "", what: "" }] })}>＋ 出来事を足す</button>
    </div>
  );
}

const Field = ({ label, children, wide }) => <label className={`sc-f${wide ? " wide" : ""}`}><span>{label}</span>{children}</label>;

function Editor({ id }) {
  const [s, setS] = useState(null);
  const [missing, setMissing] = useState(false);
  const [view, setView] = useState("meta"); // meta / background / npcs / enemies / planning / rewards / export / 章のid
  const [saved, setSaved] = useState(true);
  const [focusId, setFocusId] = useState(null);
  const ref = useRef(null);
  const [modal, setModal] = useState(null); // find / history
  const [play, setPlay] = useState(false); // 進行モード
  const field = useRef(null); // 最後に触った入力欄（記法ボタンの入れ先）
  useEffect(() => { getScenario(id).then((x) => { if (!x) return setMissing(true); ref.current = x; setS(x); putSnapshot(x, "開いたとき", true).catch(() => {}); }, () => setMissing(true)); }, [id]);
  useEffect(() => {
    if (!s) return;
    setSaved(false);
    const t = setTimeout(() => putScenario(s).then(() => setSaved(true), () => toast.error("保存できませんでした")), 700);
    return () => clearTimeout(t);
  }, [s]);
  const up = useCallback((fn) => setS((x) => { const n = fn(x); ref.current = n; return n; }), []);
  const setMeta = (k, v) => up((x) => ({ ...x, meta: { ...x.meta, [k]: v } }));

  if (missing) return <div className="wrap sc-list"><h1>シナリオが見つかりません</h1><Link className="btn press" to="/scenario">一覧へ</Link></div>;
  if (!s) return <V2Loading msg="シナリオを開いています" steps={["保管庫を開く"]} />;

  const ch = s.chapters.find((c) => c.id === view);
  const addChapter = (phase) => { const c = newChapter(phase); up((x) => ({ ...x, chapters: [...x.chapters, c] })); setView(c.id); };
  const outline = (
    <nav className="sc-nav" aria-label="シナリオの目次">
      {[["meta", "概要・レギュレーション"], ["background", "シナリオ背景"], ["npcs", `登場人物（${s.npcs.length}）`], ["enemies", `エネミー（${s.enemies.length}）`]].map(([k, n]) => (
        <button key={k} type="button" className={view === k ? "on" : ""} onClick={() => setView(k)}>{n}</button>
      ))}
      {[["plot", "テーマ・プロット・相関図"], ["flow", "分岐図"]].map(([k, n]) => <button key={k} type="button" className={view === k ? "on" : ""} onClick={() => setView(k)}>{n}</button>)}
      {PHASES.map((p) => (
        <div key={p.key} className="sc-ph">
          <p>{p.no}. {p.n}</p>
          {s.chapters.filter((c) => c.phase === p.key).map((c) => (
            <button key={c.id} type="button" className={view === c.id ? "on" : ""} onClick={() => setView(c.id)}><span className="num">{chapterNo(s, c)}</span>{c.title || "無題の章"}</button>
          ))}
          <button type="button" className="sc-add" onClick={() => addChapter(p.key)}>＋ 章を足す</button>
          {p.key === "briefing" && s.meta.spotPlanning && <button type="button" className={view === "planning" ? "on" : ""} onClick={() => setView("planning")}><span className="num">P</span>プランニングフェイズ</button>}
          {p.key === "assess" && <button type="button" className={view === "rewards" ? "on" : ""} onClick={() => setView("rewards")}><span className="num">¥</span>報酬・評価</button>}
        </div>
      ))}
      <button type="button" className={`sc-ex${view === "share" ? " on" : ""}`} onClick={() => setView("share")}>起票・公開</button>
      <button type="button" className={`sc-ex${view === "export" ? " on" : ""}`} onClick={() => setView("export")}>書き出す</button>
    </nav>
  );
  const allViews = [["meta", "概要・レギュレーション"], ["background", "シナリオ背景"], ["npcs", "登場人物"], ["enemies", "エネミー"], ["plot", "テーマ・プロット・相関図"], ["flow", "分岐図"], ...PHASES.flatMap((p) => [
    ...s.chapters.filter((c) => c.phase === p.key).map((c) => [c.id, `${chapterLabel(s, c)}`]),
    ...(p.key === "briefing" && s.meta.spotPlanning ? [["planning", "プランニングフェイズ"]] : []),
    ...(p.key === "assess" ? [["rewards", "報酬・評価"]] : []),
  ]), ["share", "起票・公開"], ["export", "書き出す"]];

  return (
    <div className={`sc-ed${play ? " sc-playing" : ""}`}>
      <div className="sc-top wrap">
        <Link to="/scenario">← 一覧</Link>
        <input className="sc-title" value={s.title} maxLength={80} aria-label="シナリオ名" onChange={(e) => up((x) => ({ ...x, title: e.target.value }))} />
        <div className="sc-mode" role="group" aria-label="画面の切り替え">
          <button type="button" aria-pressed={!play} className={play ? "" : "on"} onClick={() => setPlay(false)}>書く</button>
          <button type="button" aria-pressed={play} className={play ? "on" : ""} onClick={() => setPlay(true)}>進行</button>
        </div>
        <div className="sc-topact">
          <button type="button" className={view === "share" ? "on" : ""} onClick={() => { setPlay(false); setView("share"); }}>起票・公開</button>
          <button type="button" className={view === "export" ? "on" : ""} onClick={() => { setPlay(false); setView("export"); }}>書き出す</button>
        </div>
        <span className={`sc-saved${saved ? "" : " ing"}`} role="status"><i aria-hidden="true" />{saved ? "保存済み" : "保存中"}</span>
      </div>
      {!play && <Toolbar field={field} onFind={() => setModal("find")} onHistory={() => setModal("history")} />}
      {modal === "find" && <FindModal s={s} up={up} setView={setView} onClose={() => setModal(null)} />}
      {modal === "history" && <HistoryModal s={s} up={up} onClose={() => setModal(null)} />}
      <div className="sc-body wrap">
        <aside className="sc-side">{outline}</aside>
        <select className="sc-jump" value={view} onChange={(e) => setView(e.target.value)} aria-label="開く場所">{allViews.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        {play ? <main className="sc-main"><PlayView s={s} view={view} setView={setView} /></main> : <main className="sc-main" onFocus={(e) => { const t = e.target; if (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && (!t.type || t.type === "text" || t.type === "search"))) field.current = t; }}>
          {view === "meta" && <MetaView s={s} setMeta={setMeta} up={up} setView={setView} />}
          {view === "background" && <section className="sc-sec"><h2>シナリオ背景<small>GM向け：事件の真相、裏で起きていること</small></h2><Area rows={10} value={s.background} onChange={(v) => up((x) => ({ ...x, background: v }))} placeholder="PLには明かさない、事件の経緯や真相" /></section>}
          {view === "npcs" && <NpcView s={s} up={up} />}
          {view === "enemies" && <EnemyView s={s} up={up} />}
          {view === "planning" && <PlanningView s={s} up={up} />}
          {view === "rewards" && <RewardView s={s} up={up} />}
          {view === "export" && <ExportView s={s} />}
          {view === "share" && <ShareView s={s} up={up} />}
          {view === "flow" && <FlowView s={s} setView={setView} />}
          {view === "plot" && <PlotView s={s} up={up} Area={Area} Mini={Mini} />}
          {ch && <ChapterView key={ch.id} s={s} ch={ch} up={up} setView={setView} focusId={focusId} setFocusId={setFocusId} />}
        </main>}
      </div>
    </div>
  );
}

function MetaView({ s, setMeta, up, setView }) {
  const m = s.meta;
  return (
    <section className="sc-sec">
      <h2>概要・レギュレーション</h2>
      <div className="sc-shareln"><span>このシナリオで募集を出す・サイトで公開する</span><button type="button" className="btn press" onClick={() => setView("share")}>起票・公開へ</button></div>
      <h3>サムネイル<small className="sc-h3s">一覧や印刷の表紙に入ります。横長（16:9くらい）がおすすめ</small></h3>
      <ImageBlock b={s.thumb || {}} set={(patch) => up((x) => ({ ...x, thumb: { ...(x.thumb || {}), ...patch } }))} />
      {s.thumb?.src && <button type="button" className="sc-link" onClick={() => up((x) => ({ ...x, thumb: { src: "", img: "", url: "", map: "", floor: "" } }))}>サムネイルを外す</button>}
      <div className="sc-grid">
        <Field label="PC数"><input value={m.pcs} maxLength={40} onChange={(e) => setMeta("pcs", e.target.value)} placeholder="例：4人" /></Field>
        <Field label="作成方式"><input value={m.build} maxLength={80} list="sc-builds" onChange={(e) => setMeta("build", e.target.value)} /></Field>
        <datalist id="sc-builds"><option value="スクラッチビルド（初期作成）" /><option value="上級スクラッチビルド" /><option value="成長済み" /></datalist>
        <Field label="難易度"><select value={m.diff} onChange={(e) => setMeta("diff", e.target.value)}>{["NORMAL", "HARD", "EASY", "ULTRA-HARD"].map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field label="キャラロスト"><select value={m.lost} onChange={(e) => setMeta("lost", e.target.value)}>{["あり", "なし", "低い", "高い"].map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field label="陣営"><select value={m.side} onChange={(e) => setMeta("side", e.target.value)}>{["祓魔師", "呪詛犯罪者", "混成", "その他"].map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field label="予定プレイ時間"><input value={m.time} maxLength={40} onChange={(e) => setMeta("time", e.target.value)} placeholder="例：ボイセ4時間" /></Field>
      </div>
      <label className="sc-chk"><input type="checkbox" checked={m.spotPlanning} onChange={(e) => setMeta("spotPlanning", e.target.checked)} />スポットルール「プランニングフェイズ」（EX-14）を採用する<small>ブリーフィングの後にタスク表が増えます</small></label>
      <h3>掲載先<small className="sc-h3s">TALTO・pixiv・BOOTHなどに載せたら、そのページのURLを。任務依頼票を起票するときに一緒に入ります</small></h3>
      <div className="sc-links">
        {(s.links || []).map((l, i) => (
          <div key={l.id} className="sc-linkr">
            <input type="url" value={l.url} maxLength={300} placeholder="https://talto.cc/… や https://www.pixiv.net/novel/…" aria-label={`掲載先${i + 1}のURL`} onChange={(e) => up((x) => ({ ...x, links: x.links.map((y, n) => (n === i ? { ...y, url: e.target.value } : y)) }))} />
            {urlOk(l.url) ? <a href={l.url} target="_blank" rel="noopener noreferrer" className="sc-site">{siteOf(l.url)}を開く</a> : l.url ? <span className="sc-warn">https:// から始まるURLにしてください</span> : null}
            <Mini onDel={() => up((x) => ({ ...x, links: x.links.filter((_, n) => n !== i) }))} />
          </div>
        ))}
        {(s.links || []).length < 10 && <button type="button" className="sc-link" onClick={() => up((x) => ({ ...x, links: [...(x.links || []), { id: newId(), url: "" }] }))}>＋ 掲載先を足す</button>}
      </div>
      <h3>あらすじ・トレーラー</h3>
      <Area rows={5} value={s.trailer} onChange={(v) => up((x) => ({ ...x, trailer: v }))} placeholder="募集や頒布ページに載せる、PL向けのあらすじ" />
      <h3>0. レギュレーション</h3>
      <Area rows={5} value={s.regulation} onChange={(v) => up((x) => ({ ...x, regulation: v }))} placeholder="想定PC、人数が違うときの調整（例：PCが5人以上ならボスの【強度】+5）、使えるデータなど" />
    </section>
  );
}

const Mini = ({ onUp, onDown, onDup, onDel }) => (
  <span className="sc-mini">
    {onUp && <button type="button" onClick={onUp} aria-label="上へ" title="上へ">↑</button>}
    {onDown && <button type="button" onClick={onDown} aria-label="下へ" title="下へ">↓</button>}
    {onDup && <button type="button" onClick={onDup} aria-label="複製" title="複製">複製</button>}
    {onDel && <button type="button" onClick={onDel} aria-label="削除" title="削除">削除</button>}
  </span>
);
const move = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const a = [...arr]; [a[i], a[j]] = [a[j], a[i]]; return a; };
// 消したものは、通知の「元に戻す」でひとつ前に戻せる
function removeWithUndo(up, label, fn) {
  let before;
  up((x) => { before = x; return fn(x); });
  toast(`${label}を削除しました`, { action: { label: "元に戻す", onClick: () => up(() => before) } });
}

function NpcView({ s, up }) {
  const set = (i, k, v) => up((x) => ({ ...x, npcs: x.npcs.map((n, j) => (j === i ? { ...n, [k]: v } : n)) }));
  return (
    <section className="sc-sec">
      <h2>登場人物<small>台詞の話者として選べます</small></h2>
      {s.npcs.map((n, i) => (
        <div key={n.id} className="sc-row">
          <div className="sc-grid3">
            <Field label="名前"><input value={n.name} maxLength={60} onChange={(e) => set(i, "name", e.target.value)} /></Field>
            <Field label="読み"><input value={n.ruby} maxLength={60} onChange={(e) => set(i, "ruby", e.target.value)} /></Field>
            <Field label="役どころ"><input value={n.role} maxLength={200} onChange={(e) => set(i, "role", e.target.value)} placeholder="例：依頼人、仲介業者" /></Field>
          </div>
          <Mini onUp={i > 0 ? () => up((x) => ({ ...x, npcs: move(x.npcs, i, -1) })) : null} onDown={i < s.npcs.length - 1 ? () => up((x) => ({ ...x, npcs: move(x.npcs, i, 1) })) : null} onDel={() => removeWithUndo(up, n.name || "登場人物", (x) => ({ ...x, npcs: x.npcs.filter((y) => y.id !== n.id) }))} />
        </div>
      ))}
      <button type="button" className="btn press sc-addbtn" onClick={() => up((x) => ({ ...x, npcs: [...x.npcs, newNpc()] }))}>＋ 登場人物を足す</button>
    </section>
  );
}

function EnemyView({ s, up }) {
  const [picking, setPicking] = useState(false);
  const addFrom = (x) => {
    const e = enemyFromSheet(x.t, x.v, x.t === "human" ? humanSecondary(x.v) : null);
    up((y) => ({ ...y, enemies: [...y.enemies, e] }));
    toast.success(`「${e.name}」を追加しました`);
  };
  const setE = (i, patch) => up((x) => ({ ...x, enemies: x.enemies.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));
  const num = (i, k) => (e) => setE(i, { [k]: Math.max(0, Math.min(999, Number(e.target.value) || 0)) });
  const abilList = (i, k, label) => {
    const e = s.enemies[i];
    const list = e[k] || [];
    const setA = (j, patch) => setE(i, { [k]: list.map((a, n) => (n === j ? { ...a, ...patch } : a)) });
    return (
      <div className="sc-abil" key={k}>
        <h4>{label}</h4>
        {list.map((a, j) => (
          <div key={a.id} className="sc-abrow">
            <input className="sc-abn" value={a.name} maxLength={80} placeholder="能力名" onChange={(ev) => setA(j, { name: ev.target.value })} />
            <Area rows={1} value={a.text} onChange={(v) => setA(j, { text: v })} placeholder="効果（参照する能力値、射程、ダメージなど）" />
            <Mini onDel={() => setE(i, { [k]: list.filter((_, n) => n !== j) })} />
          </div>
        ))}
        <button type="button" className="sc-link" onClick={() => setE(i, { [k]: [...list, { id: newId(), name: "", text: "" }] })}>＋ {label}を足す</button>
      </div>
    );
  };
  return (
    <section className="sc-sec">
      <h2>エネミーデータ<small>公式の書式（【体】【霊】【巧】／【強度】【穢装】【機動力】／回避種別）で書き出します</small></h2>
      {s.enemies.map((e, i) => (
        <article key={e.id} className="sc-enemy">
          <header>
            <div className="sc-grid3">
              <Field label="名前"><input value={e.name} maxLength={80} onChange={(ev) => setE(i, { name: ev.target.value })} /></Field>
              <Field label="読み"><input value={e.ruby} maxLength={80} onChange={(ev) => setE(i, { ruby: ev.target.value })} /></Field>
              <Field label="号級・分類"><input value={e.grade} maxLength={80} list="sc-grades" onChange={(ev) => setE(i, { grade: ev.target.value })} placeholder="例：一号級／呪詛犯罪者" /></Field>
            </div>
            <Mini onUp={i > 0 ? () => up((x) => ({ ...x, enemies: move(x.enemies, i, -1) })) : null} onDown={i < s.enemies.length - 1 ? () => up((x) => ({ ...x, enemies: move(x.enemies, i, 1) })) : null} onDup={() => up((x) => ({ ...x, enemies: [...x.enemies.slice(0, i + 1), { ...structuredClone(e), id: newId(), name: `${e.name} 2` }, ...x.enemies.slice(i + 1)] }))} onDel={() => removeWithUndo(up, e.name || "エネミー", (x) => ({ ...x, enemies: x.enemies.filter((y) => y.id !== e.id) }))} />
          </header>
          <datalist id="sc-grades">{["一号級", "二号級", "三号級", "四号級", "五号級", "呪詛犯罪者", "ボス", "中ボス"].map((g) => <option key={g} value={g} />)}</datalist>
          <div className="sc-seg" role="group" aria-label="データの形">{["界異", "人間"].map((f) => <button key={f} type="button" className={(e.form || "界異") === f ? "on" : ""} aria-pressed={(e.form || "界異") === f} onClick={() => setE(i, { form: f })}>{f === "界異" ? "界異（強度・穢装）" : "人間（体力・霊力・装甲）"}</button>)}</div>
          <div className="sc-stats">
            {((e.form || "界異") === "人間"
              ? [["体", "body"], ["霊", "spirit"], ["巧", "dex"], ["術", "magic"], ["体力", "hp"], ["霊力", "sp"], ["装甲", "armor"], ["機動力", "mob"]]
              : [["体", "body"], ["霊", "spirit"], ["巧", "dex"], ["強度", "fort"], ["穢装", "def"], ["機動力", "mob"]]).map(([n, k]) => (
              <label key={k}><span>{n}</span><input type="number" inputMode="numeric" min="0" max="999" value={e[k] ?? 0} onChange={num(i, k)} /></label>
            ))}
            <label><span>回避種別</span><select value={e.evade} onChange={(ev) => setE(i, { evade: ev.target.value })}><option>なし</option><option>あり</option></select></label>
            {e.evade === "あり" && <label><span>回避ダイス</span><input type="number" inputMode="numeric" min="0" max="99" value={e.evadeDice ?? 0} onChange={num(i, "evadeDice")} /></label>}
          </div>
          {e.from && <p className="sc-note">人物照会DBのシートから取り込みました。<Link to={`/s/${e.from}/`} target="_blank" rel="noopener">元のシートを開く</Link></p>}
          {abilList(i, "attacks", "攻撃能力")}
          {abilList(i, "specials", "特殊能力")}
          <div className="sc-grid2">
            <Field label="解説"><Area rows={2} value={e.note} onChange={(v) => setE(i, { note: v })} placeholder="世界観の説明" /></Field>
            <Field label="エネミーの動き方"><Area rows={2} value={e.behavior} onChange={(v) => setE(i, { behavior: v })} placeholder="例：最も近いPCに近接攻撃。体力半分で撤退" /></Field>
          </div>
        </article>
      ))}
      <div className="sc-acts">
        <button type="button" className="btn press sc-addbtn" onClick={() => up((x) => ({ ...x, enemies: [...x.enemies, newEnemy()] }))}>＋ エネミーを足す</button>
        <button type="button" className="btn press sc-addbtn" onClick={() => setPicking(true)}>シートから追加</button>
      </div>
      {picking && <SheetPicker mode="enemy" onClose={() => setPicking(false)} onPick={addFrom} />}
    </section>
  );
}

function PlanningView({ s, up }) {
  const p = s.planning;
  const setT = (i, patch) => up((x) => ({ ...x, planning: { ...x.planning, tasks: x.planning.tasks.map((t, j) => (j === i ? { ...t, ...patch } : t)) } }));
  return (
    <section className="sc-sec">
      <h2>プランニングフェイズ<small>スポットルール EX-14</small></h2>
      <div className="sc-grid"><Field label="リミット（ターン数）"><input type="number" min="1" max="20" value={p.limit} onChange={(e) => up((x) => ({ ...x, planning: { ...x.planning, limit: Math.max(1, Math.min(20, Number(e.target.value) || 1)) } }))} /></Field></div>
      <p className="sc-note">タスク処理ダイス（PCごと）は 7−（最大能力値−平均能力値）。平均は【体】【霊】【巧】の平均の切り上げで、平均が2以下ならさらに−2。</p>
      {p.tasks.map((t, i) => (
        <div key={t.id} className="sc-task">
          <div className="sc-grid4">
            <Field label="タスク名"><input value={t.name} maxLength={80} onChange={(e) => setT(i, { name: e.target.value })} placeholder="例：事件の調査" /></Field>
            <Field label="難易度"><select value={t.diff} onChange={(e) => setT(i, { diff: e.target.value })}>{DIFFS.map((d) => <option key={d}>{d}</option>)}</select></Field>
            <Field label="必要成功数"><input type="number" min="1" max="99" value={t.need} onChange={(e) => setT(i, { need: Math.max(1, Number(e.target.value) || 1) })} /></Field>
            <Field label="前提タスク"><select value={t.pre} onChange={(e) => setT(i, { pre: e.target.value })}><option value="">なし</option>{p.tasks.filter((x) => x.id !== t.id).map((x) => <option key={x.id} value={x.id}>{x.name || "（無題）"}</option>)}</select></Field>
          </div>
          <Field label="成功報酬" wide><Area rows={1} value={t.reward} onChange={(v) => setT(i, { reward: v })} placeholder="例：エネミーデータを開示／マップの見取り図／エントリーポイントの追加／結界の事前設置／支給装備1種の調達／余暇1日" /></Field>
          <Mini onUp={i > 0 ? () => up((x) => ({ ...x, planning: { ...x.planning, tasks: move(x.planning.tasks, i, -1) } })) : null} onDown={i < p.tasks.length - 1 ? () => up((x) => ({ ...x, planning: { ...x.planning, tasks: move(x.planning.tasks, i, 1) } })) : null} onDel={() => removeWithUndo(up, t.name || "タスク", (x) => ({ ...x, planning: { ...x.planning, tasks: x.planning.tasks.filter((y) => y.id !== t.id) } }))} />
        </div>
      ))}
      <div className="sc-acts">
        <button type="button" className="btn press" onClick={() => up((x) => ({ ...x, planning: { ...x.planning, tasks: [...x.planning.tasks, newTask()] } }))}>＋ タスクを足す</button>
        {!p.tasks.length && <button type="button" className="btn press" onClick={() => {
          const a = { ...newTask(), name: "事件の調査", diff: "NORMAL", need: 3, reward: "事件の概要と、敵の種類を開示" };
          const b = { ...newTask(), name: "敵の戦力調査", diff: "HARD", need: 3, pre: a.id, reward: "エネミーデータと配置を開示" };
          const c = { ...newTask(), name: "現場検証", diff: "NORMAL", need: 2, reward: "マップの見取り図を開示" };
          const d = { ...newTask(), name: "現場工作", diff: "HARD", need: 3, pre: c.id, reward: "エントリーポイントを1つ追加" };
          const e2 = { ...newTask(), name: "支給装備の追加調達", diff: "ULTRA-HARD", need: 2, reward: "支給装備1種類を追加（このシナリオ限り）" };
          up((x) => ({ ...x, planning: { ...x.planning, tasks: [a, b, c, d, e2] } }));
        }}>汎用セットを入れる</button>}
      </div>
    </section>
  );
}

function RewardView({ s, up }) {
  const r = s.rewards;
  const setR = (patch) => up((x) => ({ ...x, rewards: { ...x.rewards, ...patch } }));
  const setItem = (i, patch) => setR({ items: r.items.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const setGrade = (i, patch) => setR({ grades: r.grades.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  return (
    <section className="sc-sec">
      <h2>報酬・評価<small>査定フェイズで使う</small></h2>
      <h3>報酬</h3>
      {r.items.map((t, i) => (
        <div key={t.id} className="sc-row">
          <div className="sc-grid3">
            <Field label="項目"><input value={t.label} maxLength={120} onChange={(e) => setItem(i, { label: e.target.value })} placeholder="例：依頼達成／追加目標／特別手当" /></Field>
            <Field label="予算"><input value={t.budget} maxLength={40} inputMode="numeric" onChange={(e) => setItem(i, { budget: e.target.value })} /></Field>
            <Field label="条件・補足"><input value={t.text} maxLength={2000} onChange={(e) => setItem(i, { text: e.target.value })} placeholder="例：一人あたり／撃丹3個につき5" /></Field>
          </div>
          <Mini onDel={() => setR({ items: r.items.filter((y) => y.id !== t.id) })} />
        </div>
      ))}
      <button type="button" className="sc-link" onClick={() => setR({ items: [...r.items, { id: newId(), label: "", budget: "", text: "" }] })}>＋ 報酬を足す</button>
      <h3>評価</h3>
      {r.grades.map((g, i) => (
        <div key={g.id} className="sc-row">
          <div className="sc-grid3 g">
            <Field label="評価"><input value={g.grade} maxLength={10} onChange={(e) => setGrade(i, { grade: e.target.value })} /></Field>
            <Field label="条件"><input value={g.cond} maxLength={400} onChange={(e) => setGrade(i, { cond: e.target.value })} /></Field>
            <Field label="結果"><input value={g.text} maxLength={2000} onChange={(e) => setGrade(i, { text: e.target.value })} placeholder="例：特別手当 予算10" /></Field>
          </div>
          <Mini onDel={() => setR({ grades: r.grades.filter((y) => y.id !== g.id) })} />
        </div>
      ))}
      <div className="sc-acts">
        <button type="button" className="sc-link" onClick={() => setR({ grades: [...r.grades, { id: newId(), grade: "", cond: "", text: "" }] })}>＋ 評価を足す</button>
        {!r.grades.length && <button type="button" className="sc-link" onClick={() => setR({ grades: ["A", "B", "C", "D"].map((g) => ({ id: newId(), grade: g, cond: "", text: "" })) })}>A〜Dを入れる</button>}
      </div>
      <div className="sc-grid"><Field label="余暇スロット"><input value={r.leisure} maxLength={20} onChange={(e) => setR({ leisure: e.target.value })} placeholder="例：3" /></Field></div>
      <Field label="補足" wide><Area rows={2} value={r.text} onChange={(v) => setR({ text: v })} /></Field>
    </section>
  );
}

function ChapterView({ s, ch, up, setView, focusId, setFocusId }) {
  const [adding, setAdding] = useState(null); // ブロックを差し込む位置（そのブロックのid）
  const setCh = (patch) => up((x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === ch.id ? { ...c, ...patch } : c)) }));
  const setBlocks = (fn) => up((x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === ch.id ? { ...c, blocks: fn(c.blocks) } : c)) }));
  const setB = (i, patch) => setBlocks((bs) => bs.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const insert = (after, t) => {
    const b = newBlock(t);
    setBlocks((bs) => { const i = after == null ? bs.length : bs.findIndex((x) => x.id === after) + 1; return [...bs.slice(0, i), b, ...bs.slice(i)]; });
    setFocusId(b.id); setAdding(null);
  };
  const same = s.chapters.filter((c) => c.phase === ch.phase);
  const idx = same.findIndex((c) => c.id === ch.id);
  const reorder = (d) => up((x) => {
    const list = x.chapters.filter((c) => c.phase === ch.phase), other = x.chapters.filter((c) => c.phase !== ch.phase);
    return { ...x, chapters: [...other, ...move(list, idx, d)] };
  });
  // Ctrl+Enter：同じ種類のブロックを下に足す
  const keys = (b) => (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); insert(b.id, b.t === "line" ? "line" : b.t === "desc" ? "desc" : b.t); } };
  const npcs = s.npcs.filter((n) => n.name);
  // よく使うものを前に、残りは「その他」の中に
  const MAIN = ["desc", "line", "proc", "note", "check"];
  const picker = (after) => (
    <div className="sc-pick" role="group" aria-label="ブロックを足す">
      {MAIN.map((k) => <button key={k} type="button" className="main" onClick={() => insert(after, k)}>{BLOCKS[k].n}</button>)}
      <details className="sc-more">
        <summary>その他</summary>
        <div>{Object.entries(BLOCKS).filter(([k]) => !MAIN.includes(k)).map(([k, v]) => <button key={k} type="button" onClick={(e) => { e.currentTarget.closest("details").open = false; insert(after, k); }}>{v.n}</button>)}</div>
      </details>
    </div>
  );
  return (
    <section className="sc-sec sc-chap">
      <div className="sc-chead">
        <span className="sc-cno num">{chapterNo(s, ch)}</span>
        <input className="sc-ctitle" value={ch.title} maxLength={80} placeholder="章の名前（例：エントランスホールと廊下）" onChange={(e) => setCh({ title: e.target.value })} />
        <select value={ch.phase} aria-label="フェイズ" onChange={(e) => setCh({ phase: e.target.value })}>{PHASES.map((p) => <option key={p.key} value={p.key}>{p.n}</option>)}</select>
        <Mini onUp={idx > 0 ? () => reorder(-1) : null} onDown={idx < same.length - 1 ? () => reorder(1) : null}
          onDup={() => { const c = { ...structuredClone(ch), id: newId(), title: `${ch.title} のコピー`, blocks: ch.blocks.map((b) => ({ ...structuredClone(b), id: newId() })) }; up((x) => ({ ...x, chapters: [...x.chapters, c] })); setView(c.id); }}
          onDel={() => { const rest = s.chapters.filter((c) => c.id !== ch.id); removeWithUndo(up, `章「${ch.title || chapterNo(s, ch)}」`, (x) => ({ ...x, chapters: x.chapters.filter((c) => c.id !== ch.id) })); setView(rest[0]?.id || "meta"); }} />
      </div>
      {ch.blocks.map((b, i) => (
        <div key={b.id} className={`sc-blk sc-b-${b.t}`}>
          <div className="sc-bh">
            <select className="sc-btype" value={b.t} aria-label="ブロックの種類" onChange={(e) => setB(i, { ...newBlock(e.target.value), id: b.id, text: b.text })}>{Object.entries(BLOCKS).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}</select>
            {b.t === "line" && (
              <span className="sc-who">
                <select value={npcs.some((n) => n.id === b.speaker) ? b.speaker : b.speaker ? "__free" : ""} aria-label="話者" onChange={(e) => setB(i, { speaker: e.target.value === "__free" ? " " : e.target.value })}>
                  <option value="">話者を選ぶ</option>{npcs.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}<option value="__free">名前を直接入れる</option>
                </select>
                {b.speaker && !npcs.some((n) => n.id === b.speaker) && <input value={b.speaker.trim()} maxLength={40} placeholder="話者の名前" onChange={(e) => setB(i, { speaker: e.target.value || " " })} />}
              </span>
            )}
            {b.t === "check" && <span className="sc-chk2">
              <select value={b.stat} aria-label="能力値" onChange={(e) => setB(i, { stat: e.target.value })}>{[...STATS, "体/霊/巧", "任意"].map((x) => <option key={x}>{x}</option>)}</select>
              <select value={b.diff} aria-label="難易度" onChange={(e) => setB(i, { diff: e.target.value })}>{DIFFS.map((d) => <option key={d}>{d}</option>)}</select>
            </span>}
            {b.t === "info" && <input className="sc-cond" value={b.cond} maxLength={200} placeholder="開示する条件（例：【霊】判定に成功したら）" onChange={(e) => setB(i, { cond: e.target.value })} />}
            {b.t === "trigger" && <input className="sc-cond" value={b.when} maxLength={200} placeholder="〇〇時（例：共啼撃破時、3ターン目の開始時）" onChange={(e) => setB(i, { when: e.target.value })} />}
            <Mini onUp={i > 0 ? () => setBlocks((bs) => move(bs, i, -1)) : null} onDown={i < ch.blocks.length - 1 ? () => setBlocks((bs) => move(bs, i, 1)) : null}
              onDel={() => removeWithUndo(up, BLOCKS[b.t].n, (x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === ch.id ? { ...c, blocks: c.blocks.filter((y) => y.id !== b.id) } : c)) }))} />
          </div>
          {b.t === "image" ? (
            <>
              <ImageBlock b={b} set={(patch) => setB(i, patch)} />
              <input value={b.text} maxLength={200} placeholder={BLOCKS.image.hint} aria-label="キャプション" onChange={(e) => setB(i, { text: e.target.value })} />
            </>
          ) : b.t === "branch" ? (
            <div className="sc-br">
              {(b.opts || []).map((o, j) => (
                <div key={o.id} className="sc-bro">
                  <input value={o.label} maxLength={200} placeholder="条件（例：交渉に成功した）" onChange={(e) => setB(i, { opts: b.opts.map((x, n) => (n === j ? { ...x, label: e.target.value } : x)) })} />
                  <span aria-hidden="true">→</span>
                  <select value={o.to} aria-label="行き先の章" onChange={(e) => setB(i, { opts: b.opts.map((x, n) => (n === j ? { ...x, to: e.target.value } : x)) })}>
                    <option value="">行き先の章</option>{s.chapters.filter((c) => c.id !== ch.id).map((c) => <option key={c.id} value={c.id}>{chapterLabel(s, c)}</option>)}
                  </select>
                  {o.to && <button type="button" className="sc-link" onClick={() => setView(o.to)}>開く</button>}
                  <Mini onDel={() => setB(i, { opts: b.opts.filter((_, n) => n !== j) })} />
                </div>
              ))}
              <button type="button" className="sc-link" onClick={() => setB(i, { opts: [...(b.opts || []), { id: newId(), label: "", to: "" }] })}>＋ 分岐を足す</button>
            </div>
          ) : b.t === "table" ? (
            <TableBlock b={b} set={(patch) => setB(i, patch)} />
          ) : b.t === "timeline" ? (
            <TimelineBlock b={b} set={(patch) => setB(i, patch)} />
          ) : b.t === "doc" ? (
            <div className="sc-doc">
              <input value={b.title} maxLength={120} placeholder="資料の名前（例：被害者の手記、調査報告書）" aria-label="資料の名前" onChange={(e) => setB(i, { title: e.target.value })} />
              <Area rows={5} value={b.text} onChange={(v) => setB(i, { text: v })} placeholder={BLOCKS.doc.hint} autoFocus={focusId === b.id} onKeyDown={keys(b)} />
            </div>
          ) : b.t === "ending" ? (
            <div className="sc-end">
              <div className="sc-endh">
                <input value={b.title} maxLength={120} placeholder="エンディングの名前（例：True End）" aria-label="エンディングの名前" onChange={(e) => setB(i, { title: e.target.value })} />
                <input value={b.cond} maxLength={200} placeholder="条件（例：共啼を撃破し、少女を保護した）" aria-label="エンディングの条件" onChange={(e) => setB(i, { cond: e.target.value })} />
              </div>
              <Area rows={4} value={b.text} onChange={(v) => setB(i, { text: v })} placeholder={BLOCKS.ending.hint} autoFocus={focusId === b.id} onKeyDown={keys(b)} />
            </div>
          ) : b.t === "goal" ? (
            <input className="sc-goal" value={b.text} maxLength={300} placeholder={BLOCKS.goal.hint} autoFocus={focusId === b.id} onChange={(e) => setB(i, { text: e.target.value })} onKeyDown={keys(b)} />
          ) : (
            <>
              {b.t === "check" && <p className="sc-lbl">成功したとき</p>}
              <Area value={b.text} onChange={(v) => setB(i, { text: v })} placeholder={b.t === "check" ? "伝えること・起きること" : BLOCKS[b.t].hint} autoFocus={focusId === b.id} onKeyDown={keys(b)} />
              {b.t === "check" && <><p className="sc-lbl">失敗したとき</p><Area value={b.fail} onChange={(v) => setB(i, { fail: v })} placeholder="空欄なら書き出しません" className="sc-fail" /></>}
            </>
          )}
          <div className="sc-ins">{adding === b.id ? picker(b.id) : <button type="button" className="sc-plus" onClick={() => setAdding(b.id)} aria-label="ここにブロックを足す">＋</button>}</div>
        </div>
      ))}
      <div className="sc-tail"><p>ブロックを足す<small>入力中に Ctrl+Enter で、同じ種類を下に足せます</small></p>{picker(null)}</div>
    </section>
  );
}

// 任務依頼票の下書きを渡して、起票画面へ
async function goMission(s, nav) {
  const m = s.meta, r = s.rewards || {};
  const n = String(m.pcs || "").match(/\d+/)?.[0];
  const budget = String(r.items?.[0]?.budget || "").match(/^\d{1,3}$/)?.[0] || "";
  const leisure = String(r.leisure || "").match(/^\d{1,3}$/)?.[0] || "";
  const link = (s.links || []).find((l) => urlOk(l.url))?.url || "";
  const conditions = [`PC：${m.pcs}`, `作成：${m.build}`, `難易度：${m.diff}`, `キャラロスト：${m.lost}`, m.time && `予定プレイ時間：${m.time}`, s.regulation?.trim()].filter(Boolean).join("\n").slice(0, 1000);
  let thumb = "";
  if (s.thumb?.src) { try { thumb = (await imageDataOf(s.thumb)) || ""; } catch { /* 画像なしで続ける */ } }
  const draft = { at: Date.now(), title: s.title.slice(0, 80), scenario_name: s.title.slice(0, 80), summary: (s.trailer || "").slice(0, 4000), conditions, slots: n && Number(n) <= 12 ? n : "", reward_budget: budget, reward_leisure: leisure, scenario_url: link, thumb };
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); }
  catch { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, thumb: "" })); toast("サムネイルが大きすぎたので、画像は依頼票で選び直してください"); } catch { return toast.error("下書きを渡せませんでした"); } }
  nav("/missions?new=1");
  }

// 起票・公開：このシナリオで募集を出す／サイトで公開する
function ShareView({ s, up }) {
  const nav = useNavigate();
  return (
    <section className="sc-sec">
      <h2>起票・公開</h2>
      <div className="sc-mis">
        <div><b>任務依頼票を起票する</b><small>このシナリオでPLを募集します。シナリオ名・あらすじ・PC数・レギュレーション・報酬・サムネイル・掲載先を依頼票に写し、起票の画面を開きます。中身を確かめてから起票してください（ログインが要ります）。</small></div>
        <button type="button" className="btn fill press" onClick={() => goMission(s, nav)}>依頼票に写す</button>
      </div>
      <PublishPanel s={s} up={up} />
    </section>
  );
}

function PublishPanel({ s, up }) {
  const { user, ready } = useSession();
  const [pub, setPub] = useState(undefined); // undefined：確認中、null：未公開
  const [listed, setListedS] = useState(true);
  const [author, setAuthor] = useState(() => { try { return localStorage.getItem("tfcs.scn.author") || ""; } catch { return ""; } });
  const [busy, setBusy] = useState("");
  useEffect(() => { if (!ready) return; if (!user) { setPub(null); return; } getMine(s.id).then((r) => { setPub(r); if (r) { setListedS(r.listed); if (r.author) setAuthor(r.author); } }, () => setPub(null)); }, [ready, user, s.id]);
  const url = pub ? `${location.origin}${publicPath(pub.id)}` : "";
  const n = countImages(s);
  const go = async () => {
    if (!pub && !window.confirm(`「${s.title}」をサイトで公開します。${listed ? "公開シナリオの一覧に載り、誰でも読めます。" : "リンクを知っている人だけが読めます。"}GMメモと、テーマ・プロット・相関図の下書きは公開しません。${n ? `画像${n}枚もサイトに上げます。` : ""}`)) return;
    setBusy("公開しています…");
    try { localStorage.setItem("tfcs.scn.author", author); } catch { /* 続ける */ }
    try {
      const r = await publish(s, { listed, author }, (i, t) => setBusy(`画像を上げています（${i}/${t}）…`));
      setPub(r); toast.success(pub ? "公開中の内容を、今の版に更新しました" : "公開しました");
    } catch (e) { toast.error(e.message || "公開できませんでした"); } finally { setBusy(""); }
  };
  const toggle = async (v) => {
    setListedS(v);
    if (!pub) return;
    try { await setListed(pub.id, v); setPub({ ...pub, listed: v }); toast.success(v ? "一覧に載せました" : "一覧から外しました（リンクからは読めます）"); } catch { setListedS(!v); toast.error("切り替えられませんでした"); }
  };
  const down = async () => {
    if (!window.confirm("公開をやめます。リンクからも一覧からも読めなくなり、公開のために上げた画像も消えます。端末の中のシナリオはそのまま残ります。")) return;
    setBusy("取り下げています…");
    try { await unpublish(s.id); setPub(null); toast.success("公開をやめました"); } catch { toast.error("取り下げられませんでした"); } finally { setBusy(""); }
  };
  const pull = async () => {
    if (!window.confirm(`この端末の下書きを、公開中の版（${fmt(pub.updated_at)}）の内容に置き換えます。GMメモと、テーマ・プロット・相関図はそのまま残ります。今の下書きは版の履歴に残すので、元に戻せます。`)) return;
    setBusy("取り込んでいます…");
    try {
      const d = await getMineData(s.id);
      if (!mergePublic(s, d)) throw new Error();
      await putSnapshot(s, "公開中の版を取り込む前");
      up((x) => mergePublic(x, d));
      toast.success("公開中の版を下書きに取り込みました。版の履歴から元に戻せます");
    } catch { toast.error("取り込めませんでした。下書きは変わっていません"); } finally { setBusy(""); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast.success("URLをコピーしました"); } catch { toast.error("コピーできませんでした"); } };
  return (
    <div className="sc-pub">
      <div className="sc-pubh"><b>サイトで公開する</b>{pub && <span className="sc-tag">{pub.listed ? "一覧に掲載中" : "リンクのみで公開中"}</span>}</div>
      <p className="sc-note">シナリオを読む画面（進行モードと同じ見た目）をサイトに置きます。GMメモと、テーマ・プロット・相関図の下書きは公開しません。挿入した画像も一緒に上げます（{n}枚、30枚まで）。</p>
      {!ready || pub === undefined ? <p className="sc-note">確認しています…</p> : !user ? <p className="sc-note">公開するには<Link className="ulink" to={`/login?next=${encodeURIComponent(`/scenario?id=${s.id}`)}`}>ログイン</Link>してください。</p> : <>
        <label className="sc-chk"><input type="checkbox" checked={listed} onChange={(e) => toggle(e.target.checked)} />公開シナリオの一覧に載せる<small>外すと、リンクを知っている人だけが読めます</small></label>
        <Field label="作者名（任意）"><input value={author} maxLength={40} onChange={(e) => setAuthor(e.target.value)} placeholder="一覧と読む画面に出ます" /></Field>
        {pub && <div className="sc-publink"><a href={url} target="_blank" rel="noopener noreferrer" className="ulink">{url}</a><button type="button" className="btn press" onClick={copy}>URLをコピー</button></div>}
        <div className="sc-acts">
          <button type="button" className="btn fill press" onClick={go} disabled={!!busy}>{busy || (pub ? "今の版で更新する" : "公開する")}</button>
          {pub && <button type="button" className="btn press" onClick={pull} disabled={!!busy}>公開中の版を下書きに取り込む</button>}
          {pub && <button type="button" className="btn press" onClick={down} disabled={!!busy}>公開をやめる</button>}
        </div>
        {pub && <p className="sc-note">端末で直した内容は、「今の版で更新する」を押すまで公開中のものには反映されません。</p>}
      </>}
    </div>
  );
}

function ExportView({ s }) {
  const [mode, setMode] = useState("text");
  const text = useMemo(() => scenarioText(s, mode), [s, mode]);
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success("コピーしました"); } catch { toast.error("コピーできませんでした"); } };
  const print = async () => {
    const w = window.open("", "_blank"); // ポップアップ扱いにならないよう、押した直後に開く
    if (!w) return toast.error("新しいタブを開けませんでした。ポップアップを許可してください");
    w.document.write("<p style='font-family:sans-serif'>画像を準備しています…</p>");
    const imgs = await collectImages(s);
    w.document.open(); w.document.write(scenarioHtml(s, imgs)); w.document.close();
    setTimeout(() => w.print(), 900);
  };
  const saveFile = async () => download(scenarioJson(s, await collectImages(s)), fileName(s, "tfscenario.json"), "application/json");
  const sceneZip = async () => {
    const z = await sceneImagesZip(s, await collectImages(s));
    if (!z) return toast("画像ブロックに画像が入っていません");
    download(z.blob, fileName(s, "scenes.zip"), "application/zip");
    toast.success(`${z.count}枚をまとめました`);
  };
  const modes = { text: ["テキスト", "txt"], md: ["Markdown", "md"], pixiv: ["pixiv用", "txt"] };
  return (
    <section className="sc-sec">
      <h2>書き出す</h2>
      <div className="sc-seg">{Object.entries(modes).map(([k, [n]]) => <button key={k} type="button" className={mode === k ? "on" : ""} aria-pressed={mode === k} onClick={() => setMode(k)}>{n}</button>)}</div>
      <p className="sc-note">{mode === "text" ? "見出しを■◆◇で付けた汎用のテキスト。TALTOの本文などに。画像は［画像：キャプション］の目印になります。" : mode === "md" ? "Markdownの見出し付き。対応しているエディタやGitHubに。" : "pixivの [chapter:] で目次ができ、フェイズごとに [newpage] で改ページします。"}</p>
      <div className="sc-acts">
        <button type="button" className="btn fill press" onClick={copy}>全文をコピー</button>
        <button type="button" className="btn press" onClick={() => download(text, fileName(s, modes[mode][1]))}>ファイルで保存</button>
        <button type="button" className="btn press" onClick={print}>印刷・PDF</button>
        <button type="button" className="btn press" onClick={saveFile}>シナリオファイル（画像も入ります）</button>
        <button type="button" className="btn press" onClick={sceneZip}>シーン用の画像（ZIP）</button>
      </div>
      <p className="sc-note">シーン用の画像は、挿入した画像を章の順番の名前（01_2-1_…）でまとめます。ココフォリアのシーンを作るときに、順番どおり背景や前景へ入れられます。ルビは「｜漢字《かな》」、傍点は「《《文字》》」で書くと、pixiv用・Markdown・印刷ではそれぞれの形に直ります。</p>
      <pre className="sc-pre">{text}</pre>
    </section>
  );
}
