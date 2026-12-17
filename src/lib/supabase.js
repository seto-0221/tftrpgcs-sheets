// Supabase への接続。公開してよい鍵だけを使う（読み書きの制限はデータベース側の行単位の制限で守る）
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://fxqowrieftxkxluybjwg.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_3Mg0UChai5T9VhtRVIlEwQ_vdzRuAGx";

export const supabase = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
});

// サイトの起点URL（GitHub Pages ではリポジトリ名のフォルダの下になる）
export const siteUrl = (path = "") =>
  window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "") + path;
