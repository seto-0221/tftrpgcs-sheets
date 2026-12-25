import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import V2Frame from "@/components/V2Frame";
import ClaimLegacy from "@/components/ClaimLegacy";
import useSheets from "@/components/useSheets";
import V2Loading from "@/components/V2Loading";

const KEY = "claim-code";

// 旧サイトの「引き継ぎ」ページから飛んでくる入口。
// コードは URL の # 以降で受け取る（# 以降はサーバーにも、移動先のサイトにも送られない）。
// ログインで一度サイトを離れても消えないよう、この端末に一時的に覚えておく（メールのリンクが別のタブで開いても続けられるように）
export default function Claim() {
  const nav = useNavigate();
  const { data, reload } = useSheets();
  const [code] = useState(() => {
    const m = window.location.hash.match(/code=([0-9A-Za-z-]{16,24})/);
    try {
      if (m) localStorage.setItem(KEY, m[1].toUpperCase());
      return localStorage.getItem(KEY) || "";
    } catch { return m ? m[1].toUpperCase() : ""; }
  });
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);
  const done = () => {
    try { localStorage.removeItem(KEY); } catch { /* なくてもよい */ }
    reload();
    nav("/me");
  };
  const owned = data?.mine.filter((x) => x.r.legacy_id).length || 0;

  return (
    <V2Frame user={data?.user}>
      <div className="wrap narrow">
        <h1 className="ttl2">旧サイトからの引き継ぎ</h1>
        {!data ? <V2Loading msg="引き継ぎの準備をしています" steps={["台帳に接続", "本人確認", "端末を準備"]} /> : !data.user ? (
          <div className="sec">
            <p className="lead">旧サイトで作ったシートは、こちらに移してあります。新サイトにログインすると、引き継ぎコード{code ? "（旧サイトから受け取り済み）" : ""}であなたのシートにできます。</p>
            <p className="lead">旧サイトと同じメールアドレスのGoogleアカウントかメールでログインすると、コードを使わなくても自動で引き継がれます。</p>
            <Link className="btn fill press" to="/login?next=%2Fclaim">ログインして引き継ぐ</Link>
          </div>
        ) : (
          <div className="sec">
            {owned > 0 && <p className="lead">旧サイトのシート<b className="num"> {owned} </b>件が、すでにあなたのシートになっています。</p>}
            <p className="lead">{code ? "旧サイトから受け取ったコードが入っています。押せば引き継ぎが完了します。" : "旧サイトの「引き継ぎ」ページに出るコードを入れてください。"}</p>
            <ClaimLegacy initialCode={code} lead={false} onDone={done} />
            <p style={{ marginTop: 20 }}><Link to="/me">マイページで自分のシートを見る</Link></p>
          </div>
        )}
      </div>
    </V2Frame>
  );
}
