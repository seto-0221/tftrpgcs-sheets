// プレイ済みシナリオ（旧サイトと同じ項目：scenario_name, session_date, gm_name, participant_players, earned_budget, earned_leisure, notes）
export const blankScenario = () => ({ scenario_name: "", session_date: "", gm_name: "", participant_players: [], earned_budget: 0, earned_leisure: 0, notes: "" });

// 日付はその人の暦の日として扱う（旧サイトは日本時間の0時をISO形式で保存していた）
export const toDateInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const fromDateInput = (v) => (v ? new Date(`${v}T00:00:00`).toISOString() : "");
export const showDate = (iso) => toDateInput(iso).replaceAll("-", ".");

export const totals = (list) => (list || []).reduce(
  (a, s) => ({ budget: a.budget + (Number(s.earned_budget) || 0), leisure: a.leisure + (Number(s.earned_leisure) || 0) }),
  { budget: 0, leisure: 0 },
);
