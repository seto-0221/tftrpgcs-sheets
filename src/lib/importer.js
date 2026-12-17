// 人物照会DB v2：取り込み（サイトのJSON・一括JSON・ココフォリアのコマ）
import { createSheet, updateSheet } from "@/lib/sheets";
import { parseSheetJsonText, toSavePayload } from "@/lib/bulkSheets";
import { parseTfcsData, resolveSheetType, parseHumanFromCcfolia, parseKaiiFromCcfolia } from "@/lib/tfcsData";
import { mergeTags, tagsToStrings, normalizeTags } from "@/lib/tagUtils";
import { AFFILIATION_MAP, deriveHuman } from "@/lib/calc";
import { splitSections, loadNote, saveNote } from "@/lib/privateNotes";

const PLACEHOLDER = "（ここにキャラクターの設定やメモを記入）";

// ココフォリアのコマ1体 → 取り込みエントリ
function fromCcfolia(cc) {
  const tfcs = parseTfcsData(cc.memo ?? "");
  const sheetType = resolveSheetType(tfcs.type, cc.status ?? [], cc.params ?? []);
  if (!sheetType) return { error: "人物か界異かを判定できませんでした（体力・強度などの欄が見つかりません）" };
  // 古いコマはメモの別形態リンクに自分のシートURLが入っていることがあるので外す
  const link = tfcs.link && tfcs.link !== cc.externalUrl ? tfcs.link : "";
  const fields = (sheetType === "kaii" ? parseKaiiFromCcfolia : parseHumanFromCcfolia)(cc, { ...tfcs, link });
  const body = (tfcs.body || "").trim();
  fields.background_sections = [{ content: body === PLACEHOLDER ? "" : body, is_public: true }];
  if (sheetType === "human") {
    // タグから分類・所属先を推定する
    const names = tagsToStrings(fields.tags);
    const cls = Object.keys(AFFILIATION_MAP).find((c) => names.includes(c));
    if (cls) {
      fields.classification = cls;
      const aff = AFFILIATION_MAP[cls].find((a) => names.includes(a));
      if (aff) fields.affiliation = aff;
    }
  }
  const name = (fields.name || "").trim();
  if (!name) return { error: "コマの名前が空です" };
  return { sheetType, name, fields, source: "ココフォリアのコマ" };
}

/** テキスト（JSON）を読み、取り込みエントリの配列にする */
export function parseAny(text) {
  let parsed;
  try { parsed = JSON.parse(String(text).trim()); } catch { return [{ error: "JSONとして読めませんでした。コピーし直してください" }]; }
  if (parsed?.kind === "character" && parsed.data) return [fromCcfolia(parsed.data)];
  const res = parseSheetJsonText(text);
  if (!res.ok) return [{ error: "このサイトのJSONでも、ココフォリアのコマでもないようです" }];
  return res.entries.map((e) => (e.error ? e : { ...e, source: "サイトのJSON" }));
}

/** 1件を保存する。非公開の背景欄は private_notes に分ける */
export async function saveEntry(row, existing) {
  const t = row.sheetType;
  const f = row.fields;
  const payload = toSavePayload(f);
  payload.tags = tagsToStrings(mergeTags(normalizeTags(f.tags), f, t));
  if (t === "human") Object.assign(payload, deriveHuman(f), { is_initial: false });
  const secs = (f.background_sections || []).map((s) => ({ content: s.content || "", is_public: s.is_public !== false }));
  const { publicSections, privateTexts } = splitSections(secs);
  payload.background_sections = publicSections;
  if (row.action === "update" && row.target) {
    const cur = existing.find((x) => x.r.id === row.target);
    await updateSheet(t, row.target, { ...payload, is_public: !!cur?.r.is_public });
    await saveNote(t, row.target, await loadNote(t, row.target), privateTexts);
    return row.target;
  }
  const c = await createSheet(t, { ...payload, is_public: false });
  await saveNote(t, c.r.id, null, privateTexts);
  return c.r.id;
}
