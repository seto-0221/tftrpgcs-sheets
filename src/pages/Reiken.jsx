// 霊剣シート（Ex-16：霊剣解放）の閲覧と編集
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import V2Frame from "@/components/V2Frame";
import V2Loading from "@/components/V2Loading";
import useSheets from "@/components/useSheets";
import { useSession } from "@/lib/session";
import { createSheet, getSheet, updateSheet, deleteSheet, setPublic, sheetPath, sheetUrl, imgsOf } from "@/lib/sheets";
import { uploadImage, removeImages } from "@/lib/images";
import { SUGATA, KOSHIRAE, IRODORI, REIKEN_BASE, REIKEN_SOURCE, partOf } from "@/lib/reiken";
import "@/components/reiken.css";
import { LEDGERS, inLedger, ledgerRows, pad } from "@/lib/sheets";

const PARTS = [["姿", "sugata", SUGATA, "形状。攻撃の届く範囲や重さ"], ["拵", "koshirae", KOSHIRAE, "装具一式。能力値や副能力値の補正"], ["彩", "irodori", IRODORI, "特殊な能力"]];

// 霊剣の性能（閲覧画面と、使い手の人物シートの両方で使う）
export function ReikenSpec({ r, compact }) {
  return (
    <div className={`rk-spec${compact ? " compact" : ""}`}>
      {!compact && <p className="rk-base"><b>基本性能</b>{REIKEN_BASE}</p>}
      <dl className="rk-parts">{PARTS.map(([label, k, list]) => {
        const p = partOf(list, r[k]);
        return <div key={k}><dt>{label}</dt><dd>{p ? <><b>{p.n}</b><span>{p.e}</span></> : <span className="rk-none">未設定</span>}</dd></div>;
      })}</dl>
      {!compact && <p className="rk-src">出典：<a href={REIKEN_SOURCE} target="_blank" rel="noopener noreferrer" className="ulink">Ex-16：拡張ルール：霊剣解放</a>（タクティカル祓魔師TRPG）</p>}
    </div>
  );
}

// 閲覧（/s/<id>/ から、種類が霊剣のときに出す）
export function ReikenView({ r, isOwner, onChanged }) {
  const { data } = useSheets();
  const img = imgsOf(r)[0];
  const users = isOwner ? (data?.mine || []).filter((x) => x.r.reiken_id === r.id) : [];
  const copy = async () => { try { await navigator.clipboard.writeText(sheetUrl("reiken", r.id)); toast.success("URLをコピーしました"); } catch { toast.error("コピーできませんでした"); } };
  const flip = async () => {
    try { await setPublic(r.id, !r.is_public); toast.success(r.is_public ? "非公開にしました" : "公開しました"); onChanged?.(); } catch { toast.error("切り替えられませんでした"); }
  };
  return (
    <div className="wrap rk">
      <p className="rk-crumb"><Link to="/reiken" className="ulink">霊剣台帳</Link>{!r.is_public && <span className="rk-priv">非公開</span>}</p>
      <div className="rk-head">
        <div className="rk-art">{img ? <img src={img} alt={r.name} referrerPolicy="no-referrer" /> : <i>NO IMAGE</i>}</div>
        <div className="rk-main">
          <p className="rk-kind">霊剣</p>
          <h1>{r.name}{r.name_furigana && <small>{r.name_furigana}</small>}</h1>
          <ReikenSpec r={r} />
          <div className="rk-acts">
            <button type="button" className="btn press" onClick={copy}>URLをコピー</button>
            {isOwner && <>
              <Link className="btn fill press" to={`/reiken?id=${r.id}`}>編集</Link>
              <button type="button" className="btn press" onClick={flip}>{r.is_public ? "非公開にする" : "公開する"}</button>
            </>}
          </div>
          {isOwner && <p className="rk-note">{users.length ? <>使っているシート：{users.map((x, i) => <span key={x.r.id}>{i > 0 && "・"}<Link className="ulink" to={sheetPath(x.t, x.r.id)}>{x.r.name}</Link></span>)}</> : "まだどの人物シートでも使っていません。八雲大社の人物シートの編集画面で選べます。"}</p>}
        </div>
      </div>
    </div>
  );
}

