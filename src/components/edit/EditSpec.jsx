import { useState } from "react";
import { NumBox, SelectF } from "./Fields";
import { deriveHuman, abilityTotal, roll } from "@/lib/calc";

const AB = [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]];

// 能力値。人物は副能力値を自動計算し、補正だけを入力する
export default function EditSpec({ t, d, set }) {
  const [grow, setGrow] = useState(false);
  const kai = t === "kaii";
  const lim = grow || kai ? 99 : 12;
  const der = kai ? null : deriveHuman(d);
  const randomRoll = () => { set("body", roll()); set("spirit", roll()); set("dexterity", roll()); set("magic", Math.max(0, roll() - 3)); };
  return (
    <>
      {!kai && (
        <div className="specbar">
          <span>合計 <b className="num">{abilityTotal(d)}</b><small>（術は2倍）</small></span>
          {d.build_method === "ランダムビルド方式" && <button type="button" className="press" onClick={randomRoll}>ダイスで決める</button>}
          <button type="button" className={`press${grow ? " on" : ""}`} aria-pressed={grow} onClick={() => setGrow(!grow)}>成長（上限を外す）</button>
        </div>
      )}
      <div className="nbg">
        {AB.map(([a, k]) => <NumBox key={k} label={`// ${a}`} value={d[k]} min={0} max={lim} onChange={(v) => set(k, v)} />)}
        {AB.map(([a, k]) => <NumBox key={k + "m"} label={`${a}の補正`} value={d[`${k}_modifier`]} onChange={(v) => set(`${k}_modifier`, v)} />)}
      </div>
      {kai ? (
        <div className="nbg">
          <NumBox label="強度" value={d.fortitude} min={0} max={999} onChange={(v) => set("fortitude", v)} />
          <NumBox label="穢装" value={d.defilement} min={0} onChange={(v) => set("defilement", v)} />
          <NumBox label="機動力" value={d.mobility} min={0} onChange={(v) => set("mobility", v)} />
          <SelectF label="回避" value={d.evasion_type || "なし"} options={["なし", "あり"]} empty="なし" onChange={(v) => set("evasion_type", v || "なし")} />
          {d.evasion_type === "あり" && <NumBox label="回避ダイス" value={d.evasion_dice} min={0} onChange={(v) => set("evasion_dice", v)} />}
        </div>
      ) : (
        <div className="nbg">
          {[["体力", "hp"], ["霊力", "spiritual_power"], ["機動力", "mobility"], ["回避ダイス", "evasion_dice"]].map(([a, k]) => (
            <NumBox key={k} label={`${a}の補正`} sub={`計算値 ${der[k]} → ${der[k] + (d[`${k}_modifier`] || 0)}`} value={d[`${k}_modifier`]} onChange={(v) => set(`${k}_modifier`, v)} />
          ))}
          <NumBox label="装甲" value={d.armor_modifier} min={0} onChange={(v) => set("armor_modifier", v)} sub="祭具などによる値" />
        </div>
      )}
    </>
  );
}
