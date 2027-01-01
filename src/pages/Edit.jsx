import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import V2Frame from "@/components/V2Frame";
import useSheets from "@/components/useSheets";
import EditImages from "@/components/edit/EditImages";
import EditProfile from "@/components/edit/EditProfile";
import EditSpec from "@/components/edit/EditSpec";
import EditList from "@/components/edit/EditList";
import { EXORCISM_ATTACH, PROTO_ATTACH, eligibility, NEED_TEXT } from "@/lib/exorcism";
import { dropStale } from "@/lib/initialData";
import ProtoExtra, { ProtoBadge } from "@/components/edit/ProtoExtra";
import { ImplantCheck, ImplantBadge, ImplantSum } from "@/components/edit/Implant";
import { IMPLANT_LISTS } from "@/lib/implant";
import { withIds, groupSkills } from "@/lib/skills";
import SkillExtra, { SkillBadges, ExorcismLinks } from "@/components/edit/SkillExtra";
import InitialFill from "@/components/edit/InitialFill";
import { VisRow } from "@/components/edit/Vis";
import { hashPw, usesLevel } from "@/lib/vis";
import EditScenarios from "@/components/edit/EditScenarios";
import EditBackground from "@/components/edit/EditBackground";
import EditTags from "@/components/edit/EditTags";
import EditDanger from "@/components/edit/EditDanger";
import { EditBudget } from "@/components/budget/Budget";
import { BUDGET_KEYS } from "@/lib/budget";
import { removeImages } from "@/lib/images";
import { imgsOf, sheetPath, getSheet, updateSheet } from "@/lib/sheets";
import { deriveHuman } from "@/lib/calc";
import { loadNote, mergeSections, splitSections, saveNote } from "@/lib/privateNotes";
import { mergeTags, normalizeTags, rebuildAutoTags, tagsToStrings } from "@/lib/tagUtils";
import V2Loading from "@/components/V2Loading";
import { isSiteSheetUrl } from "@/lib/links";
import { canReiken } from "@/lib/reiken";

const HUMAN_LISTS = [["支給装備", "supply_equipment", true], ["攻性祭具", "offensive_implements"], ["防性祭具", "defensive_implements"], ["祓魔術", "exorcism", false, EXORCISM_ATTACH], ["特技", "skills"], ["奥義", "secret_techniques", false, null, "advanced"], ["式法絶印", "ritual_seal", false, null, "advanced"]];
const KAI_LISTS = [["支給装備", "supply_equipment", true], ["攻撃能力", "attack_abilities"], ["特殊能力", "special_abilities"]];
const SYS = ["id", "created_date", "updated_date", "created_by", "created_by_id", "is_sample"];

// 人物照会DB v2 編集画面（持ち主だけ）
// 特技を、カテゴリの順（同じカテゴリの中は書いた順）に並べ直す。開いたときに1回だけ
const sortSkills = (xs) => (Array.isArray(xs) ? groupSkills(xs).flatMap((g) => g.idx.map((i) => xs[i])) : xs);

