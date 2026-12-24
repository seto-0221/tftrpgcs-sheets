import { useState } from "react";
import { Link } from "react-router-dom";
import { totals, showDate } from "@/lib/scenarios";
import { tagNames, blank } from "@/lib/sheets";
import { badgesOf, EXORCISM_ATTACH, PROTO_ATTACH, PROTO_MARK } from "@/lib/exorcism";
const PROTO_WARN = { key: "warn", label: "注意" };
import { groupSkills, extensionsOf, isExtension } from "@/lib/skills";
import { humanSecondary } from "@/lib/koma";

const other = (v, c) => (v === "その他" ? c || "その他" : v);
const AB = [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]];
const HUMAN_DV = [["体力", "hp"], ["霊力", "spiritual_power"], ["機動力", "mobility"], ["装甲", "armor"], ["回避", "evasion_dice"]];

const KAI_DV = [["強度", "fortitude"], ["穢装", "defilement"], ["機動力", "mobility"], ["回避", "evasion_dice"]];
// 装備・技能は種類ごとに分けて見せる（英字は帯の見出し）
const HUMAN_LISTS = [["支給装備", "supply_equipment", "SUPPLY"], ["攻性祭具", "offensive_implements", "OFFENSE", PROTO_ATTACH], ["防性祭具", "defensive_implements", "DEFENSE", PROTO_ATTACH], ["祓魔術", "exorcism", "EXORCISM", EXORCISM_ATTACH], ["特技", "skills", "SKILL"], ["奥義", "secret_techniques", "ARCANA"], ["式法絶印", "ritual_seal", "SEAL"]];
const KAI_LISTS = [["支給装備", "supply_equipment", "SUPPLY"], ["攻撃能力", "attack_abilities", "ATTACK"], ["特殊能力", "special_abilities", "SPECIAL"]];

