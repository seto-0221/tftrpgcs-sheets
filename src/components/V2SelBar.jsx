import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { exportCharacterBundle, downloadJson } from "@/lib/tfcsExport";
import { selection, useSelection } from "@/lib/koma";
import V2KomaPanel from "./V2KomaPanel";

// 選択中のシートの帯。台帳を移動しても選択は残る
export default function V2SelBar({ items }) {
  const keys = useSelection();
  const [koma, setKoma] = useState(false);
  const nav = useNavigate();
  // 合同照会（並べて見る）は8件まで
  const entries = keys.map((k) => items.find((x) => x.key === k)).filter(Boolean);
  const h = entries.filter((x) => x.t === "human").length;
  const json = () => {
    const bundle = exportCharacterBundle(entries.map((x) => ({ sheetType: x.t, record: x.r })));
    downloadJson(bundle, `TFCS_sheets_${new Date().toLocaleDateString("sv")}.json`);
  };
  return (
    <>
      <div className={`selbar${entries.length && !koma ? " on" : ""}`} role="region" aria-label="選択中のシート">
        <div className="wrap">
          <p><b className="num">{entries.length}</b>件を指定中<span>人物{h}・界異{entries.length - h}</span></p>
          <button type="button" className="x press" onClick={selection.clear}>指定解除</button>
          <button type="button" className="press" onClick={() => nav(`/party/?ids=${entries.slice(0, 8).map((x) => x.r.id).join(",")}`)} title={entries.length > 8 ? "並べられるのは8件までです" : undefined}>並べて見る</button>
          <button type="button" className="press" onClick={json}>JSON出力</button>
          <button type="button" className="fill press" onClick={() => setKoma(true)}>コマ出力</button>
        </div>
      </div>
      <V2KomaPanel open={koma} entries={entries} onClose={() => setKoma(false)} />
    </>
  );
}
