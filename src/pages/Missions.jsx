import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import V2Frame from "@/components/V2Frame";
import useSheets from "@/components/useSheets";
import { listMissions, myApplications } from "@/lib/missions";
import MissionStamp from "@/components/mission/Stamp";
import { pad } from "@/lib/sheets";
import MissionDetail from "@/components/mission/MissionDetail";
import MissionForm from "@/components/mission/MissionForm";

// 任務依頼票：/missions（一覧）・?id=（詳細）・?new=1（新規）・?edit=（編集）
export default function Missions() {
  const [sp] = useSearchParams();
  const { data } = useSheets();
  const user = data?.user;
  const id = sp.get("id");
  const edit = sp.get("edit");
  if (sp.get("new") || edit) return <V2Frame user={user} active="missions"><MissionForm id={edit} user={user} ready={!!data} /></V2Frame>;
  if (id) return <V2Frame user={user} active="missions"><MissionDetail id={id} data={data} /></V2Frame>;
  return <V2Frame user={user} active="missions"><MissionList user={user} ready={!!data} /></V2Frame>;
}

const FILTERS = [["open", "募集中"], ["all", "すべて"], ["mine", "自分が関わる"]];
const date = (s) => (s ? s.replaceAll("-", ".") : "");


function MissionList({ user, ready }) {
  const [sp, setSp] = useSearchParams();
  const f = FILTERS.some(([k]) => k === sp.get("f")) ? sp.get("f") : "open";
  const [ms, setMs] = useState(null);
  const [mine, setMine] = useState(new Set());
  const [failed, setFailed] = useState(false);
  useEffect(() => { listMissions().then(setMs, () => setFailed(true)); }, []);
  useEffect(() => { if (user) myApplications(user.id).then((xs) => setMine(new Set(xs.map((x) => x.mission_id))), () => {}); }, [user]);
  // 通し番号は古いものから
  const no = useMemo(() => new Map((ms || []).slice().reverse().map((m, i) => [m.id, i + 1])), [ms]);
  const rows = (ms || []).filter((m) => (f === "open" ? m.status === "open" : f === "mine" ? user && (m.gm_id === user.id || mine.has(m.id)) : true));
  const setF = (k) => { const n = new URLSearchParams(sp); k === "open" ? n.delete("f") : n.set("f", k); setSp(n, { replace: true }); };
  return (
    <div className="wrap msn">
      <div className="msnh">
        <div>
          <p className="kick">環境庁 神祇部　任務管理</p>
          <h1>任務依頼票</h1>
          <p className="lead">GMが任務（セッション）の参加者を募ります。承認された参加者のシートには、任務歴が自動で入ります。</p>
        </div>
        {ready && (user
          ? <Link className="btn fill press" to="/missions?new=1">任務を起票する</Link>
          : <Link className="btn press" to={`/login?next=${encodeURIComponent("/missions?new=1")}`}>ログインして起票する</Link>)}
      </div>
      <div className="msnf" role="tablist" aria-label="表示する任務">
        {FILTERS.map(([k, n]) => (k === "mine" && !user ? null : (
          <button key={k} type="button" role="tab" aria-selected={f === k} className={f === k ? "on press" : "press"} onClick={() => setF(k)}>{n}</button>
        )))}
        <span className="cnt">{ms ? <><b className="num">{pad(rows.length)}</b> 件</> : failed ? "読み込めませんでした" : "照会中…"}</span>
      </div>
      {ms && !rows.length && <p className="ptye">{f === "open" ? "いま募集中の任務はありません。" : "該当する任務はありません。"}</p>}
      <ul className="msnl">
        {rows.map((m) => (
          <li key={m.id}>
            <Link to={`/missions?id=${m.id}`} className={`msc press ${m.status}${m.image_url ? " hasimg" : ""}`}>
              {m.image_url && <span className="msimg"><img src={m.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" /></span>}
              <div className="msch">
                <span className="num">任務依頼票 No.{pad(no.get(m.id))}</span>
                <MissionStamp s={m.status} />
              </div>
              <b className="mst2">{m.title}</b>
              {m.scenario_name && m.scenario_name !== m.title && <span className="msn2">シナリオ：{m.scenario_name}</span>}
              <dl>
                <dt>依頼者</dt><dd>{m.gm_name}</dd>
                <dt>実施</dt><dd>{m.schedule || date(m.session_date) || "未定"}</dd>
                <dt>募集</dt><dd><span className="num">{m.approved}</span>{m.slots ? <> / <span className="num">{m.slots}</span> 名</> : " 名"}{m.pending > 0 && m.status === "open" ? <small>（返事待ち {m.pending}）</small> : null}</dd>
                {(m.reward_budget != null || m.reward_leisure != null) && <><dt>報酬</dt><dd>予算 <span className="num">{m.reward_budget ?? "—"}</span>　余暇 <span className="num">{m.reward_leisure ?? "—"}</span></dd></>}
              </dl>
              {user && (m.gm_id === user.id || mine.has(m.id)) && <span className="msme">{m.gm_id === user.id ? "あなたがGM" : "申請済み"}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <p className="qhelp msnote">サイト内でメッセージのやり取りはできません。日程などの連絡は、各任務に書かれたGMの連絡先で行ってください。参加者同士のトラブルに、運営は対応しません。</p>
    </div>
  );
}
