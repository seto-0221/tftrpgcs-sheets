// 成長の履歴：シートを直すたびにデータベースが残す「変わった項目の前と後」を、読める言葉にして並べる
// 持ち主は、メモ・日付の直し・削除と、「この保存の前に戻す」ができる
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { updateSheet, invalidateSheets } from "@/lib/sheets";
import { addedBudget, numIn } from "@/lib/budget";
import useSheets from "@/components/useSheets";
import { Secret, VisMark, useSee, useLock } from "@/components/Secret";
import { secLv, redact } from "@/lib/vis";

const NUM = { body: "体", spirit: "霊", dexterity: "巧", magic: "術", hp: "体力", spiritual_power: "霊力", mobility: "機動力", evasion_dice: "回避ダイス", armor: "装甲", fortitude: "強度", defilement: "穢装", ability_points: "能力値ポイント" };
const LISTS = { supply_equipment: "支給装備", offensive_implements: "攻性祭具", defensive_implements: "防性祭具", exorcism: "祓魔術", skills: "特技", secret_techniques: "奥義", ritual_seal: "式法絶印", attack_abilities: "攻撃能力", special_abilities: "特殊能力" };
const TEXT = { name: "名前", name_furigana: "ふりがな", player_name: "PL", catchphrase: "決め台詞", age: "年齢", gender: "性別", build_method: "作成", classification: "分類", classification_custom: "分類", affiliation: "所属", affiliation_custom: "所属", rank: "号級", evasion_type: "回避種別" };
const EDITED = { background: "背景", background_sections: "背景" };
const OTHER = { reiken_id: "使う霊剣" };

const show = (v) => (v === null || v === undefined || v === "" ? "なし" : String(v));
const label = (k) => NUM[k] || NUM[k.replace(/_modifier$/, "")] && `${NUM[k.replace(/_modifier$/, "")]}の補正` || LISTS[k] || TEXT[k] || "その他の項目";
const nameOf = (x) => x?.name || "（名前なし）";

// 1件の記録 → 読める行の配列。b / a は見られる部分だけにした「前」と「後」
function lines(keys, b, a, edited) {
  const out = [];
  for (const k of keys) {
    const x = b[k], y = a[k];
    if (JSON.stringify(x) === JSON.stringify(y)) continue;
    if (LISTS[k]) {
      const xs = Array.isArray(x) ? x : [], ys = Array.isArray(y) ? y : [];
      const names = (l) => l.map(nameOf);
      const add = ys.filter((it) => !names(xs).includes(nameOf(it)));
      const del = xs.filter((it) => !names(ys).includes(nameOf(it)));
      const mod = ys.filter((it) => { const o = xs.find((z) => nameOf(z) === nameOf(it)); return o && JSON.stringify(o) !== JSON.stringify(it); });
      for (const it of add) out.push({ kind: "add", text: `${LISTS[k]}「${nameOf(it)}」を追加` });
      for (const it of del) out.push({ kind: "del", text: `${LISTS[k]}「${nameOf(it)}」を外した` });
      for (const it of mod) out.push({ kind: "mod", text: `${LISTS[k]}「${nameOf(it)}」を直した` });
      if (!add.length && !del.length && !mod.length) out.push({ kind: "mod", text: `${LISTS[k]}の並びを変えた` });
    } else if (NUM[k] || NUM[k.replace(/_modifier$/, "")] || TEXT[k]) {
      out.push({ kind: "mod", text: `${label(k)}　${show(x)} → ${show(y)}`, num: !!(NUM[k] || NUM[k.replace(/_modifier$/, "")]) });
    } else out.push({ kind: "mod", text: `${OTHER[k] || label(k)}を${OTHER[k] ? "変えた" : "直した"}` });
  }
  for (const k of [...new Set((edited || []).map((e) => EDITED[e] || "文章"))]) out.push({ kind: "mod", text: `${k}を直した` });
  return out;
}

