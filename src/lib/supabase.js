// Supabase への接続。公開してよい鍵だけを使う（読み書きの制限はデータベース側の行単位の制限で守る）
// supabase-js 一式ではなく、使う部品（ログイン・データ・画像置き場）だけを組み合わせて軽くしている
import { AuthClient } from "@supabase/auth-js";
import { PostgrestClient } from "@supabase/postgrest-js";
import { StorageClient } from "@supabase/storage-js";

export const SUPABASE_URL = "https://fxqowrieftxkxluybjwg.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_3Mg0UChai5T9VhtRVIlEwQ_vdzRuAGx";

const auth = new AuthClient({
  url: `${SUPABASE_URL}/auth/v1`,
  headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${PUBLISHABLE_KEY}` },
  storageKey: "sb-fxqowrieftxkxluybjwg-auth-token", // supabase-js と同じ名前（ログイン状態を引き継ぐ）
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: true,
  flowType: "pkce",
});

// データと画像の通信には、ログイン中ならその人の鍵を付ける。
// 鍵が無効（アカウント削除・期限切れで更新できない等）なら、ログアウトして閲覧者としてやり直す。
// そうしないと公開シートの読み込みまで止まってしまう
const authFetch = async (input, init = {}) => {
  const { data } = await auth.getSession();
  const token = data.session?.access_token;
  const send = (t) => {
    const headers = new Headers(init.headers);
    if (!headers.has("apikey")) headers.set("apikey", PUBLISHABLE_KEY);
    headers.set("Authorization", `Bearer ${t ?? PUBLISHABLE_KEY}`);
    return fetch(input, { ...init, headers });
  };
  const res = await send(token);
  if (token && res.status === 401) {
    await auth.signOut({ scope: "local" }).catch(() => {});
    return send(null);
  }
  return res;
};

const rest = new PostgrestClient(`${SUPABASE_URL}/rest/v1`, { headers: { apikey: PUBLISHABLE_KEY }, fetch: authFetch });

export const supabase = {
  auth,
  from: (table) => rest.from(table),
  rpc: (fn, args, opts) => rest.rpc(fn, args, opts),
  storage: new StorageClient(`${SUPABASE_URL}/storage/v1`, { apikey: PUBLISHABLE_KEY }, authFetch),
};

// サイトの起点URL（GitHub Pages ではリポジトリ名のフォルダの下になる）
export const siteUrl = (path = "") =>
  window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "") + path;
