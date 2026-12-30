import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import Linkify from "@/components/Linkify";
import MissionStamp from "@/components/mission/Stamp";
import { getMission, membersOf, applicationsOf, apply, decide, withdraw, setMissionStatus, deleteMission, STATUS, APP_STATUS } from "@/lib/missions";
import { invalidateSheets } from "@/lib/sheets";
import { removeImages } from "@/lib/images";
import V2Loading from "@/components/V2Loading";
import { siteOf } from "@/lib/links";

const date = (s) => (s ? s.replaceAll("-", ".") : "");
const day = (s) => (s ? new Date(s).toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" }).replaceAll("/", ".") : "");

// 任務依頼票の詳細。誰でも読める。ログインした人は自分のシートで申請でき、GMは申請を承認できる
export default function MissionDetail({ id, data }) {
  const nav = useNavigate();
  const user = data?.user;
  const [m, setM] = useState(undefined);
  const [members, setMembers] = useState([]);
  const [apps, setApps] = useState([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const x = await getMission(id);
      setM(x);
      if (!x) return;
      setMembers(await membersOf(id));
      setApps(user ? await applicationsOf(id) : []);
    } catch { setM(null); }
  }, [id, user]);
  useEffect(() => { if (data) load(); }, [data, load]);

  if (m === undefined) return <V2Loading msg="任務依頼票を照会しています" steps={["任務台帳に接続", "依頼票を照合", "参加者を確認"]} />;
  if (!m) return <div className="wrap msn"><h1>任務依頼票</h1><p className="lead">この任務は見つかりません。削除されたか、URLが違います。</p><Link className="btn press" to="/missions">任務依頼票へ</Link></div>;

  const isGm = !!user && m.gm_id === user.id;
  const mineApps = apps.filter((a) => a.applicant_id === user?.id);
  const act = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); invalidateSheets(); await load(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const full = m.slots && members.length >= m.slots;
  return (
    <div className="wrap msn msd">
      <Link className="back" to="/missions">← 任務依頼票</Link>
      <article className={`msdoc ${m.status}`}>
        <header>
          <span className="kick">任務依頼票</span>
          <MissionStamp s={m.status} />
        </header>
        {m.image_url && <figure className="msdimg"><img src={m.image_url} alt={`${m.title}の画像`} referrerPolicy="no-referrer" /></figure>}
        <h1>{m.title}</h1>
        <dl className="msdl">
          <dt>依頼者（GM）</dt><dd>{m.gm_name}</dd>
          {(m.scenario_name || m.scenario_url) && <><dt>シナリオ</dt><dd>{m.scenario_name || "シナリオのページ"}{m.scenario_url && <a href={m.scenario_url} target="_blank" rel="noopener noreferrer nofollow ugc" className="ulink msslink">{siteOf(m.scenario_url)}で読む</a>}</dd></>}
          <dt>実施予定</dt><dd>{m.schedule || date(m.session_date) || "未定"}{m.schedule && m.session_date ? <small>（{date(m.session_date)}）</small> : null}</dd>
          <dt>募集</dt><dd><span className="num">{members.length}</span>{m.slots ? <> / <span className="num">{m.slots}</span> 名</> : " 名（上限なし）"}{full && m.status === "open" ? <small>（定員に達しました）</small> : null}</dd>
          {(m.reward_budget != null || m.reward_leisure != null) && <><dt>報酬</dt><dd>予算 <span className="num">{m.reward_budget ?? "—"}</span>　余暇 <span className="num">{m.reward_leisure ?? "—"}</span></dd></>}
          {m.conditions && <><dt>参加条件</dt><dd className="pre"><Linkify>{m.conditions}</Linkify></dd></>}
          {m.contact_url && <><dt>連絡先</dt><dd><a href={m.contact_url} target="_blank" rel="noopener noreferrer nofollow ugc" className="ulink">{m.contact_url}</a><small className="nok">外部のサイトが開きます</small></dd></>}
          <dt>受付</dt><dd className="num">{day(m.created_at)}</dd>
        </dl>
        {m.summary && <section className="mssum"><h2>依頼内容</h2><p className="pre"><Linkify>{m.summary}</Linkify></p></section>}
        <section className="msmem">
          <h2>参加者<small className="num">{members.length}</small></h2>
          {members.length ? (
            <ul>{members.map((x) => <li key={x.sheet_id}>{x.is_public ? <Link to={`/s/${x.sheet_id}/`}>@{x.name}</Link> : <span>@{x.name}<small>（非公開シート）</small></span>}</li>)}</ul>
          ) : <p className="nok">まだ承認された参加者はいません。</p>}
        </section>
      </article>

      {!isGm && <ApplyBox m={m} data={data} mineApps={mineApps} busy={busy} act={act} full={full} />}
      {isGm && <GmBox m={m} apps={apps} busy={busy} act={act} nav={nav} />}
      <p className="qhelp msnote">サイト内でメッセージのやり取りはできません。連絡はGMの連絡先で行ってください。参加者同士のトラブルに、運営は対応しません。</p>
    </div>
  );
}