const fmt = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export default function SheetHistory({ t, r, isOwner }) {
  const see = useSee();
  const lock = useLock();
  const { data, reload } = useSheets();
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const level = secLv(r, "history");
  // 消費した予算・余暇（人物だけ）。予算・余暇の欄が見られる人にだけ出す
  const budgetOn = t === "human" && see(secLv(r, "budget"));
  const load = async () => {
    setBusy(true);
    const { data: rows, error } = await supabase.from("sheet_history").select("id,at,before,after,edited,note,spent_budget,spent_leisure").eq("sheet_id", r.id).order("at", { ascending: false }).limit(200);
    setBusy(false);
    if (error) return toast.error("成長の履歴を読めませんでした");
    setList(rows || []);
  };
  const head = <h3 className="bar">GROWTH<span>成長の履歴</span><VisMark level={level} /></h3>;
  if (!see(level)) return <>{head}<Secret level={level} block /></>;
  if (!list) return (
    <>{head}
      <div className="hsopen"><button type="button" className="btn press" onClick={load} disabled={busy}>{busy ? "読み込んでいます…" : "成長の履歴を見る"}</button>
        <small>能力値・特技・祓魔術などを変えた記録です。続けて保存した分（10分以内）は1件にまとまります。</small></div>
    </>
  );

  // 見る人に見えない項目は、前も後も取り除いてから比べる
  const ctx = { owner: isOwner, open: lock.open };
  const rows = list.map((h) => {
    const keys = [...new Set([...Object.keys(h.before || {}), ...Object.keys(h.after || {})])];
    const b = redact({ ...r, ...h.before, vis: r.vis }, ctx), a = redact({ ...r, ...h.after, vis: r.vis }, ctx);
    return { ...h, ls: lines(keys, b, a, h.edited), hint: budgetOn ? addedBudget(b, a) : null };
  }).filter((h) => h.ls.length || h.spent_budget != null || h.spent_leisure != null);

  const own = () => data?.items.find((z) => z.r.id === r.id)?.r;
  const patch = async (h, v) => {
    const { error } = await supabase.from("sheet_history").update(v).eq("id", h.id);
    if (error) return toast.error("直せませんでした");
    setList((xs) => xs.map((x) => (x.id === h.id ? { ...x, ...v } : x)).sort((p, q) => new Date(q.at) - new Date(p.at)));
    if ("spent_budget" in v || "spent_leisure" in v) invalidateSheets(); // 残予算・残余暇を数え直したシートを読み直す
  };
  // 消費の欄：空欄は「書かない」。離れたときに保存する
  const spent = (h, k, raw) => { const v = numIn(raw, true); const nv = v === "" || v === "-" ? null : Math.max(-9999, Math.min(9999, v)); if (nv !== (h[k] ?? null)) patch(h, { [k]: nv }); };
  const del = async (h) => {
    const has = h.spent_budget != null || h.spent_leisure != null;
    if (!window.confirm(`${fmt(h.at)} の記録を消します。シートの中身は変わりません。${has ? "\nこの記録に書いた消費（予算・余暇）も、合計から外れます。" : ""}`)) return;
    const { error } = await supabase.from("sheet_history").delete().eq("id", h.id);
    if (error) return toast.error("消せませんでした");
    setList((xs) => xs.filter((x) => x.id !== h.id));
    if (h.spent_budget != null || h.spent_leisure != null) invalidateSheets();
  };
  const restore = async (h) => {
    const cur = own();
    if (!cur) return toast.error("シートを読み込めていません。少し待ってからもう一度押してください");
    const names = [...new Set(Object.keys(h.before || {}).map(label))].join("・");
    const text = (h.edited || []).length ? "\n背景などの文章は中身を残していないので、戻せません。" : "";
    if (!window.confirm(`${fmt(h.at)} の保存で変わった項目（${names || "なし"}）を、変わる前の中身に戻します。そのあとに同じ項目を直していたら、それも戻ります。${text}\n戻したこと自体も新しい記録として残るので、あとでやり直せます。`)) return;
    if (!Object.keys(h.before || {}).length) return toast("戻せる項目がありません");
    try {
      await updateSheet(t, r.id, { ...cur, ...h.before });
      reload?.();
      toast.success("戻しました");
      setTimeout(load, 600);
    } catch { toast.error("戻せませんでした"); }
  };
  return (
    <>
      {head}
      {!rows.length ? <p className="sum">まだ記録がありません。シートを直すと、ここに残ります。</p> : (
        <ol className="hs">
          {rows.map((h) => (
            <li key={h.id}>
              <div className="hsh">
                {isOwner
                  ? <input type="date" className="num" value={ymd(h.at)} aria-label="記録の日付" onChange={(e) => { if (!e.target.value) return; const d = new Date(h.at); const [y, m, dd] = e.target.value.split("-").map(Number); d.setFullYear(y, m - 1, dd); patch(h, { at: d.toISOString() }); }} />
                  : <span className="num">{fmt(h.at).slice(0, 10)}</span>}
                {isOwner && <span className="hsact"><button type="button" onClick={() => restore(h)}>この保存の前に戻す</button><button type="button" onClick={() => del(h)}>記録を消す</button></span>}
              </div>
              <ul>{h.ls.map((l, i) => <li key={i} className={l.kind}>{l.text}</li>)}</ul>
              {isOwner
                ? <input className="hsnote" defaultValue={h.note || ""} maxLength={200} placeholder="メモ（例：〇〇の任務のあとで成長）" aria-label="記録のメモ" onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (h.note || null)) patch(h, { note: v }); }} />
                : h.note && <p className="hsn">{h.note}</p>}
              {budgetOn && (isOwner ? (
                <div className="hssp">
                  <span>消費</span>
                  <label>予算<input type="text" inputMode="numeric" className="num" defaultValue={h.spent_budget ?? ""} key={`b${h.spent_budget}`} placeholder="─" aria-label="この記録で消費した予算" onBlur={(e) => spent(h, "spent_budget", e.target.value)} /></label>
                  <label>余暇<input type="text" inputMode="numeric" className="num" defaultValue={h.spent_leisure ?? ""} key={`l${h.spent_leisure}`} placeholder="─" aria-label="この記録で消費した余暇" onBlur={(e) => spent(h, "spent_leisure", e.target.value)} /></label>
                  {h.hint?.sum > 0 && <p className="hshint">目安：{h.hint.names.join("、")}{h.spent_budget == null && <button type="button" onClick={() => patch(h, { spent_budget: h.hint.sum })}>予算に{h.hint.sum}を入れる</button>}</p>}
                </div>
              ) : (h.spent_budget != null || h.spent_leisure != null) && (
                <p className="hssp ro"><span>消費</span>{h.spent_budget != null && <>予算<b className="num">{h.spent_budget}</b></>}{h.spent_leisure != null && <>余暇<b className="num">{h.spent_leisure}</b></>}</p>
              ))}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
