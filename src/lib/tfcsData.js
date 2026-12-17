// ============================================================
// TFCS_DATA — memo field embed/parse utilities
// ============================================================

const SEPARATOR = "—TFCS_DATA—";

// ---------- Parse -----------------------------------------------

/**
 * Parse the TFCS_DATA block from a memo string.
 * Returns { body: string, type: string|null, tags: string[], link: string|null }
 */
export function parseTfcsData(memo = "") {
  const sepIdx = memo.indexOf(SEPARATOR);

  const body = sepIdx >= 0 ? memo.slice(0, sepIdx).trimEnd() : memo;
  const block = sepIdx >= 0 ? memo.slice(sepIdx + SEPARATOR.length) : "";

  let type = null;
  let tags = [];
  let link = null;

  if (block) {
    // TYPE
    const typeMatch = block.match(/\[TFCS_TYPE:([^\]]+)\]/);
    if (typeMatch) type = typeMatch[1].trim();

    // TAGS
    const tagsMatch = block.match(/\[TFCS_TAGS:([^\]]*)\]/);
    if (tagsMatch) {
      tags = tagsMatch[1]
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      // deduplicate
      tags = [...new Set(tags)];
    }

    // LINK
    const linkMatch = block.match(/\[TFCS_LINK:([^\]]+)\]/);
    if (linkMatch) link = linkMatch[1].trim();
  }

  // Fallback TYPE detection from status labels (for old data without explicit type)
  if (!type && block) {
    // already parsed above — if still null, leave null
  }

  return { body, type, tags, link };
}

/**
 * Determine sheet type from TFCS type string + status/params fallback.
 * @param {string|null} parsedType - from parseTfcsData
 * @param {Array} status - ccfolia status array
 * @param {Array} params - ccfolia params array
 * @returns {"human"|"kaii"|null}
 */
export function resolveSheetType(parsedType, status = [], params = []) {
  if (parsedType) {
    return parsedType.toUpperCase() === "KAII" ? "kaii" : "human";
  }
  // Fallback: check status/params labels
  const statusLabels = status.map((s) => s.label ?? "");
  const paramLabels  = params.map((p) => p.label ?? "");
  if (statusLabels.includes("強度") || paramLabels.includes("穢装")) return "kaii";
  if (statusLabels.includes("体力") || statusLabels.includes("霊力") || paramLabels.includes("術")) return "human";
  return null;
}

// ---------- Label-based mapping helpers -------------------------

function getStatusVal(status, label, fallback = 0) {
  const found = status.find((s) => s.label === label);
  return found ? (Number(found.value) || fallback) : fallback;
}

function getParamVal(params, label, fallback = 0) {
  const found = params.find((p) => p.label === label);
  return found ? (Number(found.value) || fallback) : fallback;
}

/**
 * Parse a Ccfolia JSON object into CreateCharacter form data (HUMAN).
 * Returns partial character fields to be merged into default state.
 */
export function parseHumanFromCcfolia(ccData, tfcs) {
  const { status = [], params = [], name = "", memo = "" } = ccData;
  const { body, tags, link } = tfcs;

  // Primary stats
  const bodyVal    = getParamVal(params, "体");
  const spiritVal  = getParamVal(params, "霊");
  const dexVal     = getParamVal(params, "巧");
  const magicVal   = getParamVal(params, "術");
  const bodyMod    = getParamVal(params, "体+");
  const spiritMod  = getParamVal(params, "霊+");
  const dexMod     = getParamVal(params, "巧+");
  const magicMod   = getParamVal(params, "術+");
  const armor      = getParamVal(params, "装甲");

  // Supply equipment from status
  // Fixed status labels that are NOT supply items
  const STAT_ONLY_LABELS = ["体力", "霊力", "回避ダイス"];
  // 形代・祓串・注連鋼縄 はstatusにあれば支給装備として取り込む（量はstatusの値を使用）
  const hitogata  = getStatusVal(status, "形代",    7);
  const harigushi = getStatusVal(status, "祓串",    7);
  const shimenawa = getStatusVal(status, "注連鋼縄", 21);

  // Extra supply items (stat-only ラベルと 形代/祓串/注連鋼縄 を除く)
  const SUPPLY_FIXED = ["形代", "祓串", "注連鋼縄"];
  const extraSupply = status
    .filter((s) => !STAT_ONLY_LABELS.includes(s.label) && !SUPPLY_FIXED.includes(s.label))
    .map((s) => ({ name: s.label, description: "", quantity: Number(s.value) || 0 }));

  const supplyEquipment = [
    { name: "形代",    description: "", quantity: hitogata  },
    { name: "祓串",    description: "", quantity: harigushi },
    { name: "注連鋼縄", description: "", quantity: shimenawa },
    ...extraSupply,
  ];

  return {
    name: name.trim() || "",
    body: bodyVal,   body_modifier: bodyMod,
    spirit: spiritVal, spirit_modifier: spiritMod,
    dexterity: dexVal, dexterity_modifier: dexMod,
    magic: magicVal,  magic_modifier: magicMod,
    armor_modifier: armor,
    supply_equipment: supplyEquipment,
    background_sections: body ? [{ content: body, is_public: true }] : [{ content: "", is_public: true }],
    tags: tags.map((t) => ({ name: t, source: "manual" })),
    alternate_form_url: link || "",
  };
}

