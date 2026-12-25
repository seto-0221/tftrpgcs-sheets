// 任務歴の同行者：任務記録ごとに allies: [シートのid] を持つ。相手のシートには「同行記録」として逆向きに出す
// 相手の持ち主は、シートごとに隠せる（自分のシートの hidden_allies に、隠したいシートの id を入れる）
export const alliesOf = (s) => (Array.isArray(s?.allies) ? s.allies.filter(Boolean) : []);

// id のシートを同行者に入れている任務記録を、見られる範囲（他人のシートは view）から集める
export function backlinksTo(items, id) {
  const out = [];
  for (const x of items || []) {
    const r = x.view || x.r;
    if (!r || r.id === id) continue;
    for (const s of Array.isArray(r.played_scenarios) ? r.played_scenarios : []) {
      if (alliesOf(s).includes(id)) out.push({ x: { ...x, r }, s });
    }
  }
  return out.sort((a, b) => new Date(b.s.session_date || 0) - new Date(a.s.session_date || 0));
}
