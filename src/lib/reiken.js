// 霊剣（Ex-16：拡張ルール：霊剣解放）
// 霊剣シートは sheets の kind: "reiken"。data に { name_furigana, avatar_urls, sugata, koshirae, irodori } を持つ
// 人物シートは data.reiken_id で自分の霊剣シートを指す
// 効果の文は、作者の許可のもと出典（下の URL）付きで短く載せている
export const REIKEN_SOURCE = "https://note.com/vorpal_notch/n/nbc389d88fd9d";
export const REIKEN_BASE = "【霊】を参照して『難易度：NORMAL』の近接攻撃を行い、成功時に「1d6+2」点の霊的ダメージ。攻撃判定の難易度がNORMAL以下で出目に【4】が含まれていれば、ダメージに【霊】×1/2（切り上げ）を加える。両手。";

// 『姿』：形状。攻撃の届く範囲や重さ
export const SUGATA = [
  { n: "太刀", e: "攻撃判定で出目【5】が出たとき、それを【4】に変更できる" },
  { n: "大太刀", e: "攻撃で与える霊的ダメージ+3" },
  { n: "小太刀", e: "自分の手番の攻撃時に【連続攻撃】+1" },
  { n: "長物", e: "使い手を中心とする5×5マスのうち、射線の通っている対象に攻撃できる" },
  { n: "弓", e: "攻撃は遠隔攻撃になる。射程と難易度は【中型遠隔祭具】に準じる" },
];
// 『拵』：装具一式。能力値や副能力値の補正（装備している間だけ）
export const KOSHIRAE = [
  { n: "防御強化", e: "受ける物理ダメージと霊的ダメージを2点軽減", mod: { reduce: 2 } },
  { n: "機動強化", e: "【機動力】+3", mod: { mobility: 3 } },
  { n: "攻撃強化", e: "この霊剣による攻撃判定のダイス総数+3", mod: { attack: 3 } },
  { n: "回避強化", e: "回避ダイス+3", mod: { evasion_dice: 3 } },
  { n: "儀術強化", e: "祓魔術発動判定のダイス総数+3", mod: { exorcism: 3 } },
  { n: "式法強化", e: "【術】を1高いものとして扱う（元の値が0なら効果なし）", mod: { magic: 1 } },
];
// 『彩』：特殊な能力
export const IRODORI = [
  { n: "手取り", e: "攻撃が成功するたび、対象の残り回避ダイス-1" },
  { n: "足取り", e: "攻撃成功時、解除するまで対象の【機動力】-1（1まで累積）" },
  { n: "鱗剥ぎ", e: "攻撃成功時、解除するまで対象の【装甲】-1（0まで累積）" },
  { n: "霊力撃", e: "自分の手番の攻撃時に【霊力】を2点まで消費。成功時、消費した霊力×2の霊的ダメージを追加" },
  { n: "縮転地踏", e: "第一移動か第二移動のどちらかで、【霊】以下の距離の射線の通ったマスへ移動（移動距離に数えない）" },
  { n: "魂喰", e: "攻撃成功時、使い手の【霊力】を1点回復" },
];
export const partOf = (list, n) => list.find((x) => x.n === n) || null;

// 霊剣の欄が出る条件：所属先が八雲大社で、能力値（体・霊・巧・術）のどれかが7以上
const AB = ["body", "spirit", "dexterity", "magic"];
const abOf = (d, k) => (Number(d?.[k]) || 0) + (Number(d?.[`${k}_modifier`]) || 0);
export const canReiken = (d) => (d?.affiliation === "八雲大社" || d?.affiliation_custom === "八雲大社") && AB.some((k) => abOf(d, k) >= 7);

// 霊剣解放時の値：ふだんの値に拵の補正を足したもの（変わるものだけ）
export function releasedStats(rk, r, sec) {
  const m = partOf(KOSHIRAE, rk?.koshirae)?.mod || {};
  const out = [];
  if (m.mobility) out.push(["機動力", sec.mobility, sec.mobility + m.mobility]);
  if (m.evasion_dice) out.push(["回避ダイス", sec.evasion_dice, sec.evasion_dice + m.evasion_dice]);
  if (m.magic) { const mg = abOf(r, "magic"); out.push(["術", mg, mg > 0 ? mg + 1 : mg]); }
  if (m.reduce) out.push(["受けるダメージ", "", `物理・霊的とも-${m.reduce}`]);
  if (m.exorcism) out.push(["祓魔術発動判定", "", `ダイス+${m.exorcism}`]);
  if (m.attack) out.push(["霊剣の攻撃判定", "", `ダイス+${m.attack}`]);
  return out;
}

// ココフォリアのチャットパレットに足す行
export function reikenCommands(rk) {
  if (!rk) return [];
  const bow = rk.sugata === "弓";
  const plus = partOf(KOSHIRAE, rk.koshirae)?.mod?.attack || 0;
  const dmg = 2 + (rk.sugata === "大太刀" ? 3 : 0);
  const name = rk.name ? `「${rk.name}」` : "";
  const lines = [`◆霊剣${name}（${[rk.sugata, rk.koshirae, rk.irodori].filter(Boolean).join("・")}）◆`];
  lines.push(`({霊}+{霊+}${plus ? `+${plus}` : ""})b6=>4  //霊剣：${bow ? "遠隔攻撃" : "近接攻撃"}`);
  if (rk.sugata === "小太刀") lines.push("b6=>4  //霊剣：連続攻撃");
  lines.push("", `1d6+${dmg}  //霊剣：霊的ダメージ`, `1d6+${dmg}+({霊}/2U)  //霊剣：霊的ダメージ（出目に4あり）`);
  if (rk.irodori === "霊力撃") lines.push(`1d6+${dmg}+{消費霊力}*2  //霊剣：霊力撃（消費霊力は書き換える）`);
  return lines;
}

// 読み込んだ霊剣シート（人物シートのコマ出力などから id で引く）
const cache = new Map();
export const setReikenCache = (items) => { cache.clear(); for (const x of items || []) cache.set(x.r.id, x.view || x.r); };
export const reikenOf = (id) => (id ? cache.get(id) || null : null);
