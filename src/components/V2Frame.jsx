import { Link, useLocation } from "react-router-dom";
import { signOut } from "@/lib/session";
import { invalidateSheets } from "@/lib/sheets";
import V2Boot from "./V2Boot";

// 人物照会DB の外枠：起動演出・ヘッダー・フッター
export default function V2Frame({ user, active, children }) {
  const loc = useLocation();
  const next = loc.pathname + loc.search;
  const logout = async () => { await signOut(); invalidateSheets(); window.location.reload(); };
  return (
    <div className="v2">
      <V2Boot />
      <header className="hd xs">
        <div className="wrap">
          <Link className="brand" to="/" aria-label="人物照会DB ホーム">
            <span className="mark" aria-hidden="true" />
            <span><small>環境庁　神祇部</small><b>人物照会DB</b></span>
          </Link>
          <nav aria-label="主な操作">
            <Link to="/ledger?l=exorcist" className={active === "ledger" ? "on" : ""}>照会</Link>
            <Link to="/missions" className={active === "missions" ? "on" : ""}>任務</Link>
            <Link to="/map" className={active === "map" ? "on" : ""}>作戦図</Link>
            <Link to="/scenario" className={active === "scenario" ? "on" : ""}>作戦立案</Link>
            {user
              ? <><Link to="/me" className={active === "me" ? "on" : ""}>マイページ</Link><button type="button" onClick={logout} className="opt">ログアウト</button></>
              : <Link to={`/login?next=${encodeURIComponent(next)}`} className={active === "login" ? "on" : ""}>ログイン</Link>}
          </nav>
        </div>
      </header>
      {children}
      <footer className="ft xs">
        <div className="wrap">
          <img src={`${import.meta.env.BASE_URL}title.svg`} alt="タクティカル祓魔師" />
          <p>『タクティカル祓魔師TRPG』非公式ファンツール</p>
          <p>ロゴは公式の二次創作向け素材を使用しています。</p>
          <p className="fl2"><Link to="/terms">利用規約</Link><Link to="/privacy">プライバシーポリシー</Link></p>
        </div>
      </footer>
    </div>
  );
}