// 説明のある項目は、名前を押すと開く。帯の右の「すべて開く」で一度に開け閉めできる
// attach：祓魔術のように、項目ごとに極式・制約・強化が付くもの
// more(it)：ほかの欄から付く札（祓魔術に付く拡張スキルなど）。groups：カテゴリごとにまとめて並べる（特技）
const EXT = { key: "extension", label: "拡張スキル" };
const TARGET = { key: "extension", label: "拡張対象" }; // 特技の側：どの祓魔術を拡張するか
function ItemSection({ en, ja, items, attach, more, groups }) {
  const [open, setOpen] = useState(() => new Set());
  const badges = (it) => [...(more ? more(it) : []), ...(attach ? badgesOf(it, attach) : [])];
  const has = items.map((it) => !!(it.description && String(it.description).trim()) || badges(it).some(([, , open]) => open !== false));
  const any = has.some(Boolean);
  const all = any && has.every((h, i) => !h || open.has(i));
  const toggle = (i) => setOpen((o) => { const n = new Set(o); n.has(i) ? n.delete(i) : n.add(i); return n; });
  return (
    <section className="isec">
      <h3 className="bar">{en}<span>{ja}</span><small className="num">{items.length}</small>
        {any && <button type="button" className="ex" aria-pressed={all} onClick={() => setOpen(all ? new Set() : new Set(has.flatMap((h, i) => (h ? [i] : []))))}>{all ? "すべて閉じる" : "すべて開く"}</button>}
      </h3>
      {(groups ? groups(items) : [{ key: "", idx: items.map((_, i) => i) }]).map((g) => (
      <div className={`igrp${g.label ? " cat" : ""}`} key={g.key}>
      {g.label && <p className="icat">{g.label}<small className="num">{g.idx.length}</small></p>}
      <ul className="items">
        {g.idx.map((i) => {
          const it = items[i];
          const bd = badges(it);
          const name = <span className="ihn"><b>{it.name || "名称未記入"}</b>{it.quantity ? <span className="qty num">×{it.quantity}</span> : null}
            {bd.some(([a]) => a.key !== "warn") && <span className="atb">{bd.filter(([a]) => a.key !== "warn").map(([a, v], j) => <em key={j} className={a.key}><span>{a.label}</span>{v.name ? `：${v.name}` : ""}</em>)}</span>}</span>;
          return has[i] ? (
            <li key={i} className={open.has(i) ? "on" : ""}>
              <button type="button" className="ih" aria-expanded={open.has(i)} onClick={() => toggle(i)}>{name}<i aria-hidden="true" /></button>
              {open.has(i) && (
                <>
                  {it.description && String(it.description).trim() && <p className="id">{it.description}</p>}
                  {bd.some(([, , o]) => o !== false) && (
                    <ul className="att">
                      {bd.filter(([, , o]) => o !== false).map(([a, v], j) => (
                        <li key={j} className={a.key}>
                          <em>{a.label}</em>
                          <div>{v.name && <b>{v.name}{v.slots ? <small className="slv">消費スロット {v.slots}</small> : null}</b>}{v.description && <span>{v.description}</span>}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </li>
          ) : <li key={i}><div className="ih plain">{name}</div></li>;
        })}
      </ul>
      </div>
      ))}
    </section>
  );
}

const mod = (r, k) => (r[`${k}_modifier`] ? <em>{r[`${k}_modifier`] > 0 ? "+" : ""}{r[`${k}_modifier`]}</em> : null);

// シートの中身（基本情報・能力値・装備や技能・背景）
export default function V2SheetBody({ t, r, isOwner, sections }) {
  const log = Array.isArray(r.played_scenarios) ? r.played_scenarios : [];
  const sum = totals(log);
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
      <div className="ab">{AB.map(([a, k]) => <div key={k}><small>// {a}</small>{blank(r[k]) ? <b className="na" title="未記入">—</b> : <b>{r[k]}</b>}{mod(r, k)}</div>)}</div>
      <div className="dv" style={{ gridTemplateColumns: `repeat(${dv.length}, minmax(0, 1fr))` }}>{dv.map(([a, k]) => <div key={k}><small>{a}</small>{kai && blank(r[k]) ? <b className="na" title="未記入">—</b> : <b>{kai ? r[k] : sec[k]}</b>}</div>)}</div>
      {(AB.some(([, k]) => blank(r[k])) || (kai && dv.some(([, k]) => blank(r[k])))) && <p className="nanote">「—」は記入されていない項目です。0とは区別しています。</p>}
      {lists.map(([a, k, en, attach]) => (
        <ItemSection key={k} en={en} ja={a} items={r[k]} attach={attach}
          // 祓魔術には、その祓魔術の拡張スキル（特技の欄で書いたもの）を札と枠で付ける
          more={k === "offensive_implements" || k === "defensive_implements" ? (x) => (x.prototype ? [[PROTO_MARK, { name: r.affiliation === "祭具開発課" ? "" : "対象外" }, false], ...(r.affiliation === "祭具開発課" ? [] : [[PROTO_WARN, { description: "所属先が祭具開発課ではないため、試作型祭具の対象外です。" }]])] : []) : k === "exorcism" ? (ex) => extensionsOf(r.skills, ex).map((s) => [EXT, s]) : k === "skills" ? (s) => (isExtension(s) ? [[TARGET, { name: (r.exorcism || []).find((x) => x.id === s.extends)?.name || "" }, false]] : []) : null}
          groups={k === "skills" ? groupSkills : null} />
      ))}
      {!kai && log.length > 0 && (
        <>
          <h3 className="bar">LOG<span>プレイ記録</span></h3>
          <p className="sum">{log.length}件　獲得予算 <b className="num">{sum.budget}</b>　獲得余暇 <b className="num">{sum.leisure}</b></p>
          <ul className="log">
            {log.map((s, i) => (
              <li key={i}>
                <div className="lh"><b>{s.scenario_name || "シナリオ名未記入"}</b><span className="num">{showDate(s.session_date)}</span></div>
                <dl>
                  {s.gm_name && <><dt>GM</dt><dd>{s.gm_name}</dd></>}
                  {(s.participant_players || []).filter(Boolean).length > 0 && <><dt>同卓</dt><dd>{s.participant_players.filter(Boolean).join("、")}</dd></>}
                  <dt>獲得</dt><dd>予算 <span className="num">{Number(s.earned_budget) || 0}</span>　余暇 <span className="num">{Number(s.earned_leisure) || 0}</span></dd>
                </dl>
                {s.notes && <p className="txt">{s.notes}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
      {bgs.length > 0 && <h3 className="bar">OVERVIEW<span>背景</span></h3>}
      {bgs.map((s, i) => <p key={i} className="txt">{s.content}{s.is_public === false && "（非公開の欄）"}</p>)}
      {tags.length > 0 && <ul className="tg tgl" aria-label="タグ（押すと台帳をそのタグで絞り込みます）">{tags.map((x) => <li key={x}><Link to={`/ledger/?l=all&t=${encodeURIComponent(x)}`}>{x}</Link></li>)}</ul>}
    </>
  );
}
