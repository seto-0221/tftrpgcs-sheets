import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import V2Frame from "@/components/V2Frame";
import useSheets from "@/components/useSheets";
import { imgsOf, sheetPath, blank } from "@/lib/sheets";
import { siteUrl } from "@/lib/supabase";
import { humanSecondary } from "@/lib/koma";
import { secLv, canSee } from "@/lib/vis";
import { badgesOf, EXORCISM_ATTACH } from "@/lib/exorcism";
import V2Loading from "@/components/V2Loading";

// 合同照会：選んだシートを横に並べて見比べる。URL（?ids=）で共有できる
// 他人のシートは見られる部分だけ（台帳と同じ view）を使う。非公開の他人のシートは並ばない
const MAX = 8;
const AB = [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]];
const DV = [["体力", "hp", "human"], ["霊力", "spiritual_power", "human"], ["強度", "fortitude", "kaii"], ["穢装", "defilement", "kaii"], ["機動力", "mobility", "both"], ["装甲", "armor", "human"], ["回避", "evasion_dice", "both"]];
const LISTS = [
  ["祓魔術", "exorcism"], ["奥義", "secret_techniques"], ["式法絶印", "ritual_seal"], ["特技", "skills"],
  ["攻性祭具", "offensive_implements"], ["防性祭具", "defensive_implements"], ["攻撃能力", "attack_abilities"], ["特殊能力", "special_abilities"], ["支給装備", "supply_equipment"],
];
const other = (v, c) => (v === "その他" ? c || "その他" : v);
const HID = <b className="hid" title="機密情報">▇▇</b>;
const NA = <b className="na" title="未記入">—</b>;

function abVal(r, k) {
  if (r._hid?.[k]) return HID;
  if (blank(r[k])) return NA;
  const m = Number(r[`${k}_modifier`]) || 0;
  return <><b>{Number(r[k]) + m}</b>{m ? <small className="md">{m > 0 ? `+${m}` : m}</small> : null}</>;
}
function dvVal(x, r, k) {
  if (r._hid?.[k]) return HID;
  if (x.t === "kaii") {
    if (k === "evasion_dice" && r.evasion_type !== "あり") return <b className="na">なし</b>;
    return blank(r[k]) ? NA : <b>{r[k]}</b>;
  }
  const v = humanSecondary(r)[k];
  return Number.isFinite(v) ? <b>{v}</b> : HID;
}
function listVal(r, k) {
  if (!canSee(secLv(r, k), { owner: false })) return <span className="sec">機密情報</span>;
  const xs = (r[k] || []).filter((it) => it?.name || it?.description);
  if (!xs.length) return NA;
  return (
    <ul>
      {xs.map((it, i) => {
        const tags = k === "exorcism" ? badgesOf(it, EXORCISM_ATTACH) : [];
        return (
          <li key={i}>
            {it.name || <span className="sec">機密情報</span>}{it.quantity ? <small className="num">×{it.quantity}</small> : null}
            {tags.map(([a, v], n) => <em key={n}>{a.label}{v?.name ? `：${v.name}` : ""}</em>)}
          </li>
        );
      })}
    </ul>
  );
}

export default function Party() {
  const [sp, setSp] = useSearchParams();
  const { data } = useSheets();
  const ids = (sp.get("ids") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX);
  const cols = useMemo(() => ids.map((id) => {
    const x = data?.items.find((y) => y.r.id === id);
    return x ? (x.view ? { ...x, r: x.view } : x) : { id, missing: true };
  }), [data, sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = cols.filter((x) => !x.missing);
  const human = shown.some((x) => x.t === "human");
  const kaii = shown.some((x) => x.t === "kaii");
  const drop = (id) => { const n = new URLSearchParams(sp); const rest = ids.filter((x) => x !== id); rest.length ? n.set("ids", rest.join(",")) : n.delete("ids"); setSp(n, { replace: true }); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(siteUrl(`/party/?ids=${ids.join(",")}`)); toast.success("この並びのURLをコピーしました"); } catch { toast.error("コピーできませんでした"); }
  };
  // 行の定義：[見出し, 中身を出す関数]。どの列にも中身がない行は出さない
  const rows = [
    ...(human ? AB.map(([a, k]) => [a, (x) => (x.t === "human" ? abVal(x.r, k) : null), "pa"]) : []),
    ...(kaii ? [["号級", (x) => (x.t === "kaii" ? (x.r._hid?.rank ? HID : x.r.rank ? <b className="rk">{x.r.rank}</b> : NA) : null), "pa"]] : []),
    // 副能力値は人物・界異で1つの並びにまとめる（機動力・回避は両方にある）
    ...DV.filter(([, k, w]) => (w === "both") || (w === "human" ? human : kaii)).map(([a, k, w]) => [a, (x) => (w === "both" || w === x.t ? dvVal(x, x.r, k) : null), "pd"]),
    ...LISTS.filter(([, k]) => shown.some((x) => x.r[k]?.length)).map(([a, k]) => [a, (x) => listVal(x.r, k), "pl"]),
  ];
  return (
    <V2Frame user={data?.user}>
      <div className="wrap pty">
        <div className="ptyh">
          <h1>合同照会<span>{shown.length ? `${shown.length}名を並べて照会` : "シートを並べて見比べます"}</span></h1>
          {ids.length > 0 && <button type="button" className="btn press" onClick={copy}>この並びのURLをコピー</button>}
        </div>
        {!ids.length ? (
          <div className="ptye">
            <p>台帳でシートの左のチェックを入れて、下の帯の「並べて見る」を押すと、ここに並びます（{MAX}件まで）。</p>
            <Link className="btn fill press" to="/ledger">台帳へ</Link>
          </div>
        ) : !data ? <V2Loading msg="記録を並べて照会しています" steps={["台帳に接続", "記録を照合", "並びを整列"]} /> : (
          <div className="ptys" role="region" aria-label="並べたシート" tabIndex={0}>
            <table className="ptyt">
              <thead>
                <tr>
                  <th scope="col" className="lb"><span className="sr">項目</span></th>
                  {cols.map((x) => (
                    <th key={x.missing ? x.id : x.key} scope="col">
                      {x.missing ? (
                        <div className="who miss"><b>照会できません</b><small>非公開か、削除されたシートです</small></div>
                      ) : (
                        <Link className="who" to={sheetPath(x.t, x.r.id)}>
                          <span className="th">{imgsOf(x.r)[0] ? <img src={imgsOf(x.r)[0]} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i>NO IMAGE</i>}</span>
                          <b>{x.r.name || "名前未設定"}</b>
                          <small>{x.t === "kaii" ? "界異" : [other(x.r.classification, x.r.classification_custom), other(x.r.affiliation, x.r.affiliation_custom)].filter(Boolean).join("／") || "未設定"}</small>
                          {x.r.player_name && <small>PL {x.r.player_name}</small>}
                        </Link>
                      )}
                      <button type="button" className="rm press" onClick={() => drop(x.missing ? x.id : x.r.id)} aria-label={`${x.missing ? "このシート" : x.r.name}を外す`}>外す</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([a, f, kind]) => (
                  <tr key={a} className={kind}>
                    <th scope="row" className="lb">{a}</th>
                    {cols.map((x) => <td key={x.missing ? x.id : x.key}>{x.missing ? null : f(x) ?? <span className="nv">—</span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </V2Frame>
  );
}