// 編集（/reiken?id=）
// 霊剣台帳：公開されている霊剣と、自分の霊剣（/reiken）
function ReikenList() {
  const { data } = useSheets();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const all = data?.reiken || [];
  const uid = data?.user?.id;
  const mine = all.filter((x) => x.r.owner_id === uid);
  const pub = all.filter((x) => x.r.is_public && x.r.owner_id !== uid);
  const create = async () => {
    if (!data?.user) return nav(`/login?next=${encodeURIComponent("/reiken?new=1")}`);
    setBusy(true);
    try { const c = await createSheet("reiken", { name: "名称未設定の霊剣", is_public: false }); nav(`/reiken?id=${c.r.id}`); }
    catch { toast.error("作れませんでした。もう一度試してください"); setBusy(false); }
  };
  const [sp] = useSearchParams();
  const resumed = useRef(false);
  useEffect(() => { if (data?.user && sp.get("new") && !resumed.current) { resumed.current = true; create(); } }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const Card = ({ x }) => { const r = x.view || x.r; const im = imgsOf(r)[0]; return (
    <li><Link className="press" to={sheetPath("reiken", r.id)}>
      <span className="rk-art small">{im ? <img src={im} alt="" loading="lazy" /> : <i>NO IMAGE</i>}</span>
      <span className="rk-lt"><b>{r.name}</b>{r.name_furigana && <small>{r.name_furigana}</small>}<span>{[r.sugata, r.koshirae, r.irodori].filter(Boolean).join("・") || "未設定"}</span>{!r.is_public && <em className="rk-priv">非公開</em>}</span>
    </Link></li>); };
  return (
    <V2Frame user={data?.user} active="ledger">
      <div className="lh"><div className="wrap">
        <nav className="tabs" aria-label="台帳" ref={(el) => { const on = el?.querySelector(".on"); if (on && el.scrollWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - el.clientWidth + on.offsetWidth + 16; }}>
          {Object.keys(LEDGERS).map((k) => (
            <Link key={k} to={`/ledger?l=${k}`}>{LEDGERS[k].n}<b>{data ? pad(inLedger(ledgerRows(data), k).length) : "---"}</b></Link>
          ))}
          <Link to="/reiken" className="on" aria-current="page">霊剣<b>{data ? pad(mine.length + pub.length) : "---"}</b></Link>
        </nav>
      </div></div>
      <div className="wrap rk">
        <p className="rk-kind">REIKEN LEDGER</p>
        <h1 className="rk-lh">霊剣台帳</h1>
        <p className="rk-note">八雲大社の祓魔師が持つ霊剣（Ex-16：霊剣解放）。作った霊剣は、八雲大社所属で能力値に7以上がある人物のシートで選べます。</p>
        <div className="rk-acts"><button type="button" className="btn fill press" onClick={create} disabled={busy}>霊剣を新規作成</button></div>
        {!data ? <V2Loading /> : <>
          {uid && <><h3 className="bar">MINE<span>自分の霊剣</span></h3>{mine.length ? <ul className="rk-list">{mine.map((x) => <Card key={x.r.id} x={x} />)}</ul> : <p className="sum">まだありません。</p>}</>}
          <h3 className="bar">PUBLIC<span>公開中の霊剣</span></h3>
          {pub.length ? <ul className="rk-list">{pub.map((x) => <Card key={x.r.id} x={x} />)}</ul> : <p className="sum">公開されている霊剣はまだありません。</p>}
        </>}
      </div>
    </V2Frame>
  );
}

export default function ReikenPage() {
  const [sp] = useSearchParams();
  return sp.get("id") ? <ReikenEdit /> : <ReikenList />;
}

function ReikenEdit() {
  const [sp] = useSearchParams();
  const id = sp.get("id");
  const nav = useNavigate();
  const { user, ready } = useSession();
  const [d, setD] = useState(null);
  const [state, setState] = useState("loading");
  const [busy, setBusy] = useState("");
  const saved = useRef([]), uploaded = useRef([]);
  useEffect(() => {
    if (!ready) return;
    getSheet(id).then((x) => {
      if (!x || x.t !== "reiken") return setState("missing");
      if (!user || x.r.owner_id !== user.id) return setState("denied");
      setD(x.r); saved.current = imgsOf(x.r); setState("ready");
    }, () => setState("missing"));
  }, [id, ready, user]);
  // 保存せずに離れたら、この画面で上げた画像を片付ける
  useEffect(() => () => { const left = uploaded.current.filter((u) => !saved.current.includes(u)); if (left.length) removeImages(left); }, []);
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }));
  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("画像を選んでください");
    setBusy("縮小して送信中…");
    try { const u = await uploadImage(f, user.id); uploaded.current.push(u); set("avatar_urls", [u]); } catch { toast.error("送れませんでした。もう一度試してください"); } finally { setBusy(""); }
  };
  const save = async () => {
    if (!d.name?.trim()) return toast.error("銘（名前）を入れてください");
    setBusy("保存しています…");
    const { id: _i, owner_id: _o, created_date: _c, updated_date: _u, legacy_id: _l, classification: _cl, ...rest } = d;
    try {
      await updateSheet("reiken", id, { ...rest, name: d.name.trim() });
      await removeImages(saved.current.filter((u) => !(d.avatar_urls || []).includes(u)));
      saved.current = d.avatar_urls || []; uploaded.current = [];
      toast.success("保存しました");
      nav(sheetPath("reiken", id));
    } catch { toast.error("保存できませんでした"); setBusy(""); }
  };
  const del = async () => {
    if (!window.confirm(`霊剣「${d.name}」を削除します。この霊剣を選んでいる人物シートでは、霊剣の欄が空になります。`)) return;
    setBusy("削除しています…");
    try { await deleteSheet(id); await removeImages(d.avatar_urls || []); toast.success("削除しました"); nav("/ledger/?l=reiken"); } catch { toast.error("削除できませんでした"); setBusy(""); }
  };
  let body;
  if (state === "loading") body = <V2Loading msg="照会しています" />;
  else if (state !== "ready") body = <div className="wrap rk"><h1>{state === "denied" ? "この霊剣は編集できません" : "霊剣が見つかりません"}</h1><Link className="btn press" to="/reiken">霊剣台帳へ</Link></div>;
  else {
    const img = imgsOf(d)[0];
    body = (
      <div className="wrap rk rk-edit">
        <p className="rk-crumb"><Link to={sheetPath("reiken", id)} className="ulink">← 霊剣シートへ戻る</Link></p>
        <h1>霊剣を設計する</h1>
        <p className="rk-note">『姿』『拵』『彩』を1つずつ選びます（<a href={REIKEN_SOURCE} target="_blank" rel="noopener noreferrer" className="ulink">Ex-16：霊剣解放</a>）。八雲大社の人物シートで、この霊剣を選べるようになります。</p>
        <div className="rk-fields">
          <label className="rk-f">銘（名前）<input value={d.name || ""} maxLength={60} onChange={(e) => set("name", e.target.value)} placeholder="例：朧月" /></label>
          <label className="rk-f">読み<input value={d.name_furigana || ""} maxLength={60} onChange={(e) => set("name_furigana", e.target.value)} placeholder="例：おぼろづき" /></label>
        </div>
        <div className="rk-imged">
          <div className="rk-art small">{img ? <img src={img} alt="" referrerPolicy="no-referrer" /> : <i>NO IMAGE</i>}</div>
          <div className="rk-imgb">
            <label className="btn press">画像を選ぶ<input type="file" accept="image/*" hidden onChange={upload} /></label>
            {img && <button type="button" className="btn press" onClick={() => set("avatar_urls", [])}>外す</button>}
            <small>剣の絵を1枚載せられます。自分で描いたもの、または使ってよい素材にしてください。</small>
          </div>
        </div>
        {PARTS.map(([label, k, list, hint]) => (
          <fieldset key={k} className="rk-pick">
            <legend>『{label}』<small>{hint}</small></legend>
            <div className="rk-opts">{list.map((p) => (
              <label key={p.n} className={d[k] === p.n ? "on" : ""}>
                <input type="radio" name={k} checked={d[k] === p.n} onChange={() => set(k, p.n)} />
                <b>{label}：{p.n}</b><span>{p.e}</span>
              </label>
            ))}</div>
          </fieldset>
        ))}
        <label className="rk-chk"><input type="checkbox" checked={!!d.is_public} onChange={(e) => set("is_public", e.target.checked)} />霊剣台帳で公開する<small>公開すると、誰でもこの霊剣シートを見られます。非公開でも、自分の人物シートでは選べます。</small></label>
        <div className="rk-acts">
          <button type="button" className="btn fill press" onClick={save} disabled={!!busy}>{busy || "保存する"}</button>
          <button type="button" className="btn press" onClick={del} disabled={!!busy}>削除</button>
        </div>
      </div>
    );
  }
  return <V2Frame user={user}>{body}</V2Frame>;
}
