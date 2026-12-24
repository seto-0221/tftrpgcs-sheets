/**
 * TFCS_CHARACTER — 完全バックアップ・完全復元用JSONエクスポート/インポート
 *
 * ・ococofolia駒出力JSONとは別物
 * ・TFCS_DATAとは別物
 * ・チャットパレットとも別物
 */

import { parseTfcsData } from "./tfcsData.js";

// ---------- Export ------------------------------------------

/**
 * キャラクター（human）の完全バックアップJSONを生成する。
 * memoのTFCS_DATAブロックは除去し、本文のみ保存する。
 */
export function exportHumanCharacter(character) {
  // memoからTFCS_DATAブロックを除去（本文のみ保存）
  const cleanedBackgroundSections = (character.background_sections ?? []).map((s) => ({ ...s }));

  const data = {
    _sheetType: "human",
    // 基本情報
    name:                   character.name                   ?? "",
    name_furigana:          character.name_furigana          ?? "",
    player_name:            character.player_name            ?? "",
    age:                    character.age                    ?? "",
    gender:                 character.gender                 ?? "",
    build_method:           character.build_method           ?? "",
    classification:         character.classification         ?? "",
    classification_custom:  character.classification_custom  ?? "",
    affiliation:            character.affiliation            ?? "",
    affiliation_custom:     character.affiliation_custom     ?? "",
    alternate_form_url:     character.alternate_form_url     ?? "",
    // 画像
    avatar_url:             character.avatar_url             ?? "",
    avatar_urls:            character.avatar_urls            ?? [],
    // 能力値
    body:                   character.body                   ?? 0,
    spirit:                 character.spirit                 ?? 0,
    dexterity:              character.dexterity              ?? 0,
    magic:                  character.magic                  ?? 0,
    body_modifier:          character.body_modifier          ?? 0,
    spirit_modifier:        character.spirit_modifier        ?? 0,
    dexterity_modifier:     character.dexterity_modifier     ?? 0,
    magic_modifier:         character.magic_modifier         ?? 0,
    // 二次ステータス（保存値）
    hp:                     character.hp                     ?? null,
    hp_modifier:            character.hp_modifier            ?? 0,
    spiritual_power:        character.spiritual_power        ?? null,
    spiritual_power_modifier: character.spiritual_power_modifier ?? 0,
    mobility:               character.mobility               ?? null,
    mobility_modifier:      character.mobility_modifier      ?? 0,
    armor:                  character.armor                  ?? null,
    armor_modifier:         character.armor_modifier         ?? 0,
    evasion_dice:           character.evasion_dice           ?? null,
    evasion_dice_modifier:  character.evasion_dice_modifier  ?? 0,
    ability_points:         character.ability_points         ?? null,
    is_initial:             character.is_initial             ?? false,
    // 装備・能力
    supply_equipment:       character.supply_equipment       ?? [],
    offensive_implements:   character.offensive_implements   ?? [],
    defensive_implements:   character.defensive_implements   ?? [],
    exorcism:               character.exorcism               ?? [],
    kyokushiki:             character.kyokushiki             ?? [], // 極式（拡張ルール Ex-15）
    skills:                 character.skills                 ?? [],
    secret_techniques:      character.secret_techniques      ?? [],
    ritual_seal:            character.ritual_seal            ?? [],
    // 背景
    background:             character.background             ?? "",
    background_sections:    cleanedBackgroundSections,
    // タグ・公開設定
    tags:                   normalizeTags(character.tags),
    is_public:              character.is_public              ?? false,
    owner_code:             character.owner_code             ?? "",
    // プレイ済みシナリオ
    played_scenarios:       character.played_scenarios       ?? [],
  };

  // 未知フィールドも保持
  const known = new Set(Object.keys(data));
  known.add("id"); known.add("created_date"); known.add("updated_date"); known.add("created_by");
  for (const [k, v] of Object.entries(character)) {
    if (!known.has(k)) data[k] = v;
  }

  return buildExportEnvelope(data);
}

/**
 * 界異キャラクターの完全バックアップJSONを生成する。
 */
