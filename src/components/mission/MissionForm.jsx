import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getMission, createMission, updateMission } from "@/lib/missions";
import V2Loading from "@/components/V2Loading";

const GM_KEY = "tfcs-gm-name";
const blank = () => {
  let gm = "";
  try { gm = localStorage.getItem(GM_KEY) || ""; } catch { /* 使えない環境 */ }
  return { title: "", gm_name: gm, scenario_name: "", summary: "", schedule: "", session_date: "", slots: "", conditions: "", contact_url: "", reward_budget: "", reward_leisure: "", status: "open" };
};
const intOk = (v, lo, hi) => v === "" || v === null || (Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi);

// 任務の起票・編集
export default function MissionForm({ id, user, ready }) {
  const nav = useNavigate();
  const [m, setM] = useState(id ? null : blank());
  const [busy, setBusy] = useState(false);
  const [deny, setDeny] = useState(false);
  useEffect(() => {
    if (!id || !ready) return;
    getMission(id).then((x) => {
      if (!x || x.gm_id !== user?.id) return setDeny(true);
      setM(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v ?? ""])));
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
  const problems = [
    !m.title.trim() && "依頼名を入れてください",
    !m.gm_name.trim() && "依頼者（GM）の名前を入れてください",
    m.contact_url.trim() && !/^https?:\/\/[^\s<>"]+$/.test(m.contact_url.trim()) && "連絡先は https:// から始まるURLにしてください",
    !intOk(m.slots, 1, 12) && "募集人数は1〜12にしてください",
    !intOk(m.reward_budget, 0, 999) && "報酬の予算は0〜999の整数にしてください",
    !intOk(m.reward_leisure, 0, 999) && "報酬の余暇は0〜999の整数にしてください",
  ].filter(Boolean);
  const save = async () => {
    if (problems.length) return toast.error(problems[0]);
    setBusy(true);
    try {
      try { localStorage.setItem(GM_KEY, m.gm_name.trim()); } catch { /* 使えない環境 */ }
      if (id) { await updateMission(id, m); toast.success("任務を更新しました"); nav(`/missions?id=${id}`); }
      else { const nid = await createMission(m); toast.success("任務を起票しました"); nav(`/missions?id=${nid}`); }
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="wrap msn msf">
      <p className="kick">環境庁 神祇部　任務管理</p>
      <h1>{id ? "任務依頼票を直す" : "任務を起票する"}</h1>
      <p className="lead">承認した参加者のシートには、依頼名（シナリオ名があればそちら）・実施日・依頼者・報酬が任務歴として入ります。あとで直すと、参加者の任務歴も合わせて直ります。</p>
      <div className="msfg">
        <label className="fl wide"><span>依頼名<b className="req">必須</b></span><input type="text" maxLength={80} value={m.title} onChange={set("title")} placeholder="例：廃病院に巣食う界異の祓除" /></label>
        <label className="fl"><span>依頼者（GM）<b className="req">必須</b></span><input type="text" maxLength={40} value={m.gm_name} onChange={set("gm_name")} /></label>
        <label className="fl">シナリオ名<input type="text" maxLength={80} value={m.scenario_name} onChange={set("scenario_name")} placeholder="任務歴にはこちらが入ります" /></label>
        <label className="fl">実施予定<input type="text" maxLength={200} value={m.schedule} onChange={set("schedule")} placeholder="例：1/10（土）21時〜 ボイセ" /></label>
        <label className="fl">実施日（任務歴に入る日付）<input type="date" value={m.session_date || ""} onChange={set("session_date")} /></label>
        <label className="fl">募集人数<input type="text" inputMode="numeric" value={m.slots} onChange={set("slots")} placeholder="例：4（空欄なら制限なし）" /></label>
        <div className="fl"><span>報酬（任務歴に入ります）</span>
          <div className="msrw">
            <label>予算<input type="text" inputMode="numeric" value={m.reward_budget} onChange={set("reward_budget")} /></label>
            <label>余暇<input type="text" inputMode="numeric" value={m.reward_leisure} onChange={set("reward_leisure")} /></label>
          </div>
        </div>
        <label className="fl wide">参加条件<textarea rows={3} maxLength={1000} value={m.conditions} onChange={set("conditions")} placeholder="例：新規作成のPC、成長3回まで" /></label>
        <label className="fl wide">依頼内容<textarea rows={8} maxLength={4000} value={m.summary} onChange={set("summary")} placeholder="導入、トレーラー、注意事項など" /></label>
        <label className="fl wide">連絡先（URL）<input type="url" maxLength={300} value={m.contact_url} onChange={set("contact_url")} placeholder="例：https://x.com/あなたのID や Discordの招待リンク" />
          <small className="nok">サイト内でのやり取りはできないので、日程などの連絡はここで行います。</small></label>
      </div>
      <div className="msfb">
        <Link className="btn press" to={id ? `/missions?id=${id}` : "/missions"}>やめる</Link>
        <button type="button" className="btn fill press" onClick={save} disabled={busy}>{busy ? "保存中…" : id ? "保存する" : "起票する"}</button>
      </div>
    </div>
  );
}