export default function V2Edit() {
  const [sp] = useSearchParams();
  const t = sp.get("type") === "kaii" ? "kaii" : "human";
  const id = sp.get("id");
  const demo = sp.get("demo") === "1"; // 試作確認用：持ち主でなくても画面だけ開ける（保存はしない）
  const nav = useNavigate();
  const { data } = useSheets();
  const [d, setD] = useState(null);
  const [note, setNote] = useState(null);
  const [secs, setSecs] = useState([]);
  const [manual, setManual] = useState([]);
  const [state, setState] = useState("loading");
  const [dirty, setDirty] = useState(false);
  const [savedImgs, setSavedImgs] = useState([]);
  // この編集中に送った画像。保存せずに離れたら、置き場から片付ける
  const uploaded = useRef([]);
  const kept = useRef([]);
  useEffect(() => { kept.current = savedImgs; }, [savedImgs]);
  useEffect(() => () => {
    const left = uploaded.current.filter((u) => !kept.current.includes(u));
    if (left.length) removeImages(left);
  }, []);

  // 読み込みは最初の1回だけ（裏でシート一覧が読み直されても、書きかけの内容を消さない）
  const loaded = useRef("");
  useEffect(() => {
    if (!data || loaded.current === id) return;
    loaded.current = id;
    (async () => {
      const x = await getSheet(id);
      if (x?.t === "reiken") return nav(`/reiken?id=${id}`, { replace: true }); // 霊剣シートは専用の編集画面
      if (!x || x.t !== t) return setState("missing");
      const r = x.r;
      if (!data.isOwner(r) && !demo) return setState("denied");
      const n = data.isOwner(r) ? await loadNote(t, id) : null;
      const auto = rebuildAutoTags(r, t).map((x) => x.name);
      // 祓魔術には、拡張スキルから指すための id を付けておく
      altAtLoad.current = r.alternate_form_url || "";
      setD({ ...r, avatar_urls: imgsOf(r), ...(t === "human" ? { exorcism: withIds(r.exorcism), skills: sortSkills(r.skills) } : {}) });
      setSavedImgs(imgsOf(r));
      setNote(n);
      const ms = mergeSections(r, n);
      setSecs(ms.length ? ms : [{ content: "", is_public: true }]);
      setManual(normalizeTags(r.tags).map((x) => x.name).filter((x) => !auto.includes(x)));
      setState("ready");
    })();
  }, [data, t, id, demo]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    addEventListener("beforeunload", h);
    return () => removeEventListener("beforeunload", h);
  }, [dirty]);

  const set = (k, v) => {
    setDirty(true);
    if (t === "human" && (k === "classification" || k === "affiliation")) {
      // 分類・所属先を変えたら、前のもので「まとめて入れる」から入れた項目を外す
      const next = { ...d, [k]: v, ...(k === "classification" ? { affiliation: "", affiliation_custom: "", classification_custom: "" } : {}) };
      const { patch, removed } = dropStale(next);
      setD({ ...next, ...patch });
      if (removed.length) toast(`前の${k === "classification" ? "分類" : "所属先"}で入れた${removed.length}件を外しました`, { description: removed.join("、") });
      return;
    }
    setD((p) => ({ ...p, [k]: v, ...(k === "classification" ? { affiliation: "", affiliation_custom: "", classification_custom: "" } : {}) }));
  };
  const touch = (f) => (v) => { setDirty(true); f(v); };
  const altAtLoad = useRef(""); // 読み込んだときの別形態リンク
  const [pw, setPw] = useState(""); // 鍵付きのパスワード（入れたときだけ、保存時に置き換える）

  const save = async () => {
    if (demo) return toast("見本モードなので保存しません");
    if (!d.name?.trim()) return toast.error("名前を入力してください");
    // 別形態リンクは、このサイトのシートのURLだけ（前から入っていた値はそのまま保存できる）
    const alt = (d.alternate_form_url || "").trim();
    if (alt && !isSiteSheetUrl(alt) && alt !== altAtLoad.current.trim()) return toast.error("別形態リンクには、このサイトのシートのURL（https://env-zingidb.jp/s/…）だけ入れられます");
    // 試作型祭具の改造は、消費スロットが必須
    const noSlot = [...(d.offensive_implements || []), ...(d.defensive_implements || [])].some((x) => x.prototype && (x.mods || []).some((m) => !(Number(m?.slots) > 0)));
    if (noSlot) return toast.error("改造の消費スロットを入力してください");
    // 鍵付きの部分があるなら、パスワードが要る
    const lockHash = pw ? await hashPw(id, pw) : d.lock;
    if (usesLevel(d, "locked", secs) && !lockHash) return toast.error("鍵付きの部分があります。公開設定の欄でパスワードを決めてください");
    setState("saving");
    const { publicSections, privateTexts } = splitSections(secs.filter((s) => s.content.trim() || s.is_public === false));
    const payload = Object.fromEntries(Object.entries(d).filter(([k]) => !SYS.includes(k)));
    Object.assign(payload, {
      background_sections: publicSections,
      lock: lockHash || undefined,
      tags: tagsToStrings(mergeTags(manual.map((name) => ({ name, source: "manual" })), d, t)),
      ...(t === "human" ? { ...deriveHuman(d), is_initial: false } : {}),
    });
    try {
      await updateSheet(t, id, payload);
      await saveNote(t, id, note, privateTexts);
      await removeImages(savedImgs.filter((u) => !d.avatar_urls.includes(u)));
      kept.current = d.avatar_urls;
      uploaded.current = [];
      setDirty(false);
      setPw("");
      toast.success("保存しました");
      nav(sheetPath(t, id));
    } catch {
      toast.error("保存できませんでした。通信を確かめて、もう一度押してください");
      setState("ready");
    }
  };

  const lists = t === "kaii" ? KAI_LISTS : HUMAN_LISTS;
  const can = t === "human" && d ? eligibility(d) : {};
  // 鍵付きのパスワード（公開・非公開の切り替えのすぐ下に置く）
  const lockBox = (
    <div className="lockpw">
      <label htmlFor="lockpw">鍵付きのパスワード</label>
      <input id="lockpw" type="text" value={pw} autoComplete="off" placeholder={d?.lock ? "設定済み（変えるときだけ入力）" : "鍵付きの部分を作るときに決める"} onChange={(e) => { setPw(e.target.value); setDirty(true); }} />
      <p className="hint">鍵付きにした部分は、このパスワードを入れた人だけが読めます。シートに1つで、ページを開くたびに入れ直します。大事な秘密の受け渡しには使わないでください。</p>
    </div>
  );
  return (
    <V2Frame user={data?.user} active="ledger">
      {state === "loading" && <V2Loading msg="編集する記録を呼び出しています" steps={["台帳に接続", "記録を照合", "編集権限を確認"]} />}
      {(state === "missing" || state === "denied") && (
        <div className="wrap narrow" style={{ padding: "48px 16px 80px" }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>{state === "missing" ? "シートが見つかりません" : "このシートは編集できません"}</h1>
          <p style={{ color: "var(--sub)", margin: "0 0 20px" }}>{state === "missing" ? "削除されたか、URLが間違っている可能性があります。" : "編集できるのは、シートを作ったアカウントでログインしているときだけです。"}</p>
          <Link className="btn press" to="/">ホームへ戻る</Link>
        </div>
      )}
      {d && (state === "ready" || state === "saving") && (
        <>
          <div className="edbar"><div className="wrap narrow">
            <p><small>編集中</small><b>[ {d.name || "名前未入力"} ]</b></p>
            <Link className="press" to={sheetPath(t, id)} onClick={(e) => dirty && !window.confirm?.("保存していない変更があります。閉じますか？") && e.preventDefault()}>やめる</Link>
            <button type="button" className="fill press" onClick={save} disabled={state === "saving"}>{state === "saving" ? "保存中…" : "保存"}</button>
          </div></div>
          <div className="wrap narrow ed">
            <h3 className="bar">IMAGES<span>立ち絵</span></h3>
            <EditImages urls={d.avatar_urls} onChange={(v) => set("avatar_urls", v)} onUploaded={(v) => { uploaded.current.push(...v); }} />
            <h3 className="bar">PROFILE<span>基本情報</span></h3>
            <EditProfile t={t} d={d} set={set} />
            <VisRow d={d} set={set} sec="profile" label="基本情報" fields={t === "kaii" ? [["号級", "rank"], ["プレイヤー名", "player_name"], ["決め台詞", "catchphrase"], ["別形態リンク", "alternate_form_url"]] : [["分類", "classification"], ["所属先", "affiliation"], ["プレイヤー名", "player_name"], ["年齢", "age"], ["性別", "gender"], ["ビルド方式", "build_method"], ["決め台詞", "catchphrase"], ["別形態リンク", "alternate_form_url"]]} />
            <h3 className="bar">SPEC<span>能力値</span></h3>
            <EditSpec t={t} d={d} set={set} />
            <VisRow d={d} set={set} sec="spec" label="能力値" fields={[["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"], ...(t === "kaii" ? [["強度", "fortitude"], ["穢装", "defilement"], ["機動力", "mobility"], ["回避", "evasion_dice"]] : [["体力", "hp"], ["霊力", "spiritual_power"], ["機動力", "mobility"], ["装甲", "armor"], ["回避", "evasion_dice"]])]} />
            <h3 className="bar">ARMAMENT<span>装備・技能</span></h3>
            {t === "human" && <InitialFill d={d} setMany={(patch) => { setDirty(true); setD((p) => ({ ...p, ...patch })); }} />}
            {t === "human" && <ImplantSum d={d} />}
            {lists.map(([a, k, q, attach, need]) => {
              const proto = t === "human" && (k === "offensive_implements" || k === "defensive_implements");
              const imp = t === "human" && IMPLANT_LISTS.includes(k);
              const vis = d.vis || {};
              return (
                <EditList key={k} label={a} items={d[k] || []} withQty={q} withBudget={t === "human" && BUDGET_KEYS.includes(k)} can={can} need={need} needText={NEED_TEXT} onChange={(v) => set(k, v)}
                  idOnAdd={k === "exorcism"}
                  secVis={vis[k]} onSecVis={(v) => { const n = { ...vis }; if (!v || v === "public") delete n[k]; else n[k] = v; set("vis", n); }}
                  attach={proto ? PROTO_ATTACH : attach}
                  extra={proto ? (it, put) => <ProtoExtra it={it} put={put} d={d} /> : k === "skills" ? (it, put) => <SkillExtra it={it} put={put} exorcism={d.exorcism || []} /> : k === "exorcism" ? (it) => <ExorcismLinks ex={it} skills={d.skills || []} /> : null}
                  nameAside={imp ? (it, put) => <ImplantCheck it={it} put={put} d={d} /> : null}
                  badgeFirst={proto} badges={proto ? (it) => <><ImplantBadge it={it} d={d} /><ProtoBadge it={it} d={d} /></> : k === "skills" ? (it) => <><ImplantBadge it={it} d={d} /><SkillBadges it={it} exorcism={d.exorcism || []} /></> : k === "exorcism" ? (it) => <ExorcismLinks ex={it} skills={d.skills || []} badgeOnly /> : null} />
              );
            })}
            {t === "human" && canReiken(d) && (
              <>
                <h3 className="bar">REIKEN<span>霊剣</span></h3>
                <VisRow d={d} set={set} sec="reiken" label="霊剣" />
                <div className="rk-sel">
                  <label className="fl">使う霊剣<select value={d.reiken_id || ""} onChange={(e) => set("reiken_id", e.target.value || undefined)}>
                    <option value="">なし</option>
                    {(data?.mineReiken || []).map((x) => <option key={x.r.id} value={x.r.id}>{x.r.name}{[x.r.sugata, x.r.koshirae, x.r.irodori].some(Boolean) ? `（${[x.r.sugata, x.r.koshirae, x.r.irodori].filter(Boolean).join("・")}）` : ""}</option>)}
                  </select></label>
                  <p className="nok">自分の霊剣シートから選びます（Ex-16：霊剣解放）。{(data?.mineReiken || []).length ? "" : "まだ霊剣シートがありません。"}<Link className="ulink" to="/reiken">霊剣台帳で作る</Link></p>
                </div>
              </>
            )}
            {t === "human" && (
              <>
                <h3 className="bar">MISSION<span>任務歴</span></h3>
                <VisRow d={d} set={set} sec="log" label="任務歴" />
                <EditScenarios items={d.played_scenarios || []} selfId={d.id || id} onChange={(v) => set("played_scenarios", v)} />
                <h3 className="bar">BUDGET<span>予算・余暇</span></h3>
                <VisRow d={d} set={set} sec="budget" label="予算・余暇" />
                <EditBudget d={d} />
              </>
            )}
            <h3 className="bar">GROWTH<span>成長の履歴</span></h3>
            <VisRow d={d} set={set} sec="history" label="成長の履歴" />
            <p className="nok">保存するたびに、能力値・特技・祓魔術などの変わったところが自動で残ります。シートの画面で、メモ・日付の直し・削除と「この保存の前に戻す」ができます。</p>
            <h3 className="bar">OVERVIEW<span>背景</span></h3>
            <EditBackground sections={secs} onChange={touch(setSecs)} />
            <h3 className="bar">TAGS<span>タグ</span></h3>
            <EditTags d={d} t={t} manual={manual} onChange={touch(setManual)} />
            <h3 className="bar">CONTROL<span>公開設定・管理</span></h3>
            {demo ? <>{lockBox}<p className="hint">見本モードでは、複製と削除は使えません。</p></> : <EditDanger t={t} d={d} note={note} secs={secs} set={set}>{lockBox}</EditDanger>}
          </div>
        </>
      )}
    </V2Frame>
  );
}
