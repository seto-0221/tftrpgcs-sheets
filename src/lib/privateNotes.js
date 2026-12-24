// 非公開の背景欄は、持ち主だけが読める private_notes に分けて保存する。
// シート本体には並び順を保つための空の非公開欄（content: ""）だけを残す。
import { supabase } from "./supabase";
import { waitSession } from "./session";

export async function loadNote(_t, id) {
  const { data } = await supabase.from("private_notes").select("sheet_id,sections").eq("sheet_id", id).maybeSingle();
  return data || null;
}

// シート本体の欄と非公開メモを合わせて、編集・持ち主表示用の欄にする
export function mergeSections(r, note) {
  const base = r.background_sections?.length
    ? r.background_sections
    : r.background ? [{ content: r.background, is_public: true }] : [];
  const priv = [...(note?.sections || [])];
  return base.map((s) => (s.is_public === false
    ? { content: s.content || priv.shift() || "", is_public: false }
    : { content: s.content || "", is_public: true, ...(s.locked ? { locked: true } : {}) }));
}

// 保存用に分ける
export function splitSections(sections) {
  return {
    publicSections: sections.map((s) => (s.is_public === false ? { content: "", is_public: false } : { content: s.content, is_public: true, ...(s.locked ? { locked: true } : {}) })),
    privateTexts: sections.filter((s) => s.is_public === false).map((s) => s.content),
  };
}

export async function saveNote(_t, id, note, texts) {
  if (!note && !texts.length) return;
  const { user } = await waitSession();
  const { error } = await supabase.from("private_notes").upsert({ sheet_id: id, owner_id: user.id, sections: texts });
  if (error) throw error;
}

// シートを消すと非公開メモも一緒に消える（データベース側で連動）
export async function deleteNote() {}
