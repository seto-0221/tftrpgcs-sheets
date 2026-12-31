// 分岐図と、テーマ・プロット・相関図
import { PHASES, chapterNo, chapterLabel, newId } from "@/lib/scenario/model";

const W = 260, NH = 56, GAP = 14, HEAD = 34, LANE = 18;

export function FlowView({ s, setView }) {
  // 並び：フェイズごとに章を上から
  const pos = new Map();
  const heads = [];
  let y = 0;
  for (const p of PHASES) {
    const cs = s.chapters.filter((c) => c.phase === p.key);
    if (!cs.length) continue;
    heads.push({ y, n: `${p.no}. ${p.n}` });
    y += HEAD;
    cs.forEach((c, i) => { pos.set(c.id, { y, i, last: i === cs.length - 1 }); y += NH + GAP; });
    y += 10;
  }
  const H = Math.max(y, 60);
  const edges = [];
  for (const c of s.chapters) for (const b of c.blocks) if (b.t === "branch") for (const o of b.opts || []) {
    if (!o.label && !o.to) continue;
    edges.push({ from: c, to: s.chapters.find((x) => x.id === o.to), label: o.label });
  }
  // 短い矢印ほど内側のレーンに
  const drawn = edges.filter((e) => e.to && pos.has(e.to.id)).map((e) => ({ ...e, span: Math.abs(pos.get(e.to.id).y - pos.get(e.from.id).y) })).sort((a, b) => a.span - b.span);
  drawn.forEach((e, i) => { e.lane = i; });
  edges.forEach((e, i) => { e.n = i + 1; });
  const right = W + 24 + Math.max(drawn.length, 1) * LANE;
  const endings = s.chapters.flatMap((c) => c.blocks.filter((b) => b.t === "ending").map((b) => ({ c, b })));
  const count = (c, t) => c.blocks.filter((b) => b.t === t).length;

  if (!s.chapters.length) return <section className="sc-sec"><h2>分岐図</h2><p className="sc-note">章を足すと、ここに流れが出ます。</p></section>;
  return (
    <section className="sc-sec">
      <h2>分岐図<small>章の流れと、分岐ブロックの行き先。章を押すと開きます</small></h2>
      <div className="sc-flow">
        <div className="sc-flowin" style={{ width: right, height: H }}>
          <svg width={right} height={H} aria-hidden="true">
            <defs><marker id="sc-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" fill="#16181d" /></marker></defs>
            {s.chapters.map((c) => { const p = pos.get(c.id); return p && !p.last ? <line key={c.id} x1={22} y1={p.y + NH} x2={22} y2={p.y + NH + GAP} stroke="#b6bac4" strokeWidth="2" /> : null; })}
            {drawn.map((e) => {
              const a = pos.get(e.from.id).y + NH / 2 - 6, b = pos.get(e.to.id).y + NH / 2 + 6, x = W + 18 + e.lane * LANE;
              return (
                <g key={e.n}>
                  <path d={`M${W} ${a}H${x}V${b}H${W + 4}`} fill="none" stroke="#16181d" strokeWidth="1.5" markerEnd="url(#sc-ar)" />
                  <circle cx={x} cy={(a + b) / 2} r="9" fill="#fff" stroke="#16181d" strokeWidth="1.5" />
                  <text x={x} y={(a + b) / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="700">{e.n}</text>
                </g>
              );
            })}
          </svg>
          {heads.map((h) => <p key={h.n} className="sc-flowph" style={{ top: h.y }}>{h.n}</p>)}
          {s.chapters.map((c) => {
            const p = pos.get(c.id);
            if (!p) return null;
            const tags = [["判定", count(c, "check")], ["分岐", count(c, "branch")], ["戦闘", count(c, "goal")], ["エンディング", count(c, "ending")]].filter(([, n]) => n);
            return (
              <button key={c.id} type="button" className="sc-node" style={{ top: p.y, width: W, height: NH }} onClick={() => setView(c.id)}>
                <span className="num">{chapterNo(s, c)}</span>
                <b>{c.title || "無題の章"}</b>
                {tags.length > 0 && <small>{tags.map(([n, k]) => `${n}${k > 1 ? k : ""}`).join("・")}</small>}
              </button>
            );
          })}
        </div>
      </div>
      {edges.length > 0 && <>
        <h3>分岐</h3>
        <ol className="sc-flowl">{edges.map((e) => (
          <li key={e.n}><span className="num">{e.n}</span><span>{e.label || "（条件なし）"}<small>{chapterLabel(s, e.from)} → {e.to ? chapterLabel(s, e.to) : <em className="sc-warn">行き先が決まっていません</em>}</small></span></li>
        ))}</ol>
      </>}
      {endings.length > 0 && <>
        <h3>エンディング</h3>
        <ul className="sc-flowl">{endings.map(({ c, b }) => (
          <li key={b.id}><button type="button" className="sc-link" onClick={() => setView(c.id)}>{b.title || "（名前なし）"}</button><span>{b.cond || "（条件なし）"}<small>{chapterLabel(s, c)}</small></span></li>
        ))}</ul>
      </>}
    </section>
  );
}

export function PlotView({ s, up, Area, Mini }) {
  const p = s.plot || { theme: "", goal: "", beats: [], rels: [] };
  const setP = (patch) => up((x) => ({ ...x, plot: { ...(x.plot || p), ...patch } }));
  const people = [{ id: "PC", name: "PC" }, ...s.npcs.filter((n) => n.name), ...s.enemies.filter((e) => e.name)];
  const nameOf = (id) => people.find((x) => x.id === id)?.name || "";
  const mv = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const a = [...arr]; [a[i], a[j]] = [a[j], a[i]]; return a; };
  const setRel = (i, patch) => setP({ rels: p.rels.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  const setBeat = (i, patch) => setP({ beats: p.beats.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  return (
    <section className="sc-sec">
      <h2>テーマ・プロット・相関図<small>書くための下書き。書き出しや印刷には入りません</small></h2>
      <h3>テーマ</h3>
      <Area rows={2} value={p.theme} onChange={(v) => setP({ theme: v })} placeholder="このシナリオで描きたいこと（例：守るために嘘をつく祓魔師）" />
      <h3>PLに持ち帰ってほしいもの</h3>
      <Area rows={2} value={p.goal} onChange={(v) => setP({ goal: v })} placeholder="遊び終えたときの気持ち、見せ場（例：最後の一撃を誰に託すか）" />
      <h3>プロット</h3>
      <ol className="sc-beats">{p.beats.map((b, i) => (
        <li key={b.id}>
          <div className="sc-beath"><span className="num">{i + 1}</span><input value={b.title} maxLength={120} placeholder="場面・出来事（例：依頼人が嘘をついていると分かる）" aria-label={`プロット${i + 1}の見出し`} onChange={(e) => setBeat(i, { title: e.target.value })} />
            <Mini onUp={i > 0 ? () => setP({ beats: mv(p.beats, i, -1) }) : null} onDown={i < p.beats.length - 1 ? () => setP({ beats: mv(p.beats, i, 1) }) : null} onDel={() => setP({ beats: p.beats.filter((_, n) => n !== i) })} /></div>
          <Area rows={1} value={b.text} onChange={(v) => setBeat(i, { text: v })} placeholder="メモ" />
        </li>
      ))}</ol>
      <button type="button" className="sc-link" onClick={() => setP({ beats: [...p.beats, { id: newId(), title: "", text: "" }] })}>＋ プロットを足す</button>
      <h3>相関図<small className="sc-h3s">「Aから → Bへ」の向きで書きます。お互いの関係は2行に分けてください。登場人物・エネミーに名前を付けると選べます</small></h3>
      <div className="sc-rels">{p.rels.map((r, i) => (
        <div key={r.id} className="sc-rel">
          <select value={r.a} aria-label="誰から" onChange={(e) => setRel(i, { a: e.target.value })}><option value="">誰から</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <span className="sc-relar" aria-hidden="true">から</span>
          <input value={r.label} maxLength={60} placeholder="関係（例：恩人だと思っている）" aria-label="関係" onChange={(e) => setRel(i, { label: e.target.value })} />
          <span className="sc-relar" aria-hidden="true">→</span>
          <select value={r.b} aria-label="誰へ" onChange={(e) => setRel(i, { b: e.target.value })}><option value="">誰へ</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <Mini onDel={() => setP({ rels: p.rels.filter((_, n) => n !== i) })} />
        </div>
      ))}</div>
      <button type="button" className="sc-link" onClick={() => setP({ rels: [...p.rels, { id: newId(), a: "", b: "", label: "" }] })}>＋ 関係を足す</button>
      <RelChart rels={p.rels.filter((r) => r.a && r.b && r.a !== r.b && nameOf(r.a) && nameOf(r.b))} nameOf={nameOf} />
    </section>
  );
}

export function RelChart({ rels, nameOf }) {
  if (!rels.length) return null;
  const ids = [...new Set(rels.flatMap((r) => [r.a, r.b]))];
  const VW = 520, VH = ids.length > 6 ? 460 : 380, cx = VW / 2, cy = VH / 2, R = Math.min(VW, VH) / 2 - 54;
  const pt = new Map(ids.map((id, i) => {
    const t = -Math.PI / 2 + (i / ids.length) * Math.PI * 2;
    return [id, ids.length === 1 ? [cx, cy] : [cx + Math.cos(t) * R, cy + Math.sin(t) * R]];
  }));
  const box = (id) => { const n = nameOf(id); return { w: Math.min(140, n.length * 14 + 22), h: 30 }; };
  // 線を名札の縁で止める
  const clip = (from, to, id) => {
    const [x1, y1] = from, [x2, y2] = to, { w, h } = box(id), dx = x2 - x1, dy = y2 - y1;
    const k = Math.min(w / 2 / Math.abs(dx || 1e-6), h / 2 / Math.abs(dy || 1e-6), 1);
    return [x2 - dx * k, y2 - dy * k];
  };
  return (
    <div className="sc-relc">
      <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label="相関図">
        <defs><marker id="sc-ar2" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#16181d" /></marker></defs>
        {rels.map((r) => {
          // 双方向は2本の線を左右に離し、どちらも矢印の先を相手に向ける。線の真ん中にも向きの三角を置く
          const both = rels.some((x) => x.a === r.b && x.b === r.a);
          const A = pt.get(r.a), B = pt.get(r.b);
          const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
          const ux = (B[0] - A[0]) / len, uy = (B[1] - A[1]) / len; // 向き
          const off = both ? 30 : 0, nx = -uy * off, ny = ux * off;
          const c = [mx + nx * 2, my + ny * 2];
          const s0 = clip(c, A, r.a), e0 = clip(c, B, r.b);
          const px = 0.25 * s0[0] + 0.5 * c[0] + 0.25 * e0[0], py = 0.25 * s0[1] + 0.5 * c[1] + 0.25 * e0[1]; // 曲線の真ん中
          const ang = (Math.atan2(e0[1] - s0[1], e0[0] - s0[0]) * 180) / Math.PI;
          // 文字は線の外側へ。双方向なら自分の線の側、片方向なら上側
          const sx = both ? -uy : (-uy || 0) * (uy > 0 ? 1 : -1) || 0, sy = both ? ux : -Math.abs(ux) || -1;
          const lw = (r.label || "").length * 13;
          const d = 14 + Math.abs(sx) * (lw / 2 + 6);
          return (
            <g key={r.id}>
              <path d={`M${s0[0]} ${s0[1]}Q${c[0]} ${c[1]} ${e0[0]} ${e0[1]}`} fill="none" stroke="#16181d" strokeWidth="1.5" markerEnd="url(#sc-ar2)" />
              <path d="M-6 -5L6 0L-6 5z" fill="#16181d" transform={`translate(${px} ${py}) rotate(${ang})`} />
              {r.label && <text x={px + sx * d} y={py + sy * d + 4} textAnchor="middle" fontSize="13" className="sc-rell">{r.label}</text>}
            </g>
          );
        })}
        {ids.map((id) => {
          const [x, y] = pt.get(id), { w, h } = box(id);
          return (
            <g key={id}>
              <rect x={x - w / 2} y={y - h / 2} width={w} height={h} fill={id === "PC" ? "#16181d" : "#fff"} stroke="#16181d" strokeWidth="1.5" />
              <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={id === "PC" ? "#fff" : "#16181d"}>{nameOf(id).slice(0, 9)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
