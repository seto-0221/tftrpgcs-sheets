import { tagNames } from "@/lib/sheets";
import { humanSecondary } from "@/lib/koma";

const other = (v, c) => (v === "その他" ? c || "その他" : v);
const AB = [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]];
const HUMAN_DV = [["体力", "hp"], ["霊力", "spiritual_power"], ["機動力", "mobility"], ["装甲", "armor"], ["回避", "evasion_dice"]];

const KAI_DV = [["強度", "fortitude"], ["穢装", "defilement"], ["機動力", "mobility"], ["回避", "evasion_dice"]];
const HUMAN_LISTS = [["支給装備", "supply_equipment"], ["攻性祭具", "offensive_implements"], ["防性祭具", "defensive_implements"], ["祓魔術", "exorcism"], ["特技", "skills"], ["奥義", "secret_techniques"], ["式法絶印", "ritual_seal"]];
const KAI_LISTS = [["支給装備", "supply_equipment"], ["攻撃能力", "attack_abilities"], ["特殊能力", "special_abilities"]];

const mod = (r, k) => (r[`${k}_modifier`] ? <em>{r[`${k}_modifier`] > 0 ? "+" : ""}{r[`${k}_modifier`]}</em> : null);

// シートの中身（基本情報・能力値・装備や技能・背景）
export default function V2SheetBody({ t, r, isOwner, sections }) {
  const kai = t === "kaii";
  const kv = kai
    ? [["号級", r.rank || "未設定"], ["PL", r.player_name]]
    : [["分類", other(r.classification, r.classification_custom) || "未設定"], ["所属", other(r.affiliation, r.affiliation_custom)], ["PL", r.player_name], ["年齢", r.age], ["性別", r.gender], ["作成", r.build_method]];
  const dv = (kai ? KAI_DV : HUMAN_DV).filter(([, k]) => !(kai && k === "evasion_dice" && r.evasion_type !== "あり"));
  const lists = (kai ? KAI_LISTS : HUMAN_LISTS).filter(([, k]) => r[k]?.length);
  const bgs = (sections || (r.background_sections?.length ? r.background_sections : r.background ? [{ content: r.background }] : []))
    .filter((s) => s.content && (isOwner || s.is_public !== false));
  const tags = tagNames(r.tags);
  const sec = kai ? null : humanSecondary(r); // 分類の補正と個別の補正を含んだ最終値
  return (
    <>
      <h3 className="bar">PROFILE<span>基本情報</span></h3>
      <dl className="kv">{kv.filter(([, v]) => v).map(([a, v]) => [<dt key={a}>【{a}】</dt>, <dd key={a + "v"}>{v}</dd>])}</dl>
      <h3 className="bar">SPEC<span>能力値</span></h3>
      <div className="ab">{AB.map(([a, k]) => <div key={k}><small>// {a}</small><b>{r[k] ?? 0}</b>{mod(r, k)}</div>)}</div>
      <div className="dv">{dv.map(([a, k]) => <div key={k}><small>{a}</small><b>{kai ? r[k] ?? "—" : sec[k]}</b></div>)}</div>
      {lists.length > 0 && <h3 className="bar">ARMAMENT<span>装備・技能</span></h3>}
      {lists.map(([a, k]) => (
        <div key={k}>
          <h4>{a}</h4>
          <ul className="lst">{r[k].map((it, i) => <li key={i}><b>{it.name}{it.quantity ? ` ×${it.quantity}` : ""}</b>{it.description && <span>{it.description}</span>}</li>)}</ul>
        </div>
      ))}
      {bgs.length > 0 && <h3 className="bar">OVERVIEW<span>背景</span></h3>}
      {bgs.map((s, i) => <p key={i} className="txt">{s.content}{s.is_public === false && "（非公開の欄）"}</p>)}
      {tags.length > 0 && <ul className="tg">{tags.map((x) => <li key={x}>{x}</li>)}</ul>}
    </>
  );
}
