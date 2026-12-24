// 人物シートの副能力値（現行の編集画面と同じ計算）
export const AFFILIATION_MAP = {
  "神祇部": ["境界対策課", "結界管理課", "祭具開発課"],
  "神宮本社": ["陰陽寮", "八雲大社", "神宮大工衆"],
  "呪詛犯罪者": ["呪殺師", "呪与師", "屍術師"],
  "魔術師": ["魔女", "原始儀術者", "蔵書家"],
  "教派連合会": ["騎士修道会", "儀術査問部", "秘徴典拝部"],
  "峡人": ["異植者", "渾血", "来訪者"],
  "その他": [],
};
export const BUILD_METHODS = ["ランダムビルド方式", "スクラッチビルド方式", "上級フルスクラッチビルド方式"];

export function deriveHuman(d) {
  const body = (d.body || 0) + (d.body_modifier || 0);
  const spirit = (d.spirit || 0) + (d.spirit_modifier || 0);
  const dex = (d.dexterity || 0) + (d.dexterity_modifier || 0);
  let hp = body;
  let spiritual_power = spirit;
  let mobility = Math.max(2, Math.ceil(Math.max(body, dex) / 2));
  let evasion_dice = Math.max(body, spirit, dex);
  if (d.classification === "神宮本社") {
    hp = Math.max(1, hp - 1); mobility = Math.max(2, mobility - 1); spiritual_power += 2;
  } else if (d.classification === "魔術師") {
    hp = Math.max(1, hp - 1); evasion_dice = Math.max(0, evasion_dice - 1); spiritual_power += 2;
  } else if (d.classification === "峡人") {
    // 峡人は所属先ごとに補正が違う（Ex-11-3／Ex-11-4／Ex-11-5 のPC作成オプション）。所属先が決まるまでは補正なし
    if (d.affiliation === "異植者") { spiritual_power = Math.max(1, spiritual_power - 1); hp += 1; }
    else if (d.affiliation === "渾血") { spiritual_power = Math.max(1, spiritual_power - 1); mobility += 1; }
    else if (d.affiliation === "来訪者") { spiritual_power += 2; hp = Math.max(1, hp - 1); }
  }
  return { hp, spiritual_power, mobility, evasion_dice };
}

// 合計点（術は2倍で数える）
export const abilityTotal = (d) => (d.body || 0) + (d.spirit || 0) + (d.dexterity || 0) + (d.magic || 0) * 2;
export const roll = () => Math.floor(Math.random() * 6) + 1;
