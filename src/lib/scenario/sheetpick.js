// シナリオから人物照会DBのシートを選ぶときの小道具
import { imgsOf as imgsOfSheet } from "@/lib/sheets";
import { thumbOf } from "@/lib/images";
export const imgsOf = (r) => imgsOfSheet(r || {});
export const thumbOfSafe = (u) => { try { return thumbOf(u); } catch { return u; } };