/**
 * Parse a Ccfolia JSON object into CreateKai form data (KAII).
 */
export function parseKaiiFromCcfolia(ccData, tfcs) {
  const { status = [], params = [], name = "" } = ccData;
  const { body, tags, link } = tfcs;

  const fortitude  = getStatusVal(status, "強度");
  const evadeDice  = getStatusVal(status, "回避ダイス");
  const hasEvade   = status.some((s) => s.label === "回避ダイス");

  const bodyVal    = getParamVal(params, "体");
  const spiritVal  = getParamVal(params, "霊");
  const dexVal     = getParamVal(params, "巧");
  const magicVal   = getParamVal(params, "術");
  const bodyMod    = getParamVal(params, "体+");
  const spiritMod  = getParamVal(params, "霊+");
  const dexMod     = getParamVal(params, "巧+");
  const magicMod   = getParamVal(params, "術+");
  const defilement = getParamVal(params, "穢装");
  const mobility   = getParamVal(params, "機動力");

  // kaii の支給装備: 強度・回避ダイス以外のstatusを支給装備として取り込む
  // 形代・祓串・注連鋼縄は status に存在する場合のみ
  const KAII_FIXED_LABELS = ["強度", "回避ダイス"];
  const supplyEquipment = status
    .filter((s) => !KAII_FIXED_LABELS.includes(s.label))
    .map((s) => ({ name: s.label, description: "", quantity: Number(s.value) || 0 }));

  return {
    name: name.trim() || "",
    body: bodyVal,
    spirit: spiritVal,
    dexterity: dexVal,
    magic: magicVal,
    body_modifier: bodyMod,
    spirit_modifier: spiritMod,
    dexterity_modifier: dexMod,
    magic_modifier: magicMod,
    fortitude,
    defilement,
    mobility,
    evasion_type: hasEvade ? "あり" : "なし",
    evasion_dice: evadeDice,
    supply_equipment: supplyEquipment,
    background_sections: body ? [{ content: body, is_public: true }] : [{ content: "", is_public: true }],
    tags: tags.map((t) => ({ name: t, source: "manual" })),
    alternate_form_url: link || "",
  };
}

// ---------- Build -----------------------------------------------

/**
 * Build the TFCS_DATA block string.
 * @param {{ type: string, tags?: string[], link?: string }} data
 */
function buildTfcsBlock({ type, tags = [], link = null }) {
  const lines = [
    "",
    SEPARATOR,
    `[TFCS_TYPE:${type.toUpperCase()}]`,
  ];

  const uniqueTags = [...new Set(tags.map((t) => t.trim()).filter(Boolean))];
  if (uniqueTags.length > 0) {
    lines.push(`[TFCS_TAGS:${uniqueTags.join(",")}]`);
  }

  if (link && link.trim()) {
    lines.push(`[TFCS_LINK:${link.trim()}]`);
  }

  return lines.join("\n");
}

// ---------- Encode ----------------------------------------------

/**
 * Encode a memo string with TFCS_DATA block.
 * Strips any existing TFCS_DATA block, then appends a fresh one.
 *
 * @param {string} currentMemo - The raw memo text (may already contain TFCS_DATA)
 * @param {{ type: string, tags?: string[], link?: string }} tfcsData
 * @returns {string} The new memo string
 */
export function encodeTfcsMemo(currentMemo = "", tfcsData) {
  const { body } = parseTfcsData(currentMemo);
  const block = buildTfcsBlock(tfcsData);

  // If body is empty (or only the default placeholder), just prepend a minimal prompt
  const finalBody = body.trim()
    ? body
    : "（ここにキャラクターの設定やメモを記入）";

  return finalBody + "\n" + block;
}

/**
 * Build the initial memo string for a new character.
 * @param {"human"|"kaii"} sheetType
 */
export function buildInitialMemo(sheetType) {
  const type = sheetType === "kaii" ? "KAII" : "HUMAN";
  return encodeTfcsMemo("", { type });
}
