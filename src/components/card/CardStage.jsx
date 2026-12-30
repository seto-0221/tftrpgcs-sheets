import { Fragment, forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { qrPath, stripsOf, LINE_FONTS, SIZES } from "@/lib/card";

// 紹介カードの1枚。原寸（1920×1080 / 1080×1350）で組み、表示のときだけ縮める
const Hid = ({ children = "照会制限" }) => <span className="cd-hid">{children}</span>;
const Val = ({ f }) => (f?.hidden ? <Hid /> : f?.text || "─");
const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };
const micro = (s) => Array(8).fill(s).join("　──　");
const cells = (s) => [...(s || "")].length;

// 照会票の中身が紙に収まるよう、札を細くしていく（0→1→2）。2でも収まらなければ「続紙」に分ける
// page：1＝表、2＝続紙（祓魔術・特技などの一覧だけ）。split：表から一覧を外して続紙に回すとき
const CardStage = forwardRef(function CardStage({ m, lay, scale = 1, onArtDown, page = 1, split = false, onSplit }, ref) {
  const size = SIZES[lay.size] || SIZES.wide;
  const tall = lay.size === "tall";
  const img = m.imgs[lay.img] || m.imgs[0] || "";
  const qr = useMemo(() => qrPath(m.url), [m.url]);
  const groups = stripsOf(m, lay.strip);
  const date = today();
  const s = lay.show;
  // 名前は文字数に合わせて縮める（縦の長さに収める）
  const nameRoom = tall ? 620 : 760;
  const nameSize = Math.min(tall ? 132 : 156, Math.floor(nameRoom / (Math.max(3, cells(m.name)) * 1.05)));
  const lineSize = cells(m.line) > 30 ? 34 : cells(m.line) > 22 ? 38 : 44;
  const art = lay.art;
  const artTf = `translate(${art.x}px, ${art.y}px) scale(${art.scale})${art.flip ? " scaleX(-1)" : ""}`;
  const ph = lay.photo;
  const phBg = img ? { backgroundImage: `url("${img}")`, backgroundSize: `${ph.zoom * 100}% auto`, backgroundPosition: `${ph.x}% ${ph.y}%` } : {};
  const sup = m.supply;
  const lists = page === 2 || !split; // この面に一覧（祓魔術・特技など）を載せるか
  // 収まり具合を測る
  const s1 = useRef(null), foot = useRef(null);
  const sig = JSON.stringify([page, split, lay.size, lay.strip, s.supply, m.supply.length, m.exorcism.length, m.skills.length, m.implements.length, m.attack?.length, m.special?.length]);
  // 界異は「界異台帳」の記録票として組む（人物は人物照会票）
  const kai = !!m.kai;
  const T = kai
    ? { org: "ENV-DEPT / JINGI　BOUNDARY ANOMALY RECORD", ja: "環境庁 神祇部 界異台帳", doc: "界異記録票", en: "BOUNDARY ANOMALY RECORD", sub: "BOUNDARY ANOMALY", photo: "SPECIMEN", st: ["境界異常", "記録済"], db: "界異台帳" }
    : { org: "ENV-DEPT / JINGI　PERSONNEL INQUIRY RECORD", ja: "環境庁 神祇部 人物照会DB", doc: "人物照会票", en: "PERSONNEL INQUIRY RECORD", sub: "ENV-DEPT / JINGI", photo: "ID PHOTO", st: ["人物照会", "照会済"], db: "人物照会DB" };
  const [fit, setFit] = useState({ sig, d: 0 });
  const d = fit.sig === sig ? fit.d : 0;
  const [, setFontTick] = useState(0);
  useEffect(() => { document.fonts?.ready.then(() => setFontTick((n) => n + 1)); }, []);
  useLayoutEffect(() => {
    const box = s1.current, f = foot.current;
    if (!box || !f) return;
    const over = f.offsetTop + f.offsetHeight > box.clientHeight - 12;
    if (over && d < 2) { setFit({ sig, d: d + 1 }); return; }
    if (fit.sig !== sig) setFit({ sig, d });
    if (page === 1 && !split && over && groups.length) onSplit?.(true);
  });

  // 背景のある絵（四隅が不透明）は、影を落とさず乗算で紙に馴染ませる
  const [opaque, setOpaque] = useState({});
  const probe = (e) => {
    const el = e.currentTarget;
    try {
      const c = document.createElement("canvas"); c.width = 16; c.height = 16;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(el, 0, 0, 16, 16);
      const a = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([x, y]) => g.getImageData(x, y, 1, 1).data[3]);
      setOpaque((o) => ({ ...o, [img]: a.every((v) => v > 250) }));
    } catch { /* 読めない画像はそのまま */ }
  };
  const flat = !!opaque[img];

  return (
    <div className="cd-vp" style={{ width: size.w * scale, height: size.h * scale }}>
      <div ref={ref} className={`cd-stage ${tall ? "cd-tall" : "cd-wide"}${kai ? " cd-kai" : ""}`} style={{ width: size.w, height: size.h, transform: `scale(${scale})` }}>
        {s.bgbust && img && <div className="cd-bgbust" style={{ backgroundImage: `url("${img}")`, backgroundPosition: `${ph.x}% ${ph.y}%` }} />}
        <div className="cd-grid" />
        <img className="cd-wm" src={`${import.meta.env.BASE_URL}emblem.svg`} alt="" />
        {s.bigen && m.en && <p className="cd-bigen" aria-hidden="true">{m.en.split(" ").slice(0, 3).map((w, i) => <span key={i}>{w}</span>)}</p>}
        <div className="cd-bar cd-t">{micro(`${T.org}　QUERY CODE ${m.code}　/　${T.ja}`)}</div>
        <div className="cd-bar cd-b">{micro(`QUERY CODE ${m.code}　PL ${m.pl.hidden ? "照会制限" : m.pl.text || "─"}　${date}　TACTICAL EXORCIST`)}</div>
        <i className="cd-tm cd-a" /><i className="cd-tm cd-b2" /><i className="cd-tm cd-c" /><i className="cd-tm cd-d" />

        {/* 立ち絵（押したまま動かすと位置を変えられる） */}
        <div className="cd-art" onPointerDown={onArtDown}>
          {img
            ? <>{!flat && <img className="cd-body cd-sh" src={img} alt="" crossOrigin="anonymous" style={{ transform: `translate(26px,10px) ${artTf}` }} draggable={false} />}
                <img className={`cd-body${flat ? " cd-flat" : ""}`} src={img} alt="" crossOrigin="anonymous" onLoad={probe} style={{ transform: artTf }} draggable={false} /></>
            : <div className="cd-noimg"><b>NO IMAGE</b><span>立ち絵未登録</span></div>}
        </div>
        {s.line && m.line && <div className="cd-line" style={{ fontFamily: LINE_FONTS[lay.lineFont]?.f, fontSize: lineSize }}>「{m.line}」</div>}
        <h2 className="cd-name" style={{ fontSize: nameSize }}>{m.name}</h2>
        {m.kana && <p className="cd-kana">{m.kana}</p>}
        <div className="cd-cls">
          {m.cls.hidden ? <Hid /> : m.cls.text && <span className="cd-tag">{m.cls.text}</span>}
          {m.aff.hidden ? <Hid /> : m.aff.text && <b>{m.aff.text}</b>}
          <span>{T.sub}</span>
        </div>

        {/* 照会票（電子照会端末に表示された紙の原本） */}
        <div className="cd-doc">
          <p className="cd-vw" aria-hidden="true"><i />{page === 2 ? "続紙を表示中" : "原本画像を表示中"}<span>ORIGINAL SCAN {split || page === 2 ? `${page}/2` : "1/1"} ── 600DPI ── 100%</span></p>
          <div className="cd-papers">
            <div className="cd-sheet cd-s3" /><div className="cd-sheet cd-s2" />
            <div className={`cd-sheet cd-s1 cd-d${d}${page === 2 ? " cd-p2" : ""}`} ref={s1}>
              <i className="cd-perf" /><i className="cd-hole" style={{ top: 200 }} /><i className="cd-hole" style={{ bottom: 200 }} />
              <div className="cd-hd">
                <div><h3>{page === 2 ? `${T.doc}（続紙）` : T.doc}</h3><p>{page === 2 ? `${T.en} ── CONTINUED` : T.en}</p></div>
                <div className="cd-no">
                  <div><small>照会コード</small><b>{m.code}</b><small>QUERY CODE</small></div>
                  <svg className="cd-qr" viewBox={`0 0 ${qr.n} ${qr.n}`} role="img" aria-label="シートのURL"><path fill="#141519" d={qr.d} /></svg>
                </div>
              </div>
              {page === 2 ? <dl className="cd-fld"><div className="cd-w cd-nm2"><dt>{kai ? "名称" : "氏名"}</dt><dd>{m.name}{m.kana && <small>{m.kana}</small>}</dd></div></dl> : <>
              {kai ? <dl className="cd-fld">
                <div className="cd-w cd-nm2"><dt>名称</dt><dd>{m.name}{m.kana && <small>{m.kana}</small>}</dd></div>
                <div className="cd-w cd-rk"><dt>号級</dt><dd><Val f={m.rank} /></dd></div>
                <div className="cd-w cd-pl"><dt>PL</dt><dd><Val f={m.pl} /></dd></div>
              </dl> : <dl className="cd-fld">
                <div className="cd-w cd-nm2"><dt>氏名</dt><dd>{m.name}{m.kana && <small>{m.kana}</small>}</dd></div>
                <div><dt>分類</dt><dd><Val f={m.cls} /></dd></div>
                <div><dt>所属先</dt><dd><Val f={m.aff} /></dd></div>
                <div><dt>年齢</dt><dd><Val f={m.age} /></dd></div>
                <div><dt>性別</dt><dd><Val f={m.gender} /></dd></div>
                <div className="cd-w"><dt>作成</dt><dd><Val f={m.build} /></dd></div>
                <div className="cd-w cd-pl"><dt>PL</dt><dd><Val f={m.pl} /></dd></div>
              </dl>}
              <div className="cd-sec">能力値<span>ABILITY</span></div>
              <div className="cd-cnt">{m.ab.map((a) => <div key={a.n}><p>{a.n}</p>{a.v == null ? <b className="cd-x">─</b> : <b>{a.v}</b>}</div>)}</div>
              <div className="cd-sec">副能力値<span>DERIVED</span></div>
              <div className={`cd-dv${kai ? " cd-dv4" : ""}`}>{m.dv.map((a) => <div key={a.n}><p>{a.n}{a.hidden || (!kai && a.v == null) ? <Hid>制限</Hid> : a.v == null ? <b className="cd-x">─</b> : <b className={typeof a.v === "string" ? "cd-tx" : ""}>{a.v}</b>}</p></div>)}</div>
              </>}
              {page === 1 && s.supply && sup.length > 0 && <>
                <div className="cd-sec">支給装備<span>SUPPLY</span></div>
                <div className="cd-sup">{sup.map((e, i) => (e.more
                  ? <div key={i} className="cd-more">ほか {e.more} 件</div>
                  : <div key={i}><span className={e.hidden ? "cd-hidt" : ""}>{e.name}</span><b>{e.qty != null && e.qty !== "" ? String(e.qty).padStart(2, "0") : "─"}</b><em>個</em></div>))}</div>
              </>}
              {page === 1 && split && groups.length > 0 && <p className="cd-cont">{groups.map((g) => `${g.n} ${g.list.length}件`).join("・")}は、続紙（2枚目）に載せています。</p>}
              {lists && groups.map((g) => <Fragment key={g.k}>
                <div className="cd-sec">{g.n}<span>{g.k}</span><em className="cd-cnt2">{g.list.length}件</em></div>
                <div className="cd-tan">{g.list.map((e, i) => (e.more
                  ? <div key={i} className="cd-more">ほか {e.more} 件</div>
                  : <div key={i}><span>{String(i + 1).padStart(2, "0")}</span><b className={e.hidden ? "cd-hidt" : ""}>{e.name}</b></div>))}</div>
              </Fragment>)}
              <div style={{ flex: 1 }} />
              <div className="cd-foot" ref={foot}>
                <span>本票は環境庁神祇部 {T.db}の記録の写しです。転記・複製の際は照会コードを併記すること。<br />タクティカル祓魔師TRPG 非公式キャラクターシート　env-zingidb.jp{m.credit && `　立ち絵：${m.credit}`}</span>
                <span className="cd-hanko">神祇<br />照会</span>
              </div>
            </div>
            {page === 1 && s.photo && <div className="cd-photo"><div style={phBg}>{!img && <span>NO PHOTO</span>}</div><p><span>{m.code}</span><span>{T.photo}</span></p></div>}
            {page === 1 && s.photo && <><i className="cd-tape" style={{ right: 150, top: 136, transform: "rotate(-32deg)" }} /><i className="cd-tape" style={{ right: 34, top: 146, transform: "rotate(34deg)" }} /></>}
            {page === 1 && s.stamp && <div className={`cd-stamp cd-st${d}`}><i>{T.st[0]}</i><b>{T.st[1]}</b><span>{date}</span></div>}
          </div>
        </div>
      </div>
    </div>
  );
});
export default CardStage;
