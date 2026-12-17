/**
 * 一括インポート用の解析ユーティリティ。
 * ・一括形式: TFCS_CHARACTER_BUNDLE（sheets: TFCS_CHARACTER[]）
 * ・旧単体形式: TFCS_CHARACTER
 * 単体形式は tfcsExport.js のエクスポートをそのまま読み戻せる。
 */

import { BULK_FORMAT } from "./tfcsExport";

const SINGLE_FORMAT = "TFCS_CHARACTER";

// 保存時に取り除くメタ項目（エンティティ生成/更新で衝突するため）
const META_FIELDS = ["_sheetType", "id", "created_date", "updated_date", "created_by", "created_by_id"];

export const SHEET_TYPE_LABEL = { human: "PC", kaii: "界異" };

function isSingleSheet(obj) {
  return obj && obj.format === SINGLE_FORMAT && obj.data && typeof obj.data === "object";
}

function isBundle(obj) {
  return obj && obj.format === BULK_FORMAT && Array.isArray(obj.sheets);
}

/**
 * 単体エンベロープ → 取込エントリ
 * 戻り値: { sheetType, name, fields } | { error }
 */
function toEntry(envelope) {
  const data = envelope.data;
  const sheetType = data._sheetType === "kaii" ? "kaii" : "human";
  const name = (data.name ?? "").toString().trim();
  if (!name) return { error: "シート名が空です" };

  const tags = (data.tags ?? []).map((t) =>
    typeof t === "string" ? { name: t, source: "manual" } : t
  );

  return { sheetType, name, fields: { ...data, tags } };
}

/**
 * JSONテキストを解析する。
 * 戻り値: { ok: true, entries: Array<{sheetType,name,fields} | {error}> } | { ok: false, error }
 */
export function parseSheetJsonText(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text).trim());
  } catch {
    return { ok: false, error: "JSON形式が不正です" };
  }

  if (isBundle(parsed)) {
    const entries = parsed.sheets.map((sheet, i) => {
      if (!isSingleSheet(sheet)) return { error: `${i + 1}件目: 形式が不正です` };
      return toEntry(sheet);
    });
    return { ok: true, entries };
  }

  if (isSingleSheet(parsed)) {
    return { ok: true, entries: [toEntry(parsed)] };
  }

  return {
    ok: false,
    error: "対応するJSONフォーマットではありません（TFCS_CHARACTER または TFCS_CHARACTER_BUNDLE が必要です）",
  };
}

/**
 * 保存用ペイロードからメタ項目を取り除く。
 * owner_code / is_public / tags は呼び出し側で設定する。
 */
export function toSavePayload(fields) {
  const payload = { ...fields };
  META_FIELDS.forEach((k) => delete payload[k]);
  return payload;
}
