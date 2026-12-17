// ログイン状態。画面のどこからでも同じ状態を見られるようにする
import { useEffect, useState } from "react";
import { supabase, siteUrl } from "./supabase";

let current = { ready: false, user: null };
const subs = new Set();
const emit = (user) => { current = { ready: true, user }; subs.forEach((f) => f(current)); };

supabase.auth.getSession().then(({ data }) => emit(data.session?.user ?? null));
supabase.auth.onAuthStateChange((_e, s) => emit(s?.user ?? null));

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
