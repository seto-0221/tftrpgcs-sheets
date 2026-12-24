import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { buildCommands, presetCommandUnits } from "@/lib/ccfolia";
import { loadCustomCommandUnits } from "@/lib/customCommandUnits";
import { defaultMemo, loadKomaOpt, saveKomaOpt, copyPawn } from "@/lib/koma";
import KomaUnitManager from "./KomaUnitManager";

const MELEE = ["smallMelee", "mediumMelee", "largeMelee", "spiritMelee"];
const RANGED = ["smallRanged", "mediumRanged", "largeRanged", "spiritRanged"];

// コマ出力の設定：基本コマンド・攻撃ユニット・自作ユニット・メモ・追加コマンド
// mode="copy" はシートから（コピーまで）、mode="set" は一括出力から（設定を覚えるだけ）
export default function KomaOptions({ open, t, r, mode = "copy", onClose }) {
  const kai = t === "kaii";
  const [opt, setOpt] = useState(null);
  const [custom, setCustom] = useState(() => loadCustomCommandUnits());
  const [manage, setManage] = useState(false);
  useEffect(() => { if (open && r) setOpt(loadKomaOpt(t, r)); }, [open, t, r]);
  const all = useMemo(
    () => [...presetCommandUnits, ...custom].filter((u) => u.scope === "both" || u.scope === t),
    [custom, t]
  );
  if (!opt || !r) return <div className={`dlg${open ? " on" : ""}`} aria-hidden={!open} />;

  const sel = opt.selected;
  const hasEvade = kai ? r.evasion_type === "あり" : true;
  const upd = (o) => { const n = { ...opt, ...o }; setOpt(n); saveKomaOpt(t, r.id, n); };
  const basic = (k) => upd({ selected: { ...sel, basic: { ...sel.basic, [k]: !sel.basic[k] } } });
  const unit = (id) => upd({ selected: { ...sel, units: sel.units.includes(id) ? sel.units.filter((u) => u !== id) : [...sel.units, id] } });
  const B = [["bodyCheck", "「体」判定"], ["spiritCheck", "「霊」判定"], ["skillCheck", "「巧」判定"], ["evade", "回避判定", !hasEvade]];
  if (!kai) B.push(["spell", "術発動判定"], ["hpView", "残り体力表示"], ["mpView", "残り霊力表示"]);
  else B.push(["intensityView", "残り強度表示"]);
  const preview = buildCommands(t, sel, opt.customText, r, all);
  const copy = async () => {
    try { await copyPawn(t, r, "", opt); toast.success("コマをコピーしました。ココフォリアに貼り付けてください"); }
    catch { toast.error("コピーできませんでした。もう一度押してください"); }
  };
  const chip = (id, label, on, dis) => (
    <button type="button" key={id} className={`chip press${on ? " on" : ""}`} aria-pressed={on} disabled={dis} onClick={() => (id.startsWith("b:") ? basic(id.slice(2)) : unit(id))}>{label}</button>
  );
  const byId = (id) => all.find((u) => u.id === id);
  return (
    <div className={`dlg koma-o${open ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="kot" aria-hidden={!open}>
      <div className="in">
        <h3 id="kot">コマ出力の設定<small>{r.name}</small></h3>
        <p>選んだ内容はこの端末に覚えておき、次からも使います。</p>
        <h4>基本コマンド</h4>
        <div className="chips2">{B.map(([k, a, dis]) => chip(`b:${k}`, dis ? `${a}（回避なし）` : a, !!sel.basic[k] && !dis, dis))}</div>
        <h4>攻撃ユニット<small>使う祭具を選ぶ</small></h4>
        <div className="chips2">{MELEE.map((id) => byId(id) && chip(id, byId(id).label, sel.units.includes(id)))}</div>
        <div className="chips2">{RANGED.map((id) => byId(id) && chip(id, byId(id).label, sel.units.includes(id)))}</div>
        <h4>自作ユニット<button type="button" className="lnk" onClick={() => setManage(!manage)}>{manage ? "管理を閉じる" : "追加・管理"}</button></h4>
        {custom.filter((u) => u.scope === "both" || u.scope === t).length
          ? <div className="chips2">{custom.filter((u) => u.scope === "both" || u.scope === t).map((u) => chip(u.id, u.label, sel.units.includes(u.id)))}</div>
          : !manage && <p className="hint">まだありません。「追加・管理」から作れます。</p>}
        {manage && <KomaUnitManager units={custom} onChange={setCustom} />}
        <h4>コマのメモ<small>ココフォリアのメモ欄に入る</small></h4>
        <textarea className="ta" rows={6} value={opt.memoText} onChange={(e) => upd({ memoText: e.target.value })} placeholder={`空のときは、次の内容が入ります\n\n${defaultMemo(t, r) || "（ここにキャラクターの設定やメモを記入）"}`} />
        <h4>追加コマンド</h4>
        <textarea className="ta mono" rows={3} value={opt.customText} onChange={(e) => upd({ customText: e.target.value })} placeholder={"1行に1つ\n例：1d100  //その他の判定"} />
        <details className="pv"><summary>出力されるコマンドを見る</summary><pre>{preview || "（コマンドなし）"}</pre></details>
        <div className="foot2">
          <button type="button" className="btn press" onClick={onClose}>{mode === "copy" ? "閉じる" : "この設定で戻る"}</button>
          {mode === "copy" && <button type="button" className="btn fill press" onClick={copy}>コマをコピー</button>}
        </div>
      </div>
    </div>
  );
}
