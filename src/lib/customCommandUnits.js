// ============================================================
// Custom Command Units — localStorage persistence
// Phase 2: CRUD for user-created command units
// ============================================================

const STORAGE_KEY = "customCommandUnits";

/** Load custom units from localStorage. Returns [] on failure. */
export function loadCustomCommandUnits() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Save custom units array to localStorage. */
export function saveCustomCommandUnits(units) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(units));
}

/** Validate input before create/update. Returns error string or null. */
export function validateCommandUnitInput({ label, text, scope }) {
  if (!label || !label.trim()) return "ユニット名は必須です";
  if (!text || !text.trim()) return "コマンド本文は必須です";
  if (!["human", "kaii", "both"].includes(scope)) return "適用範囲を選択してください";
  return null;
}

/** Generate a simple unique ID. */
function generateId() {
  return "custom_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
}

/** Create a new custom unit, save, and return the updated list. */
export function createCustomCommandUnit(input, currentUnits) {
  const newUnit = {
    id: generateId(),
    label: input.label.trim(),
    text: input.text.trim(),
    scope: input.scope,
    source: "custom",
  };
  const updated = [...currentUnits, newUnit];
  saveCustomCommandUnits(updated);
  return updated;
}

/** Update an existing custom unit by id, save, and return the updated list. */
export function updateCustomCommandUnit(id, updates, currentUnits) {
  const updated = currentUnits.map((u) =>
    u.id === id
      ? { ...u, label: updates.label.trim(), text: updates.text.trim(), scope: updates.scope }
      : u
  );
  saveCustomCommandUnits(updated);
  return updated;
}

/** Delete a custom unit by id, save, and return the updated list. */
export function deleteCustomCommandUnit(id, currentUnits) {
  const updated = currentUnits.filter((u) => u.id !== id);
  saveCustomCommandUnits(updated);
  return updated;
}
