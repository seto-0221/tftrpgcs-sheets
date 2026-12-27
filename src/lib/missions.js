import { supabase } from "@/lib/supabase";

// 任務依頼票。読み書きの決まりはデータベース側（RLS と関数）にある
export const STATUS = {
  open: { n: "募集中", d: "参加申請を受け付けています" },
  closed: { n: "締切", d: "募集を締め切りました" },
  done: { n: "完了", d: "任務は完了しました" },
  cancelled: { n: "中止", d: "任務は中止されました" },
};
export const APP_STATUS = { pending: "返事待ち", approved: "承認", rejected: "不承認", withdrawn: "取り下げ" };
export const MISSION_FIELDS = ["title", "gm_name", "scenario_name", "summary", "schedule", "session_date", "slots", "conditions", "contact_url", "reward_budget", "reward_leisure", "status", "image_url", "scenario_url"];

const err = (e) => {
  const m = e?.message || "";
  if (/募集中の任務は|返事待ちの申請は|募集人数に達して|この申請は操作できません/.test(m)) return new Error(m.replace(/^.*?(募集|返事|この申請)/, "$1"));
  if (/duplicate key|unique/.test(m)) return new Error("このシートはもう申請しています");
  if (/row-level security|violates/.test(m)) return new Error("この操作はできません（募集が終わっているか、ログインが切れています）");
  return new Error("うまくいきませんでした。時間をおいてもう一度試してください");
};
const run = async (p) => { const { data, error } = await p; if (error) throw err(error); return data; };

export async function listMissions() {
  const [ms, cs] = await Promise.all([
    run(supabase.from("missions").select("*").order("created_at", { ascending: false }).limit(300)),
    run(supabase.rpc("mission_counts")),
  ]);
  const c = new Map((cs || []).map((x) => [x.mission_id, x]));
  return ms.map((m) => ({ ...m, approved: c.get(m.id)?.approved ?? 0, pending: c.get(m.id)?.pending ?? 0 }));
}
export async function getMission(id) {
  const rows = await run(supabase.from("missions").select("*").eq("id", id).limit(1));
  return rows[0] || null;
}
const clean = (m) => {
  const o = {};
  for (const k of MISSION_FIELDS) {
    let v = m[k];
    if (typeof v === "string") v = v.trim();
    if (v === "" || v === undefined) v = null;
    if (["slots", "reward_budget", "reward_leisure"].includes(k) && v !== null) v = Number(v);
    o[k] = v;
  }
  o.status = o.status || "open";
  return o;
};
export const createMission = async (m) => (await run(supabase.from("missions").insert(clean(m)).select("id")))[0].id;
export const updateMission = (id, m) => run(supabase.from("missions").update(clean(m)).eq("id", id));
export const setMissionStatus = (id, status) => run(supabase.from("missions").update({ status }).eq("id", id));
export const deleteMission = (id) => run(supabase.from("missions").delete().eq("id", id));
export const membersOf = (id) => run(supabase.rpc("mission_members", { mid: id }));
// 自分が読める申請（自分の申請と、自分がGMの任務への申請）
export const applicationsOf = (id) => run(supabase.rpc("mission_applications_view", { mid: id }));
export const myApplications = (uid) => run(supabase.from("mission_applications").select("mission_id,status").eq("applicant_id", uid));
export const apply = (missionId, sheetId, message) => run(supabase.from("mission_applications").insert({ mission_id: missionId, sheet_id: sheetId, message: (message || "").trim() || null }));
export const decide = (appId, decision) => run(supabase.rpc("decide_application", { app_id: appId, decision }));
export const withdraw = (appId) => run(supabase.rpc("withdraw_application", { app_id: appId }));
