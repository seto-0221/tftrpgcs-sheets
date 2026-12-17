/**
 * Tag utility functions for auto/manual tag management.
 * Tags are stored in the DB as { name: string, source: "auto" | "manual" }[]
 */

/**
 * Normalize existing tags from any format (string[] or object[]) to Tag[]
 * Strings are treated as "manual" (legacy compatibility).
 */
export function normalizeTags(tags) {
  return (tags ?? [])
    .map((tag) => {
      if (typeof tag === "string") {
        return { name: tag.trim(), source: "manual" };
      }
      return {
        name: (tag.name ?? "").trim(),
        source: tag.source === "auto" ? "auto" : "manual",
      };
    })
    .filter((tag) => tag.name !== "");
}

/**
 * Build auto tags from character data and sheet type.
 * sheetType: "human" | "kaii"
 */
export function rebuildAutoTags(character, sheetType) {
  const tags = [];

  // Sheet-type tag
  if (sheetType === "kaii") {
    tags.push({ name: "界異", source: "auto" });
  } else {
    tags.push({ name: "PC", source: "auto" });
  }

  // classification (分類)
  const cls = character.classification;
  if (cls && cls !== "その他") {
    tags.push({ name: cls.trim(), source: "auto" });
  } else if (cls === "その他" && character.classification_custom?.trim()) {
    tags.push({ name: character.classification_custom.trim(), source: "auto" });
  }

  // affiliation (所属先)
  const aff = character.affiliation;
  if (aff && aff !== "その他") {
    tags.push({ name: aff.trim(), source: "auto" });
  } else if ((aff === "その他" || !aff) && character.affiliation_custom?.trim()) {
    tags.push({ name: character.affiliation_custom.trim(), source: "auto" });
  }

  // Deduplicate by name
  const seen = new Set();
  return tags.filter((t) => {
    if (seen.has(t.name)) return false;
    seen.add(t.name);
    return true;
  });
}

/**
 * Merge existing tags (keeping manual ones) with freshly-built auto tags.
 * Auto tags are always fully regenerated — old auto tags not in the new set are removed.
 */
export function mergeTags(existingTags, character, sheetType) {
  const normalized = normalizeTags(existingTags);
  // Keep only manual tags; auto tags are always rebuilt from scratch
  const manualTags = normalized.filter((t) => t.source === "manual");
  const autoTags = rebuildAutoTags(character, sheetType);

  // Remove manual tags whose name conflicts with an auto tag name
  const autoNames = new Set(autoTags.map((t) => t.name));
  const filteredManual = manualTags.filter((t) => !autoNames.has(t.name));

  return [...filteredManual, ...autoTags];
}

/**
 * Get display-ready Tag[] from a raw tags field (string[] or object[]).
 */
export function getDisplayTags(tags) {
  return normalizeTags(tags);
}

/**
 * Convert Tag[] to string[] for DB storage (DB schema requires string[]).
 * Only stores the tag names.
 */
export function tagsToStrings(tags) {
  return normalizeTags(tags).map((t) => t.name);
}
