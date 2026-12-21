import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import V2Frame from "@/components/V2Frame";
import { useSession, signInWith, signInWithEmail } from "@/lib/session";
import { invalidateSheets } from "@/lib/sheets";

// X は、Xの許可画面に「信頼性に欠ける開発者」と出るあいだは隠す（Xに解除を依頼中。解除されたら戻す）
const PROVIDERS = [["discord", "Discord"], ["google", "Google"] /* , ["x", "X（Twitter）"] */];  // Apple は Apple Developer Program（有料）の登録後に足す

// ログイン。外部サービスかメールのリンクで入る。ログインが済むと元の画面へ戻る
export default function Login() {
  const [sp] = useSearchParams();
  // 戻り先はこのサイトの中だけ（//他サイト や \ を使った外への飛ばしは受け付けない）
  const raw = sp.get("next") || "/";
  const next = /^\/(?![\/\\])/.test(raw) ? raw : "/";
  const nav = useNavigate();
  const { ready, user } = useSession();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) { invalidateSheets(); nav(next.startsWith("/") ? next : "/", { replace: true }); }
  }, [ready, user, next, nav]);

  const go = async (p) => {
    setBusy(true);
    const { error } = await signInWith(p, next);
    if (error) { toast.error("このログイン方法はまだ使えません。ほかの方法を選んでください"); setBusy(false); }
  };
  const mail = async (e) => {
    e.preventDefault();
    if (!/.+@.+\..+/.test(email)) return toast.error("メールアドレスを確かめてください");
    setBusy(true);
    const { error } = await signInWithEmail(email.trim(), next);
    setBusy(false);
    if (error) return toast.error("送れませんでした。時間をおいてもう一度試してください");
    setSent(true);
  };

  return (
    <V2Frame user={user} active="login">
      <div className="wrap narrow login">
        <h1 className="ttl2">ログイン</h1>
        <p className="lead">シートの作成・編集・取り込みにはログインが必要です。照会だけならログインしなくても使えます。</p>
        <h3 className="bar">ACCOUNT<span>外部サービスで</span></h3>
        <div className="prov">
          {PROVIDERS.map(([k, a]) => (
            <button key={k} type="button" className="btn press" disabled={busy} onClick={() => go(k)}>{a}でログイン</button>
          ))}
        </div>
        <h3 className="bar">MAIL<span>メールのリンクで</span></h3>
        {sent ? (
          <p className="sent"><b>{email}</b> にログイン用のリンクを送りました。メールを開いてリンクを押すと、この画面に戻ってきます。届かないときは迷惑メールのフォルダも見てください。</p>
        ) : (
          <form className="q mailf" onSubmit={mail}>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="メールアドレス" aria-label="メールアドレス" autoComplete="email" />
            <button className="press" type="submit" disabled={busy}>リンクを送る</button>
          </form>
        )}
        <p className="hint" style={{ marginTop: 16 }}>ログインすると、<Link to="/terms">利用規約</Link>と<Link to="/privacy">プライバシーポリシー</Link>に同意したものとみなします。</p>
        <p className="hint" style={{ marginTop: 16 }}>旧サイトで作ったシートは、旧サイトと同じメールアドレスのGoogleアカウントかメールでログインすると、自動であなたのものになります。別の方法でログインした場合は、マイページで「引き継ぎコード」を入れてください。</p>
      </div>
    </V2Frame>
  );
}
