import { useState } from "react";
import { toast } from "sonner";
import useSheets from "@/components/useSheets";
import { alliesOf, backlinksTo } from "@/lib/allies";
import { updateSheet, sheetPath } from "@/lib/sheets";
import { Link } from "react-router-dom";
import { Secret, VisMark, useSee } from "@/components/Secret";
import { secLv, fieldLv, itemLv, bgLv } from "@/lib/vis";
import { totals, showDate } from "@/lib/scenarios";
import { tagNames, blank } from "@/lib/sheets";
import { badgesOf, EXORCISM_ATTACH, PROTO_ATTACH, PROTO_MARK, signed } from "@/lib/exorcism";
const PROTO_WARN = { key: "warn", label: "注意" };
import { groupSkills, extensionsOf, isExtension } from "@/lib/skills";
import { humanSecondary } from "@/lib/koma";
import Linkify from "@/components/Linkify";
import SheetHistory from "@/components/SheetHistory";
import { IMPLANT_MARK, isImplanter, implantCount, implantVessel } from "@/lib/implant";
import { BUDGET_KEYS, hasBudget, budgetOf } from "@/lib/budget";
import { BudgetPanel } from "@/components/budget/Budget";
import { canReiken, releasedStats } from "@/lib/reiken";
import { ReikenSpec } from "@/pages/Reiken";