function ApplyBox({ m, data, mineApps, busy, act, full }) {
  const [sheet, setSheet] = useState("");
  const [msg, setMsg] = useState("");
  const user = data?.user;
  const used = new Set(mineApps.map((a) => a.sheet_id));
  const own = (data?.mine || []).filter((x) => x.t === "human" && !used.has(x.r.id));
  return (
    <section className="msbox">
      <h2>参加申請</h2>
      {mineApps.length > 0 && (
        <ul className="msapps">
          {mineApps.map((a) => (
            <li key={a.id}>
              <span className={`apst ${a.status}`}>{APP_STATUS[a.status]}</span>
              <b>@{a.sheet_name}</b>
              <button type="button" className="press" disabled={busy} onClick={() => window.confirm(a.status === "approved" ? "承認済みの申請を取り下げます。任務歴の記録も外れます。よろしいですか？" : "申請を取り下げますか？") && act(() => withdraw(a.id), "申請を取り下げました")}>取り下げる</button>
            </li>
          ))}
        </ul>
      )}
      {m.status !== "open" ? <p className="nok">{STATUS[m.status].d}。申請は受け付けていません。</p>
        : !user ? <Link className="btn fill press" to={`/login?next=${encodeURIComponent(`/missions?id=${m.id}`)}`}>ログインして申請する</Link>
        : !own.length ? <p className="nok">{(data?.mine || []).some((x) => x.t === "human") ? "申請できる人物シートは、すべて申請済みです。" : "申請するには、人物のシートが必要です。"}</p>
        : (
          <div className="msapply">
            <label className="fl">参加するシート
              <select value={sheet} onChange={(e) => setSheet(e.target.value)}>
                <option value="">選んでください</option>
                {own.map((x) => <option key={x.r.id} value={x.r.id}>{x.r.name}{x.r.is_public ? "" : "（非公開）"}</option>)}
              </select>
            </label>
            <label className="fl">GMへのひとこと（任意）<textarea rows={3} maxLength={500} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="GMにだけ見えます" /></label>
            {full && <p className="nok">定員に達しています。申請はできますが、承認されるとは限りません。</p>}
            <button type="button" className="btn fill press" disabled={busy || !sheet} onClick={() => act(async () => { await apply(m.id, sheet, msg); setSheet(""); setMsg(""); }, "申請しました。GMの返事を待ってください")}>申請する</button>
            <p className="nok">名前は参加者として公開されます。承認されると、このシートの任務歴に記録と報酬の予算・余暇が入ります。</p>
          </div>
        )}
    </section>
  );
}

function GmBox({ m, apps, busy, act, nav }) {
  const [del, setDel] = useState(false);
  const live = apps.filter((a) => a.status !== "withdrawn");
  const btn = (a, d, label) => <button type="button" className={`press ${d}`} disabled={busy} onClick={() => act(() => decide(a.id, d), null)}>{label}</button>;
  return (
    <section className="msbox gm">
      <h2>GMの操作</h2>
      <h3>申請<small className="num">{live.length}</small></h3>
      {!live.length ? <p className="nok">まだ申請はありません。</p> : (
        <ul className="msapps">
          {live.map((a) => (
            <li key={a.id}>
              <span className={`apst ${a.status}`}>{APP_STATUS[a.status]}</span>
              {a.sheet_public ? <Link to={`/s/${a.sheet_id}/`}><b>@{a.sheet_name}</b></Link> : <b>@{a.sheet_name}<small>（非公開）</small></b>}
              {a.message && <p className="amsg pre">{a.message}</p>}
              <div className="abtn">
                {a.status !== "approved" && btn(a, "approved", "承認")}
                {a.status !== "rejected" && btn(a, "rejected", "不承認")}
                {a.status !== "pending" && btn(a, "pending", "返事待ちに戻す")}
              </div>
            </li>
          ))}
        </ul>
      )}
      <h3>任務の状態</h3>
      <div className="msst">
        {Object.entries(STATUS).map(([k, v]) => (
          <button key={k} type="button" className={m.status === k ? "on press" : "press"} disabled={busy || m.status === k} onClick={() => (k !== "cancelled" || window.confirm("中止にすると、参加者の任務歴からこの任務の記録が外れます。よろしいですか？")) && act(() => setMissionStatus(m.id, k), `「${v.n}」にしました`)}>{v.n}</button>
        ))}
      </div>
      <p className="nok">「中止」にすると、参加者の任務歴からこの任務の記録が外れます。「完了」「締切」では残ります。</p>
      <div className="msfb">
        <Link className="btn press" to={`/missions?edit=${m.id}`}>依頼票を直す</Link>
        {!del ? <button type="button" className="btn press" onClick={() => setDel(true)}>削除</button>
          : <button type="button" className="btn danger fill press" disabled={busy} onClick={() => act(async () => { await deleteMission(m.id); if (m.image_url) removeImages([m.image_url]); nav("/missions"); }, "任務を削除しました")}>本当に削除する</button>}
      </div>
      {del && <p className="nok">削除しても、参加者の任務歴に入った記録は残ります（同行者もそのまま）。</p>}
    </section>
  );
}
