// ログイン状態。画面のどこからでも同じ状態を見られるようにする
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase, siteUrl } from "./supabase";

// ログイン方法の追加などから戻ってきたときのエラー（URLの ?error_code= や #error_code=）。
// ログインの仕組みがURLを片付ける前に、読み込んだ時点で控えておく
function readAuthError() {
  try {
    if (!/\/me\/?$/.test(window.location.pathname)) return null; // マイページへ戻ってきたときだけ
    const q = new URLSearchParams(window.location.search);
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const code = q.get("error_code") || h.get("error_code") || q.get("error") || h.get("error");
    if (!code) return null;
    for (const k of ["error", "error_code", "error_description"]) { q.delete(k); h.delete(k); }
    const rest = q.toString(), frag = h.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (rest ? `?${rest}` : "") + (frag ? `#${frag}` : ""));
    return code;
  } catch { return null; }
}
let authError = readAuthError();
// 一度だけ受け取る（表示した画面が片付ける）
export const takeAuthError = () => { const e = authError; authError = null; return e; };

let current = { ready: false, user: null };
const subs = new Set();
const emit = (user) => { current = { ready: true, user }; subs.forEach((f) => f(current)); };

// 旧サイトと同じ確認済みメールアドレスでログインした人には、旧サイトのシートを自動で引き継ぐ（ログインごとに1回）
const claimed = new Set();
async function claimByEmail(user) {
  if (!user || claimed.has(user.id)) return;
  claimed.add(user.id);
  const { data, error } = await supabase.rpc("claim_legacy_by_email");
  if (error || !data) return;
  toast.success(`旧サイトで作ったシート${data}件を、あなたのシートとして引き継ぎました`);
  const { invalidateSheets } = await import("./sheets");
  invalidateSheets();
}

supabase.auth.getSession().then(({ data }) => { emit(data.session?.user ?? null); claimByEmail(data.session?.user); });
supabase.auth.onAuthStateChange((_e, s) => { emit(s?.user ?? null); if (s?.user) setTimeout(() => claimByEmail(s.user), 0); });

export function useSession() {
  const [s, set] = useState(current);
  useEffect(() => { subs.add(set); set(current); return () => subs.delete(set); }, []);
  return s;
}

export const waitSession = () =>
  current.ready ? Promise.resolve(current) : new Promise((res) => { const f = (s) => { subs.delete(f); res(s); }; subs.add(f); });

// ログイン後に戻ってくる場所
const back = (next) => siteUrl(`/login?next=${encodeURIComponent(next || "/")}`);

export const signInWith = (provider, next) =>
  supabase.auth.signInWithOAuth({ provider, options: { redirectTo: back(next) } });

export const signInWithEmail = (email, next) =>
  supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: back(next), shouldCreateUser: true } });

export const signOut = () => supabase.auth.signOut();
