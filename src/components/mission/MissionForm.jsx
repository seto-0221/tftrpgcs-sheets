import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getMission, createMission, updateMission } from "@/lib/missions";
import { uploadImage, removeImages } from "@/lib/images";
import V2Loading from "@/components/V2Loading";
import { urlOk, siteOf } from "@/lib/links";

// 作戦立案から「任務依頼票を起票」したときの下書き（1時間だけ有効、読んだら消す）
export const DRAFT_KEY = "tfcs-mission-draft";
function takeDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    localStorage.removeItem(DRAFT_KEY);
    return d && Date.now() - d.at < 3600e3 ? d : null;
  } catch { return null; }
}

const GM_KEY = "tfcs-gm-name";
const blank = () => {
  let gm = "";
  try { gm = localStorage.getItem(GM_KEY) || ""; } catch { /* 使えない環境 */ }
  return { title: "", gm_name: gm, scenario_name: "", summary: "", schedule: "", session_date: "", slots: "", conditions: "", contact_url: "", reward_budget: "", reward_leisure: "", status: "open", image_url: "", scenario_url: "" };
};
const intOk = (v, lo, hi) => v === "" || v === null || (Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi);

// 任務の起票・編集
export default function MissionForm({ id, user, ready }) {
  const nav = useNavigate();
  const [m, setM] = useState(id ? null : blank());
  const [busy, setBusy] = useState(false);
  const [deny, setDeny] = useState(false);
  const [upl, setUpl] = useState(false);
  const [orig, setOrig] = useState(""); // 保存済みの画像（差し替えたら、保存のあとに古い方を消す）
  const fresh = useRef([]);            // この画面で上げた画像（保存せずに閉じたら残るが、本人の置き場の中だけ）
  const [fromScn, setFromScn] = useState("");
  useEffect(() => {
    if (id || !user) return;
    const d = takeDraft();
    if (!d) return;
    const { at, thumb, ...f } = d;
    setM((p) => ({ ...p, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "" && v != null)) }));
    setFromScn(d.scenario_name || d.title || "作戦立案");
    if (thumb) (async () => {
      setUpl(true);
      try {
        const blob = await (await fetch(thumb)).blob();
        const url = await uploadImage(new File([blob], "thumb.webp", { type: blob.type || "image/webp" }), user.id);
        fresh.current.push(url);
        setM((p) => (p.image_url ? p : { ...p, image_url: url }));
      } catch { toast.error("サムネイルを上げられませんでした。画像は選び直してください"); } finally { setUpl(false); }
    })();
  }, [id, user]);
  useEffect(() => {
    if (!id || !ready) return;
    getMission(id).then((x) => {
      if (!x || x.gm_id !== user?.id) return setDeny(true);
      setM(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v ?? ""])));
      setOrig(x.image_url || "");
    }, () => setDeny(true));
  }, [id, ready, user]);
  if (ready && !user) {
    return (
      <div className="wrap msn"><h1>任務依頼票</h1><p className="lead">任務を起票するにはログインしてください。</p>
        <Link className="btn fill press" to={`/login?next=${encodeURIComponent("/missions?new=1")}`}>ログイン</Link></div>
    );
  }
  if (deny) return <div className="wrap msn"><h1>任務依頼票</h1><p className="lead">この任務は編集できません。</p><Link className="btn press" to="/missions">任務依頼票へ</Link></div>;
  if (!m) return <V2Loading msg="任務依頼票を呼び出しています" steps={["任務台帳に接続", "依頼票を照合", "起票権限を確認"]} />;
  const set = (k) => (e) => setM((p) => ({ ...p, [k]: e.target.value }));
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (!/^image\//.test(f.type)) return toast.error("画像ファイルを選んでください");
    setUpl(true);
    try {
      const url = await uploadImage(f, user.id);
      fresh.current.push(url);
      setM((p) => ({ ...p, image_url: url }));
    } catch { toast.error("画像を上げられませんでした"); } finally { setUpl(false); }
  };
  const problems = [
    !m.title.trim() && "依頼名を入れてください",
    !m.gm_name.trim() && "依頼者（GM）の名前を入れてください",
    m.contact_url.trim() && !/^https?:\/\/[^\s<>"]+$/.test(m.contact_url.trim()) && "連絡先は https:// から始まるURLにしてください",
    (m.scenario_url || "").trim() && !urlOk(m.scenario_url) && "シナリオのページは https:// から始まるURLにしてください",
    !intOk(m.slots, 1, 12) && "募集人数は1〜12にしてください",
    !intOk(m.reward_budget, 0, 999) && "報酬の予算は0〜999の整数にしてください",
    !intOk(m.reward_leisure, 0, 999) && "報酬の余暇は0〜999の整数にしてください",
  ].filter(Boolean);
  const save = async () => {
    if (problems.length) return toast.error(problems[0]);
    setBusy(true);
    try {
      try { localStorage.setItem(GM_KEY, m.gm_name.trim()); } catch { /* 使えない環境 */ }
      const tidy = () => removeImages([orig, ...fresh.current].filter((u) => u && u !== m.image_url)); // 使わなくなった画像を片付ける
      if (id) { await updateMission(id, m); tidy(); toast.success("任務を更新しました"); nav(`/missions?id=${id}`); }
      else { const nid = await createMission(m); tidy(); toast.success("任務を起票しました"); nav(`/missions?id=${nid}`); }
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="wrap msn msf">
      <p className="kick">環境庁 神祇部　任務管理</p>
      <h1>{id ? "任務依頼票を直す" : "任務を起票する"}</h1>
      {fromScn && <p className="msfrom">作戦立案「{fromScn}」の内容を入れました。確かめてから起票してください。</p>}
      <p className="lead">承認した参加者のシートには、依頼名（シナリオ名があればそちら）・実施日・依頼者・報酬が任務歴として入ります。あとで直すと、参加者の任務歴も合わせて直ります。</p>
      <div className="msfg">
        <label className="fl wide"><span>依頼名<b className="req">必須</b></span><input type="text" maxLength={80} value={m.title} onChange={set("title")} placeholder="例：廃病院に巣食う界異の祓除" /></label>
        <label className="fl"><span>依頼者（GM）<b className="req">必須</b></span><input type="text" maxLength={40} value={m.gm_name} onChange={set("gm_name")} /></label>
        <label className="fl">シナリオ名<input type="text" maxLength={80} value={m.scenario_name} onChange={set("scenario_name")} placeholder="任務歴にはこちらが入ります" /></label>
        <label className="fl wide">シナリオのページ（URL・任意）<input type="url" maxLength={300} value={m.scenario_url || ""} onChange={set("scenario_url")} placeholder="TALTO・pixiv・BOOTHなど、シナリオを載せたページ" />
          {urlOk(m.scenario_url) && <small className="nok">{siteOf(m.scenario_url)}へのリンクとして表示します</small>}</label>
        <label className="fl">実施予定<input type="text" maxLength={200} value={m.schedule} onChange={set("schedule")} placeholder="例：1/10（土）21時〜 ボイセ" /></label>
        <label className="fl">実施日（任務歴に入る日付）<input type="date" value={m.session_date || ""} onChange={set("session_date")} /></label>
        <label className="fl">募集人数<input type="text" inputMode="numeric" value={m.slots} onChange={set("slots")} placeholder="例：4（空欄なら制限なし）" /></label>
        <div className="fl"><span>報酬（承認した参加者全員の任務歴に入り、残予算・残余暇に足されます）</span>
          <div className="msrw">
            <label>予算<input type="text" inputMode="numeric" value={m.reward_budget} onChange={set("reward_budget")} /></label>
            <label>余暇<input type="text" inputMode="numeric" value={m.reward_leisure} onChange={set("reward_leisure")} /></label>
          </div>
        </div>
        <div className="fl wide"><span>画像（トレーラーなど・任意）</span>
          {m.image_url
            ? <figure className="msfimg"><img src={m.image_url} alt="選んだ画像" /><div><label className="btn press">差し替える<input type="file" accept="image/*" hidden onChange={pick} disabled={upl} /></label><button type="button" className="btn press" onClick={() => setM((p) => ({ ...p, image_url: "" }))}>外す</button></div></figure>
            : <label className="msfadd press">{upl ? "画像を上げています…" : "画像を選ぶ"}<small>横長（16:9くらい）がおすすめ。一覧では横長に切り抜いて表示します</small><input type="file" accept="image/*" hidden onChange={pick} disabled={upl} /></label>}
        </div>
        <label className="fl wide">参加条件<textarea rows={3} maxLength={1000} value={m.conditions} onChange={set("conditions")} placeholder="例：新規作成のPC、成長3回まで" /></label>
        <label className="fl wide">依頼内容<textarea rows={8} maxLength={4000} value={m.summary} onChange={set("summary")} placeholder="導入、トレーラー、注意事項など" /></label>
        <label className="fl wide">連絡先（URL）<input type="url" maxLength={300} value={m.contact_url} onChange={set("contact_url")} placeholder="例：https://x.com/あなたのID や Discordの招待リンク" />
          <small className="nok">サイト内でのやり取りはできないので、日程などの連絡はここで行います。</small></label>
      </div>
      <div className="msfb">
        <Link className="btn press" to={id ? `/missions?id=${id}` : "/missions"} onClick={() => removeImages(fresh.current)}>やめる</Link>
        <button type="button" className="btn fill press" onClick={save} disabled={busy}>{busy ? "保存中…" : id ? "保存する" : "起票する"}</button>
      </div>
    </div>
  );
}