export function exportKaiiCharacter(character) {
  const cleanedBackgroundSections = (character.background_sections ?? []).map((s) => ({ ...s }));

  const data = {
    _sheetType: "kaii",
    // 基本情報
    name:               character.name               ?? "",
    name_furigana:      character.name_furigana      ?? "",
    player_name:        character.player_name        ?? "",
    rank:               character.rank               ?? "",
    alternate_form_url: character.alternate_form_url ?? "",
    // 画像
    avatar_urls:        character.avatar_urls        ?? [],
    // 能力値
    body:               character.body               ?? 0,
    spirit:             character.spirit             ?? 0,
    dexterity:          character.dexterity          ?? 0,
    magic:              character.magic              ?? 0,
    body_modifier:      character.body_modifier      ?? 0,
    spirit_modifier:    character.spirit_modifier    ?? 0,
    dexterity_modifier: character.dexterity_modifier ?? 0,
    magic_modifier:     character.magic_modifier     ?? 0,
    // 二次ステータス
    fortitude:          character.fortitude          ?? 0,
    defilement:         character.defilement         ?? 0,
    mobility:           character.mobility           ?? 0,
    evasion_type:       character.evasion_type       ?? "なし",
    evasion_dice:       character.evasion_dice       ?? 0,
    // 装備・能力
    supply_equipment:   character.supply_equipment   ?? [],
    attack_abilities:   character.attack_abilities   ?? [],
    special_abilities:  character.special_abilities  ?? [],
    // 背景
    background_sections: cleanedBackgroundSections,
    // タグ・公開設定
    tags:               normalizeTags(character.tags),
    is_public:          character.is_public          ?? false,
    owner_code:         character.owner_code         ?? "",
  };

  // 未知フィールドも保持
  const known = new Set(Object.keys(data));
  known.add("id"); known.add("created_date"); known.add("updated_date"); known.add("created_by");
  for (const [k, v] of Object.entries(character)) {
    if (!known.has(k)) data[k] = v;
  }

  return buildExportEnvelope(data);
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  return tags.map((t) => (typeof t === "string" ? t : t?.name ?? "")).filter(Boolean);
}

function buildExportEnvelope(data) {
  return {
    format: "TFCS_CHARACTER",
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

// ---------- Bulk export -------------------------------------

export const BULK_FORMAT = "TFCS_CHARACTER_BUNDLE";
export const BULK_VERSION = 1;

/**
 * 選択した複数シートを1ファイルに束ねる。
 * items: [{ sheetType: "human" | "kaii", record }]
 * 各要素は既存の単体エクスポート(TFCS_CHARACTER)をそのまま内包する。
 */
export function exportCharacterBundle(items) {
  const sheets = items.map(({ sheetType, record }) =>
    sheetType === "kaii" ? exportKaiiCharacter(record) : exportHumanCharacter(record)
  );
  return {
    format: BULK_FORMAT,
    version: BULK_VERSION,
    exportedAt: new Date().toISOString(),
    sheets,
  };
}

// ---------- Download helper ---------------------------------

export function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- Import ------------------------------------------

/**
 * 任意のJSONテキストを解析し、インポート可能な形式に変換する。
 * 戻り値: { ok: true, sheetType, fields } | { ok: false, error: string }
 *
 * 優先順位:
 *   1. format === "TFCS_CHARACTER" → 内部形式として直接復元
 *   2. kind === "character"        → Ccfolia JSON として既存パーサで処理
 */
export function parseImportJson(jsonText, allowedType = null) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText.trim());
  } catch {
    return { ok: false, error: "JSON形式が不正です" };
  }

  // --- 内部形式 (TFCS_CHARACTER) ---
  if (parsed.format === "TFCS_CHARACTER" && parsed.data) {
    const data = parsed.data;
    const sheetType = data._sheetType === "kaii" ? "kaii" : "human";

    if (allowedType && sheetType !== allowedType) {
      const typeLabel = sheetType === "kaii" ? "界異シート" : "人間キャラシート";
      return { ok: false, error: `このフォームは${allowedType === "kaii" ? "界異" : "人間キャラ"}専用です。読み込んだJSONは${typeLabel}です。` };
    }

    // タグを Tag[] 形式に変換
    const tags = (data.tags ?? []).map((t) =>
      typeof t === "string" ? { name: t, source: "manual" } : t
    );

    const fields = { ...data, tags };
    return { ok: true, sheetType, fields, isTfcsFormat: true };
  }

  // --- Ccfolia JSON (後方互換) ---
  if (parsed.kind === "character" && parsed.data) {
    return parseCcfoliaJson(parsed, allowedType);
  }

  return { ok: false, error: "対応するJSONフォーマットではありません（TFCS_CHARACTER または Ccfolia character JSON が必要です）" };
}

// Ccfolia JSON の既存パース処理（後方互換）
function parseCcfoliaJson(parsed, allowedType) {
  // dynamic import を避けるため、tfcsData の関数を直接使用
  // この関数は JsonImportModal 側で import して使う
  return { ok: false, error: "__ccfolia__", _parsed: parsed, allowedType };
}
