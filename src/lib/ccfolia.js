// ============================================================
// cocofolia pawn generation — phase 1
// ============================================================

// ---------- CommandUnit type (JSDoc for IDE support) --------
/**
 * @typedef {{ id: string, label: string, text: string, scope: "human"|"kaii"|"both", source: "preset"|"custom" }} CommandUnit
 */

// ---------- Basic command strings ---------------------------
export const BASIC_COMMANDS = {
  bodyCheck:     "({体}+{体+})b6=>4  //【体】判定",
  spiritCheck:   "({霊}+{霊+})b6=>4  //【霊】判定",
  skillCheck:    "({巧}+{巧+})b6=>4  //【巧】判定",
  spell:         "({霊}+{術})b6=>4  //術発動判定",
  evade:         "b6=>4  //回避判定",
  hpView:        "C({体力})  //残り体力表示",
  mpView:        "C({霊力})  //残り霊力表示",
  intensityView: "C({強度})  //残り強度表示",
};

// ---------- Preset command units ----------------------------
/** @type {CommandUnit[]} */
export const presetCommandUnits = [
  {
    id: "smallMelee",
    label: "小型近接祭具",
    text: [
      "◆小型近接祭具◆",
      "({巧}+{巧+})b6=>4  //近接攻撃",
      "({巧}+{巧+})b6=>4  //精密攻撃",
      "b6=>4  //連続攻撃",
      "",
      "1d6+1  //連撃ダメージ",
      "1d6  //精密攻撃ダメージ",
      "1d6+({巧}/2U)  //精密攻撃ダメージ",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
  {
    id: "mediumMelee",
    label: "中型近接祭具",
    text: [
      "◆中型近接祭具◆",
      "({体}+{体+})b6=>4  //近接攻撃",
      "({巧}+{巧+})b6=>4  //近接攻撃",
      "({巧}+{巧+})b6=>4  //精密攻撃",
      "({体}+{体+})b6=>5  //強攻撃",
      "",
      "1d6  //精密攻撃ダメージ",
      "1d6+({巧}/2U)  //精密攻撃ダメージ",
      "2d6  //強攻撃ダメージ",
      "2d6+({体}+{体+})  //強攻撃ダメージ",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
  {
    id: "largeMelee",
    label: "大型近接祭具",
    text: [
      "◆大型近接祭具◆",
      "({体}+{体+})b6=>4  //近接攻撃",
      "({体}+{体+})b6=>5  //強攻撃",
      "(({体}+{体+})/2U)b6=>5  //全力攻撃",
      "",
      "2d6  //強攻撃ダメージ",
      "2d6+({体}+{体+})  //強攻撃ダメージ",
      "3d6  //全力攻撃ダメージ",
      "3d6+(({体}+{体+})*2)  //全力攻撃ダメージ",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
  {
    id: "spiritMelee",
    label: "霊的近接祭具",
    text: [
      "◆霊的近接祭具◆",
      "({霊}+{霊+})b6=>4  //近接攻撃",
      "",
      "1d6  //霊的ダメージ",
      "1d6+3  //霊的ダメージ",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
  {
    id: "smallRanged",
    label: "小型遠隔祭具",
    text: [
      "◆小型遠隔祭具◆",
      "({巧}+{巧+})b6=>4  //遠隔攻撃",
      "b6=>4  //連続攻撃",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
  {
    id: "mediumRanged",
    label: "中型遠隔祭具",
    text: [
      "◆中型遠隔祭具◆",
      "({巧}+{巧+})b6=>4  //遠隔攻撃",
      "",
      "1d6  //連射ダメージ",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
  {
    id: "largeRanged",
    label: "大型遠隔祭具",
    text: [
      "◆大型遠隔祭具◆",
      "({巧}+{巧+})b6=>4  //遠隔攻撃",
      "({巧}+{巧+})b6=>6  //狙撃",
      "",
      "2d6  //狙撃ダメージ",
      "2d6+{巧}  //狙撃ダメージ",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
  {
    id: "spiritRanged",
    label: "霊的遠隔祭具",
    text: [
      "◆霊的遠隔祭具◆",
      "({霊}+{霊+})b6=>4  //遠隔攻撃",
      "",
      "1d3  //霊的ダメージ",
      "1d3+3  //霊的ダメージ",
    ].join("\n"),
    scope: "both",
    source: "preset",
  },
];

// Phase 2: populate with user-created units
export const customCommandUnits = [];

// ---------- Helpers -----------------------------------------

/**
 * Returns all available command units (preset + custom) filtered by scope.
 * To add custom units in phase 2, push into customCommandUnits before calling.
 */
export function getAvailableCommandUnits(sheetType) {
  return [...presetCommandUnits, ...customCommandUnits].filter(
    (u) => u.scope === "both" || u.scope === sheetType
  );
}

/**
 * Default command selection state based on character data.
 */
export function getDefaultCommandSelection(character, sheetType) {
  const isKaii = sheetType === "kaii";
  const hasEvade = isKaii ? character.evasion_type === "あり" : true;
  // 術発動判定: magic > 0 の場合のみ初期ON（human は exorcism があることも考慮）
  const hasSpell = isKaii
    ? (character.magic ?? 0) > 0
    : Array.isArray(character.exorcism) && character.exorcism.length > 0;

  return {
    basic: {
      bodyCheck:     character.body != null,
      spiritCheck:   character.spirit != null,
      skillCheck:    character.dexterity != null,
      spell:         hasSpell,
      evade:         hasEvade && character.evasion_dice != null,
      hpView:        !isKaii && character.hp != null,
      mpView:        !isKaii && character.spiritual_power != null,
      intensityView: isKaii && character.fortitude != null,
    },
    units: [],
    customText: "",
  };
}

// ---------- Helpers: supply normalization -------------------

// 基本の支給装備3つ。教派連合会では 護符・葬杭・秘徴写本 に置き換わる（Ex-9-2-2）
const BASIC_SLOTS = [["形代", "護符", 7], ["祓串", "葬杭", 7], ["注連鋼縄", "秘徴写本", 21]];
const FIXED_SUPPLY_NAMES = BASIC_SLOTS.flatMap(([a, b]) => [a, b]);
// その枠の名前は分類で決め、個数はどちらの名前で書かれていても拾う
const slotOf = (supplies, [base, alt, qty], church) => {
  const hit = supplies.find((s) => s.normalizedName === base) || supplies.find((s) => s.normalizedName === alt);
  // 教派連合会なら、シートに「形代」などと書いてあっても護符・葬杭・秘徴写本として出す
  const label = church ? alt : base;
  return hit ? { label, value: hit.quantity, max: hit.quantity } : { label, value: qty, max: qty };
};

function normalizeSupplies(character) {
  return (character.supply_equipment ?? [])
    .filter((item) => item.name && item.name.trim() !== "")
    .map((item) => ({
      ...item,
      normalizedName: item.name.trim(),
      quantity: item.quantity ?? 0,
    }));
}

function getSupplyQty(supplies, name, defaultQty) {
  const found = supplies.find((s) => s.normalizedName === name);
  return found ? found.quantity : defaultQty;
}

// ---------- Status builders ---------------------------------

// Compute secondary stats the same way AbilityScores.jsx does
function calcHumanSecondary(character) {
  const bodyTotal = (character.body || 0) + (character.body_modifier || 0);
  const spiritTotal = (character.spirit || 0) + (character.spirit_modifier || 0);
  const dexterityTotal = (character.dexterity || 0) + (character.dexterity_modifier || 0);
  return {
    hp:              bodyTotal + (character.hp_modifier || 0),
    spiritual_power: spiritTotal + (character.spiritual_power_modifier || 0),
    mobility:        Math.max(2, Math.ceil(Math.max(bodyTotal, dexterityTotal) / 2)) + (character.mobility_modifier || 0),
    armor:           (character.armor_modifier || 0),
    evasion_dice:    Math.max(bodyTotal, spiritTotal, dexterityTotal) + (character.evasion_dice_modifier || 0),
  };
}

export function buildHumanStatus(character) {
  const supplies = normalizeSupplies(character);
  const sec = calcHumanSecondary(character);

  const church = character.classification === "教派連合会";

  const fixed = [
    { label: "体力",      value: sec.hp,           max: sec.hp           },
    { label: "霊力",      value: sec.spiritual_power, max: sec.spiritual_power },
    { label: "回避ダイス", value: sec.evasion_dice, max: sec.evasion_dice },
    ...BASIC_SLOTS.map((slot) => slotOf(supplies, slot, church)),
  ];

  const extra = supplies
    .filter((s) => !FIXED_SUPPLY_NAMES.includes(s.normalizedName))
    .map((s) => ({ label: s.normalizedName, value: s.quantity, max: s.quantity }));

  return [...fixed, ...extra];
}

export function buildKaiiStatus(character) {
  const supplies = normalizeSupplies(character);
  const hasEvade = character.evasion_type === "あり";

  const fortitude = character.fortitude ?? 0;
  const fixed = [
    { label: "強度", value: fortitude, max: fortitude },
  ];

  if (hasEvade) {
    fixed.push({ label: "回避ダイス", value: character.evasion_dice ?? 0, max: character.evasion_dice ?? 0 });
  }

  // 形代・祓串・注連鋼縄は支給装備にある場合のみ追加（順序を仕様に合わせる）
  for (const name of FIXED_SUPPLY_NAMES) {
    const found = supplies.find((s) => s.normalizedName === name);
    if (found) {
      fixed.push({ label: name, value: found.quantity, max: found.quantity });
    }
  }

  const extra = supplies
    .filter((s) => !FIXED_SUPPLY_NAMES.includes(s.normalizedName))
    .map((s) => ({ label: s.normalizedName, value: s.quantity, max: s.quantity }));

  return [...fixed, ...extra];
}

export function buildStatus(character, sheetType) {
  return sheetType === "kaii"
    ? buildKaiiStatus(character)
    : buildHumanStatus(character);
}

// ---------- Params builders ---------------------------------
// Field mapping (existing entity schema):
//   body / spirit / dexterity / magic
//   body_modifier / spirit_modifier / dexterity_modifier / magic_modifier
//   armor / mobility / defilement

export function buildHumanParams(character) {
  const sec = calcHumanSecondary(character);
  return [
    { label: "体",    value: String(character.body               ?? 0) },
    { label: "霊",    value: String(character.spirit             ?? 0) },
    { label: "巧",    value: String(character.dexterity          ?? 0) },
    { label: "術",    value: String(character.magic              ?? 0) },
    { label: "体+",   value: String(character.body_modifier      ?? 0) },
    { label: "霊+",   value: String(character.spirit_modifier    ?? 0) },
    { label: "巧+",   value: String(character.dexterity_modifier ?? 0) },
    { label: "術+",   value: String(character.magic_modifier     ?? 0) },
    { label: "装甲",  value: String(sec.armor)                         },
    { label: "機動力", value: String(sec.mobility)                     },
  ];
}

export function buildKaiiParams(character) {
  return [
    { label: "体",    value: String(character.body               ?? 0) },
    { label: "霊",    value: String(character.spirit             ?? 0) },
    { label: "巧",    value: String(character.dexterity          ?? 0) },
    { label: "術",    value: String(character.magic              ?? 0) },
    { label: "体+",   value: String(character.body_modifier      ?? 0) },
    { label: "霊+",   value: String(character.spirit_modifier    ?? 0) },
    { label: "巧+",   value: String(character.dexterity_modifier ?? 0) },
    { label: "術+",   value: String(character.magic_modifier     ?? 0) },
    { label: "穢装",  value: String(character.defilement         ?? 0) },
    { label: "機動力", value: String(character.mobility          ?? 0) },
  ];
}

export function buildParams(character, sheetType) {
  return sheetType === "kaii"
    ? buildKaiiParams(character)
    : buildHumanParams(character);
}

// ---------- Commands builder --------------------------------

/**
 * @param {"human"|"kaii"} sheetType
 * @param {{ basic: Object, units: string[] }} selected
 * @param {string} customText
 * @param {Object} character
 * @param {CommandUnit[]} units  — result of getAvailableCommandUnits()
 */
export function buildCommands(sheetType, selected, customText, character, units) {
  const isKaii = sheetType === "kaii";
  const hasEvade = isKaii ? character.evasion_type === "あり" : true;

  const lines = [];

  // ◆能力値を使った判定◆
  const judgmentLines = [];
  if (selected.basic.bodyCheck)   judgmentLines.push(BASIC_COMMANDS.bodyCheck);
  if (selected.basic.spiritCheck) judgmentLines.push(BASIC_COMMANDS.spiritCheck);
  if (selected.basic.skillCheck)  judgmentLines.push(BASIC_COMMANDS.skillCheck);
  if (selected.basic.spell)       judgmentLines.push(BASIC_COMMANDS.spell);
  if (hasEvade && selected.basic.evade) judgmentLines.push(BASIC_COMMANDS.evade);

  if (judgmentLines.length > 0) {
    lines.push("◆能力値を使った判定◆");
    lines.push(...judgmentLines);
  }

  // ◆リソース表示◆
  const resourceLines = [];
  if (!isKaii && selected.basic.hpView) resourceLines.push(BASIC_COMMANDS.hpView);
  if (!isKaii && selected.basic.mpView) resourceLines.push(BASIC_COMMANDS.mpView);
  if (isKaii && selected.basic.intensityView) resourceLines.push(BASIC_COMMANDS.intensityView);

  if (resourceLines.length > 0) {
    lines.push("");
    lines.push("◆リソース表示◆");
    lines.push(...resourceLines);
  }

  // selected weapon/attack units
  selected.units.forEach((id) => {
    const unit = units.find((u) => u.id === id);
    if (!unit) return;
    lines.push("");
    lines.push(unit.text);
  });

  // 霊剣（Ex-16）：人物シートで霊剣を選んでいれば、その攻撃を足す
  if (!isKaii) {
    const rk = character.__reiken || reikenOf(character.reiken_id);
    if (rk && canReiken(character)) { lines.push(""); lines.push(...reikenCommands(rk)); }
  }

  // custom text
  if (customText && customText.trim()) {
    lines.push("");
    lines.push("◆追加コマンド◆");
    lines.push(customText.trim());
  }

  return lines.join("\n");
}

// ---------- Main export functions ---------------------------

import { encodeTfcsMemo } from "./tfcsData.js";
import { reikenOf, reikenCommands, canReiken } from "./reiken";

export function toCcfoliaCharacter(character, sheetType, selected, customText, memoText) {
  const units = getAvailableCommandUnits(sheetType);

  // Collect tags from character
  const tagStrings = (character.tags ?? []).map((t) =>
    typeof t === "string" ? t : t?.name ?? ""
  ).filter(Boolean);

  // Build memo with TFCS_DATA block embedded
  const tfcsType = sheetType === "kaii" ? "KAII" : "HUMAN";
  const encodedMemo = encodeTfcsMemo(memoText ?? "", {
    type: tfcsType,
    tags: tagStrings,
    link: window.location.href,
  });

  return {
    kind: "character",
    data: {
      name:        character.name?.trim() || "名称未設定",
      memo:        encodedMemo,
      initiative:  0,
      externalUrl: window.location.href,
      status:      buildStatus(character, sheetType),
      params:      buildParams(character, sheetType),
      commands:    buildCommands(sheetType, selected, customText, character, units),
      color:       "#9E9E9E",
      secret:      false,
      invisible:   false,
      hideStatus:  false,
    },
  };
}

export async function copyCcfoliaPawn(character, sheetType, selected, customText, memoText) {
  const json = JSON.stringify(toCcfoliaCharacter(character, sheetType, selected, customText, memoText));
  await navigator.clipboard.writeText(json);
}
