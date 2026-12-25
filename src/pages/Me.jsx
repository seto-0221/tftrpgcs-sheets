import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import V2Frame from "@/components/V2Frame";
import V2Row from "@/components/V2Row";
import ClaimLegacy from "@/components/ClaimLegacy";
import V2SelBar from "@/components/V2SelBar";
import { useSelection } from "@/lib/koma";
import useSheets from "@/components/useSheets";
import { supabase, SUPABASE_URL, siteUrl } from "@/lib/supabase";
import { signOut, takeAuthError } from "@/lib/session";
import { invalidateSheets, pad, matches } from "@/lib/sheets";
import V2Loading from "@/components/V2Loading";

const NAMES = { email: "メール", discord: "Discord", google: "Google", x: "X（Twitter）", twitter: "X（Twitter）", apple: "Apple" };
// X は、Xの許可画面に「信頼性に欠ける開発者」と出るあいだは追加ボタンを隠す（すでに付いているXはそのまま使える）
const LINKABLE = [["discord", "Discord"], ["google", "Google"] /* , ["x", "X（Twitter）"] */];

// マイページ：ログイン方法、自分のシート、旧サイトからの引き継ぎ、アカウントの削除
export default function Me() {
  const nav = useNavigate();
  const { data, reload } = useSheets();
  const [ids, setIds] = useState(null);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const sel = useSelection();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [vis, setVis] = useState("all");
  const user = data?.user;

  useEffect(() => {
    if (data && !user) nav("/login?next=%2Fme", { replace: true });
  }, [data, user, nav]);
  useEffect(() => {
    if (!user) return;
    supabase.auth.getUserIdentities().then(({ data: d }) => setIds(d?.identities || []), () => setIds([]));
  }, [user]);

  // ログイン方法を追加できなかったときの案内（追加の画面から戻ってきたときと、押した直後の両方）
  const linkError = (code) => {
    if (code === "identity_already_exists") return toast.error("そのアカウントは、すでに別のアカウントのログイン方法になっています。先にそちらでログインしてアカウントを削除してから、もう一度追加してください", { duration: 10000 });
    if (code === "manual_linking_disabled") return toast.error("いまはログイン方法を追加できません。時間をおいて試してください");
    toast.error("ログイン方法を追加できませんでした");
  };
  useEffect(() => { const e = takeAuthError(); if (e) linkError(e); }, []);
  const link = async (provider) => {
    const { error } = await supabase.auth.linkIdentity({ provider, options: { redirectTo: siteUrl("/me") } });
    if (error) linkError(error.code);
  };
  const unlink = async (identity) => {
    if (ids.length < 2) return toast.error("ログイン方法が1つだけのときは外せません");
    if (!window.confirm(`${NAMES[identity.provider] || identity.provider}でのログインを外しますか？`)) return;
    const { error } = await supabase.auth.unlinkIdentity(identity);
    if (error) return toast.error("外せませんでした");
    setIds(ids.filter((x) => x.identity_id !== identity.identity_id));
    toast.success("外しました");
  };
  const remove = async () => {
    setBusy(true);
    const { data: s } = await supabase.auth.getSession();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
      method: "POST",
      headers: { Authorization: `Bearer ${s.session?.access_token}`, "content-type": "application/json" },
      body: JSON.stringify({ confirm }),
    }).catch(() => null);
    if (!res?.ok) { setBusy(false); return toast.error("削除できませんでした。時間をおいてもう一度試してください"); }
    await signOut().catch(() => {});
    invalidateSheets();
    toast.success("アカウントを削除しました");
    nav("/", { replace: true });
  };

  const mine = data?.mine || [];
  const shown = mine.filter((x) => matches(x, q) && (kind === "all" || x.t === kind) && (vis === "all" || (vis === "pub") === !!x.r.is_public));
  const has = new Set((ids || []).map((x) => x.provider));
  return (
    <V2Frame user={user}>
      <div className="wrap me">
        <h1 className="ttl2">マイページ</h1>
        {!user ? <V2Loading msg="あなたの記録を照会しています" steps={["台帳に接続", "本人確認", "記録を集計"]} /> : (
          <>
            <div className="acct"><p className="lead">{user.email || "メールアドレス未登録"}</p>
              <button type="button" className="btn press" onClick={async () => { await signOut(); invalidateSheets(); nav("/", { replace: true }); }}>ログアウト</button></div>

            <div className="mecols"><div className="mmain">
            <h3 className="bar">SHEETS<span>自分のシート</span></h3>
            {mine.length === 0 ? <p className="lead">まだシートがありません。<Link to="/">トップ</Link>から作れます。</p> : (
              <>
                <div className="mef">
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前・PL・所属・タグで絞る" aria-label="自分のシートを絞り込む（スペースで複数）" enterKeyHint="search" />
                  <div className="seg" role="group" aria-label="種類">
                    {[["all", "すべて"], ["human", "人物"], ["kaii", "界異"]].map(([k, n]) => <button key={k} type="button" className={kind === k ? "on" : ""} aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}
                  </div>
                  <div className="seg" role="group" aria-label="公開設定">
                    {[["all", "すべて"], ["pub", "公開"], ["priv", "非公開"]].map(([k, n]) => <button key={k} type="button" className={vis === k ? "on" : ""} aria-pressed={vis === k} onClick={() => setVis(k)}>{n}</button>)}
                  </div>
                </div>
                <p className="sum">{shown.length === mine.length ? `${pad(mine.length)}件` : `${pad(mine.length)}件中 ${pad(shown.length)}件`}　うち公開 <b className="num">{shown.filter((x) => x.r.is_public).length}</b></p>
                {shown.length === 0 ? <p className="lead">条件に合うシートはありません。</p>
                  : <ul className="list">{shown.map((x) => <V2Row key={x.key} x={x} checked={sel.includes(x.key)} />)}</ul>}
              </>
            )}
            </div><aside className="mside">

            <h3 className="bar">LEGACY<span>旧サイトから引き継ぐ</span></h3>
            <ClaimLegacy onDone={reload} />

            <h3 className="bar">LOGIN<span>ログイン方法</span></h3>
            <p className="lead">いくつ登録しても、同じアカウントに入れます。</p>
            <ul className="ids">
              {(ids || []).map((x) => (
                <li key={x.identity_id}>
                  <b>{NAMES[x.provider] || x.provider}</b>
                  <span>{x.identity_data?.email || x.identity_data?.full_name || x.identity_data?.user_name || ""}</span>
                  {ids.length > 1 && <button type="button" className="press" onClick={() => unlink(x)}>外す</button>}
                </li>
              ))}
            </ul>
            <div className="two">
              {LINKABLE.filter(([p]) => !has.has(p) && !(p === "x" && has.has("twitter"))).map(([p, n]) => (
                <button key={p} type="button" className="btn press" onClick={() => link(p)}>{n}を追加</button>
              ))}
            </div>

            <h3 className="bar">DELETE<span>アカウントの削除</span></h3>
            <p className="lead">アカウントと、自分のシート（非公開の欄・アップロードした立ち絵を含む）がすべて消えます。元には戻せません。残したいシートは、先にシートの画面から JSON で書き出しておいてください。</p>
            <label className="fl">確認のため「削除」と入力
              <input type="text" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            </label>
            <button type="button" className="btn danger press" disabled={confirm !== "削除" || busy} onClick={remove} style={{ marginTop: 10, width: "100%" }}>
              {busy ? "削除中…" : "アカウントを削除する"}
            </button>
            </aside></div>
          </>
        )}
      </div>
      <V2SelBar items={data?.items ?? []} />
    </V2Frame>
  );
}