// 札の並び：異植 → 試作型 → 極式 → 制約 → 強化 → 改造 → 拡張スキル（知らないものは最後）
const ORDER = ["implant", "prototype", "kyokushiki", "constraints", "enhancements", "mods", "extension"];
const rank = ([a]) => { const n = ORDER.indexOf(a.key); return n < 0 ? 99 : n; };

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
const lv2 = (it) => (it?.vis?.self || it?.vis?.name || it?.vis?.description ? [it.vis.self, it.vis.name, it.vis.description].includes("private") ? "private" : "locked" : "public");
function ItemSection({ en, ja, items, attach, more, groups, r, sk, budget }) {
  const see = useSee();
  const L = (it, part) => itemLv(r, sk, it, part);
  const [open, setOpen] = useState(() => new Set());
  const badges = (it) => [...(more ? more(it) : []), ...(attach ? badgesOf(it, attach) : [])].sort((p, q) => rank(p) - rank(q));
  const has = items.map((it) => see(L(it)) && (!!(it.description && String(it.description).trim()) || (see(L(it, "description")) && badges(it).some(([, , open]) => open !== false))));
  const any = has.some(Boolean);
  const all = any && has.every((h, i) => !h || open.has(i));
  const toggle = (i) => setOpen((o) => { const n = new Set(o); n.has(i) ? n.delete(i) : n.add(i); return n; });
  return (
    <section className="isec">
      <h3 className="bar">{en}<span>{ja}</span><VisMark level={secLv(r, sk)} />{see(secLv(r, sk)) && <small className="num">{items.length}</small>}
        {any && <button type="button" className="ex" aria-pressed={all} onClick={() => setOpen(all ? new Set() : new Set(has.flatMap((h, i) => (h ? [i] : []))))}>{all ? "すべて閉じる" : "すべて開く"}</button>}
      </h3>
      {!see(secLv(r, sk)) ? <Secret level={secLv(r, sk)} block /> : (groups ? groups(items) : [{ key: "", idx: items.map((_, i) => i) }]).map((g) => (
      <div className={`igrp${g.label ? " cat" : ""}`} key={g.key}>
      {g.label && <p className="icat">{g.label}<small className="num">{g.idx.length}</small></p>}
      <ul className="items">
        {g.idx.map((i) => {
          const it = items[i];
          const bd = badges(it);
          // 開いたら、下の枠と同じ内容の札は消す（枠に出ないもの＝試作型・拡張対象だけ残す）
          const chips = bd.filter(([a, , o]) => a.key !== "warn" && !(has[i] && open.has(i) && o !== false));
          if (!see(L(it))) return <li key={i}><div className="ih plain"><Secret level={L(it)} /></div></li>;
          const name = <span className="ihn">{see(L(it, "name")) ? <b>{it.name || "名称未記入"}</b> : <Secret level={L(it, "name")} />}<VisMark level={lv2(it)} />{it.quantity ? <span className="qty num">×{it.quantity}</span> : null}{budget && hasBudget(it) && <span className="ibud num"><small>予算</small>{it.budget}</span>}
            {see(L(it, "description")) && chips.length > 0 && <span className="atb">{chips.map(([a, v], j) => <em key={j} className={a.key}><span>{a.label}</span>{v.name ? `：${v.name}` : ""}</em>)}</span>}</span>;
          return has[i] ? (
            <li key={i} className={open.has(i) ? "on" : ""}>
              <button type="button" className="ih" aria-expanded={open.has(i)} onClick={() => toggle(i)}>{name}<i aria-hidden="true" /></button>
              {open.has(i) && (
                <>
                  {it.description && String(it.description).trim() && (see(L(it, "description")) ? <p className="id"><Linkify>{it.description}</Linkify></p> : <p className="id"><Secret level={L(it, "description")} /></p>)}
                  {see(L(it, "description")) && bd.some(([, , o]) => o !== false) && (
                    <ul className="att">
                      {bd.filter(([, , o]) => o !== false).map(([a, v], j) => (
                        <li key={j} className={a.key}>
                          <em>{a.label}</em>
                          <div>{v.name && <b>{v.name}{v.slots ? <small className="slv">消費スロット {v.slots}</small> : null}{a.num && Number.isFinite(v[a.num.key]) && v[a.num.key] !== 0 ? <small className="slv">{a.num.label}{signed(v[a.num.key])}</small> : null}</b>}{v.description && <span><Linkify>{v.description}</Linkify></span>}</div>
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
  const see = useSee();
  const log = Array.isArray(r.played_scenarios) ? r.played_scenarios : [];
  const sum = totals(log);
  const kai = t === "kaii";
  // 異植者：祭具・特技の「異植」の札と、プロフィールの異植総数
  const implanter = !kai && isImplanter(r);
  const imp = (x) => (x.implant ? [[IMPLANT_MARK, { name: implanter ? "" : "対象外" }, false]] : []);
  const kv = kai
    ? [["号級", r.rank || "未設定", "rank"], ["PL", r.player_name, "player_name"]]
    : [["分類", other(r.classification, r.classification_custom) || "未設定", "classification"], ["所属", other(r.affiliation, r.affiliation_custom), "affiliation"], ["PL", r.player_name, "player_name"], ["年齢", r.age, "age"], ["性別", r.gender, "gender"], ["作成", r.build_method, "build_method"], ...(implanter ? [["異植総数", r._hid?.body || r._hid?.spirit ? String(implantCount(r)) : `${implantCount(r)}／異植の器 ${implantVessel(r)}`, "implant"]] : [])];
  const { data, reload } = useSheets();
  const F = (sec, k) => fieldLv(r, sec, k);
  const dv = (kai ? KAI_DV : HUMAN_DV).filter(([, k]) => !(kai && k === "evasion_dice" && r.evasion_type !== "あり"));
  const lists = (kai ? KAI_LISTS : HUMAN_LISTS).filter(([, k]) => r[k]?.length);
  const bgs = (sections || (r.background_sections?.length ? r.background_sections : r.background ? [{ content: r.background }] : []))
    .filter((s) => s.content || bgLv(s) !== "public");
  const tags = tagNames(r.tags);
  const sec = kai ? null : humanSecondary(r); // 分類の補正と個別の補正を含んだ最終値
  const spSee = see(secLv(r, "spec")); // 霊剣解放時の値は、能力値が見られるときだけ
  // 予算・余暇：何か書いてあるときだけ出す（獲得・項目の予算・使用記録のどれか）
  const bud = kai ? null : budgetOf(r);
  const showBudget = !kai && ((bud.got && (bud.got.budget || bud.got.leisure)) || r.spent_total || secLv(r, "budget") !== "public");
  // 同行者の名前と、このシートを同行者に入れている記録（持ち主が隠したものは、持ち主にだけ薄く出す）
  const nameOf = (aid) => { const y = data?.items.find((z) => z.r.id === aid); return y ? { t: y.t, r: y.view || y.r } : null; };
  const hidden = Array.isArray(r.hidden_allies) ? r.hidden_allies : [];
  const links = backlinksTo(data?.items, r.id).filter(({ x }) => isOwner || !hidden.includes(x.r.id));
  const toggleHide = async (sid) => {
    const next = hidden.includes(sid) ? hidden.filter((v) => v !== sid) : [...hidden, sid];
    const own = data?.items.find((z) => z.r.id === r.id)?.r;
    if (!own) return;
    try { await updateSheet(t, r.id, { ...own, hidden_allies: next }); reload?.(); toast.success(hidden.includes(sid) ? "同行記録に戻しました" : "同行記録から隠しました"); }
    catch { toast.error("変更できませんでした"); }
  };
  return (
    <>
      <h3 className="bar">PROFILE<span>基本情報</span><VisMark level={secLv(r, "profile")} /></h3>
      {!see(secLv(r, "profile")) ? <Secret level={secLv(r, "profile")} block /> : (
        <dl className="kv">{kv.filter(([, v, k]) => v || F("profile", k) !== "public").map(([a, v, k]) => [<dt key={a}>【{a}】</dt>, <dd key={a + "v"}>{see(F("profile", k)) ? <>{v}<VisMark level={F("profile", k)} /></> : <Secret level={F("profile", k)} />}</dd>])}</dl>
      )}
      <h3 className="bar">SPEC<span>能力値</span><VisMark level={secLv(r, "spec")} /></h3>
      {!see(secLv(r, "spec")) ? <Secret level={secLv(r, "spec")} block /> : (
        <>
          <div className="ab">{AB.map(([a, k]) => <div key={k}><small>// {a}</small>{!see(F("spec", k)) ? <b className="hid" title="機密情報">▇▇</b> : blank(r[k]) ? <b className="na" title="未記入">—</b> : <b>{r[k]}</b>}{see(F("spec", k)) && mod(r, k)}<VisMark level={F("spec", k)} /></div>)}</div>
          <div className="dv" style={{ gridTemplateColumns: `repeat(${dv.length}, minmax(0, 1fr))` }}>{dv.map(([a, k]) => <div key={k}><small>{a}</small>{!see(F("spec", k)) ? <b className="hid" title="機密情報">▇▇</b> : kai && blank(r[k]) ? <b className="na" title="未記入">—</b> : <b>{kai ? r[k] : sec[k]}</b>}<VisMark level={F("spec", k)} /></div>)}</div>
          {[...AB, ...dv].some(([, k]) => !see(F("spec", k))) && <Secret level={[...AB, ...dv].map(([, k]) => F("spec", k)).find((l) => !see(l))} block />}
          {(AB.some(([, k]) => see(F("spec", k)) && blank(r[k])) || (kai && dv.some(([, k]) => see(F("spec", k)) && blank(r[k])))) && <p className="nanote">「—」は記入されていない項目です。0とは区別しています。</p>}
        </>
      )}
      {lists.map(([a, k, en, attach]) => (
        <ItemSection key={k} en={en} ja={a} items={r[k]} attach={attach} r={r} sk={k} budget={!kai && BUDGET_KEYS.includes(k) && see(secLv(r, "budget"))}
          // 祓魔術には、その祓魔術の拡張スキル（特技の欄で書いたもの）を札と枠で付ける
          more={k === "offensive_implements" || k === "defensive_implements" ? (x) => [...imp(x), ...(x.prototype ? [[PROTO_MARK, { name: r.affiliation === "祭具開発課" ? "" : "対象外" }, false], ...(r.affiliation === "祭具開発課" ? [] : [[PROTO_WARN, { description: "所属先が祭具開発課ではないため、試作型祭具の対象外です。" }]])] : [])] : k === "exorcism" ? (ex) => (see(secLv(r, "skills")) ? extensionsOf(r.skills, ex).filter((s) => see(itemLv(r, "skills", s))).map((s) => [EXT, see(itemLv(r, "skills", s, "name")) ? s : { ...s, name: "機密情報" }]) : []) : k === "skills" ? (s) => [...imp(s), ...(isExtension(s) ? [[TARGET, { name: (r.exorcism || []).find((x) => x.id === s.extends)?.name || "" }, false]] : [])] : null}
          groups={k === "skills" ? groupSkills : null} />
      ))}
      {!kai && r.reiken_id && canReiken(r) && (() => {
        // 霊剣（Ex-16）：選んだ霊剣シートの性能と、霊剣解放時の値
        const lv = secLv(r, "reiken");
        const rk = data?.reiken?.find((z) => z.r.id === r.reiken_id);
        const rr = rk ? (rk.view || rk.r) : null;
        const rel = rr ? releasedStats(rr, r, sec) : [];
        return <>
          <h3 className="bar">REIKEN<span>霊剣</span><VisMark level={lv} /></h3>
          {!see(lv) ? <Secret level={lv} block /> : !rr ? <p className="sum">{data ? "霊剣シートが見つからないか、非公開です。" : "照会しています…"}</p> : (
            <div className="rk-use">
              <p className="rk-useh"><Link className="ulink" to={sheetPath("reiken", rr.id)}><b>{rr.name}</b></Link>{rr.name_furigana && <small>{rr.name_furigana}</small>}<small>【霊】参照・近接攻撃 NORMAL・1d6+{2 + (rr.sugata === "大太刀" ? 3 : 0)}の霊的ダメージ{rr.sugata === "弓" ? "（遠隔）" : ""}</small></p>
              <ReikenSpec r={rr} compact />
              {rel.length > 0 && spSee && <dl className="rk-rel">{rel.map(([n, a, b]) => <div key={n}><dt>霊剣解放時の{n}</dt><dd>{a !== "" && <s>{a}</s>}<b>{b}</b></dd></div>)}</dl>}
            </div>
          )}
        </>;
      })()}
      {!kai && log.length > 0 && !see(secLv(r, "log")) && (
        <>
          <h3 className="bar">MISSION<span>任務歴</span></h3>
          <Secret level={secLv(r, "log")} block />
        </>
      )}
      {!kai && log.length > 0 && see(secLv(r, "log")) && (
        <>
          <h3 className="bar">MISSION<span>任務歴</span><VisMark level={secLv(r, "log")} /></h3>
          <p className="sum">{log.length}件　獲得予算 <b className="num">{sum.budget}</b>　獲得余暇 <b className="num">{sum.leisure}</b></p>
          <ul className="log">
            {log.map((s, i) => (
              <li key={i}>
                <div className="lh"><b>{s.scenario_name || "任務名未記入"}</b><span className="num">{showDate(s.session_date)}</span></div>
                <dl>
                  {s.gm_name && <><dt>GM</dt><dd>{s.gm_name}</dd></>}
                  {alliesOf(s).length > 0 && <><dt>同行者</dt><dd className="alls">{alliesOf(s).map((aid) => { const y = nameOf(aid); return y ? <Link key={aid} to={sheetPath(y.t, aid)}>@{y.r.name}</Link> : <span key={aid} className="gone">@照会できないシート</span>; })}</dd></>}
                  {(s.participant_players || []).filter(Boolean).length > 0 && <><dt>同行PL</dt><dd>{s.participant_players.filter(Boolean).join("、")}</dd></>}
                  <dt>獲得</dt><dd>予算 <span className="num">{Number(s.earned_budget) || 0}</span>　余暇 <span className="num">{Number(s.earned_leisure) || 0}</span></dd>
                </dl>
                {s.notes && <p className="txt">{s.notes}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
      {!kai && showBudget && (
        <>
          <h3 className="bar">BUDGET<span>予算・余暇</span><VisMark level={secLv(r, "budget")} /></h3>
          {!see(secLv(r, "budget")) ? <Secret level={secLv(r, "budget")} block /> : (
            <>
              <BudgetPanel r={see(secLv(r, "log")) ? r : { ...r, _hid: { ...r._hid, log: true } }} />
            </>
          )}
        </>
      )}
      {links.length > 0 && (
        <>
          <h3 className="bar">ALLIED<span>同行記録</span></h3>
          <p className="sum">ほかのシートの任務歴に、同行者として載っている記録です。{isOwner && "載せたくないシートは「隠す」で外せます（自分にだけ薄く残ります）。"}</p>
          <ul className="alb">
            {links.map(({ x, s }, i) => {
              const hid = hidden.includes(x.r.id);
              return (
                <li key={i} className={hid ? "off" : ""}>
                  <Link to={sheetPath(x.t, x.r.id)}><b>@{x.r.name}</b></Link>
                  <span>{s.scenario_name || "任務名未記入"}</span>
                  <span className="num">{showDate(s.session_date)}</span>
                  {isOwner && <button type="button" className="press" onClick={() => toggleHide(x.r.id)}>{hid ? "戻す" : "隠す"}</button>}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {r.id && <SheetHistory t={t} r={r} isOwner={isOwner} />}
      {bgs.length > 0 && <h3 className="bar">OVERVIEW<span>背景</span></h3>}
      {bgs.map((s, i) => (see(bgLv(s)) ? <p key={i} className="txt"><Linkify>{s.content}</Linkify><VisMark level={bgLv(s)} /></p>
        // 見られない欄が続くときは、同じ箱を重ねずに1つにまとめる
        : i > 0 && !see(bgLv(bgs[i - 1])) && bgLv(bgs[i - 1]) === bgLv(s) ? null : <Secret key={i} level={bgLv(s)} block />))}
      {tags.length > 0 && <ul className="tg tgl" aria-label="タグ（押すと台帳をそのタグで絞り込みます）">{tags.map((x) => <li key={x}><Link to={`/ledger/?l=all&t=${encodeURIComponent(x)}`}>{x}</Link></li>)}</ul>}
    </>
  );
}
