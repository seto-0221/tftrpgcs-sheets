// 所属先（と分類）ごとに、作成時に必ず付くもの。名前・個数・修得条件・効果はルールブック（note）から
// 効果文は作者の許可を得て引用している（initialEffects.json。ブラウザで本文から抜き出したもの）。各項目の最後に引用元を付ける
// 拡張が出たら、ここと initialEffects.json に足す。祓魔術・防性祭具は、今は所属先で必ず付くものがないので枠だけ
import EFFECTS from "./initialEffects.json";
const R1 = "https://note.com/vorpal_notch/n/n3ccc9da3ee3d";
const R7 = "https://note.com/vorpal_notch/n/n3a1d3b60c2c0";
const R8 = "https://note.com/vorpal_notch/n/nf858f579e467";
const R9 = "https://note.com/vorpal_notch/n/nf10d29ef392b";
const R11 = "https://note.com/vorpal_notch/n/na8f15b52c748";
const text = (name, sec, url) => `${EFFECTS[name]?.[1] ?? ""}\n\n引用元：ヴォーパルのっち「現代戦術祓魔TRPG タクティカル祓魔師」${sec}　${url}`;
const sk = (name, sec, url, extra = {}) => ({ name, description: text(name, sec, url), category: "auto", ...extra });
const pick = (name, sec, url, extra = {}) => sk(name, sec, url, { category: "auto_pick", ...extra });
// 異植者専用特技は異植総数に数える
const IMP = { implant: true };
const item = (name, quantity, sec, url) => ({ name, quantity, description: text(name, sec, url) });

// cond：能力値の条件。d はシートの中身。満たしたときだけ入れる（満たさないものは案内だけ出す）
const ab = (d, k) => (Number(d?.[k]) || 0) + (Number(d?.[`${k}_modifier`]) || 0);
const any7 = (...ks) => (d) => ks.some((k) => ab(d, k) >= 7);
const T = { body: "体", spirit: "霊", dexterity: "巧", magic: "術" };
const condText = (ks) => `【${ks.map((k) => T[k]).join("】か【")}】が7以上`;
const cond = (ks, x) => ({ ...x, cond: any7(...ks), condText: condText(ks) });

// 全員に付くもの
export const COMMON = {
  supply_equipment: [
    item("形代", 7, "1-3：支給装備", R1),
    item("祓串", 7, "1-3：支給装備", R1),
    item("注連鋼縄", 21, "1-3：支給装備", R1),
  ],
  skills: [sk("戦術機動", "1-7：特技", R1)],
};

// 分類ごと（所属先より先に当てる）。replace：基本の支給装備を置き換える
export const BY_CLASS = {
  教派連合会: {
    replace: { 形代: "護符", 祓串: "葬杭", 注連鋼縄: "秘徴写本" },
    supply_equipment: [
      item("護符", 7, "Ex-9-2-2", R9),
      item("葬杭", 7, "Ex-9-2-2", R9),
      item("秘徴写本", 21, "Ex-9-2-2", R9),
    ],
  },
};

export const BY_AFFILIATION = {
  境界対策課: {
    skills: [
      sk("境対戦闘訓練", "Ex-7-3-2", R7),
      sk("戦術判断", "Ex-7-3-2", R7),
      cond(["body", "spirit", "dexterity"], sk("境対戦闘訓練Ⅱ", "Ex-7-3-2", R7)),
    ],
  },
  結界管理課: {
    skills: [
      sk("遠隔設置", "Ex-7-4-1", R7),
      sk("結界巧者", "Ex-7-4-1", R7),
      cond(["spirit", "dexterity"], sk("空間再定義", "Ex-7-4-1", R7)),
    ],
  },
  呪殺師: {
    skills: [
      pick("凶儀：祭", "Ex-7-9-1", R7),
      pick("凶儀：式", "Ex-7-9-1", R7),
    ],
  },
  呪与師: {
    skills: [
      pick("呪紋", "Ex-7-10-1", R7),
      pick("呪縛", "Ex-7-10-1", R7),
    ],
  },
  屍術師: {
    offensive_implements: [item("遺体格納祭具", undefined, "Ex-7-11-1", R7)],
    skills: [
      pick("屍術・歩骸", "Ex-7-11-2", R7),
      pick("屍術・黙骨", "Ex-7-11-2", R7),
    ],
  },
  魔女: {
    skills: [
      sk("基本のガンド", "Ex-8-3-2", R8),
      cond(["spirit", "dexterity"], sk("ガンドの熟練", "Ex-8-3-2", R8)),
    ],
  },
  原始儀術者: {
    supply_equipment: [item("疑似霊格", 3, "Ex-8-4-1", R8)],
    skills: [
      sk("憑霊", "Ex-8-4-2", R8),
      sk("霊格修復", "Ex-8-4-2", R8),
      cond(["spirit"], sk("憑霊状態強化", "Ex-8-4-2", R8)),
    ],
  },
  蔵書家: {
    offensive_implements: [item("魔導書", undefined, "Ex-8-5-1", R8)],
    skills: [
      sk("頁の作成", "Ex-8-5-2", R8),
      sk("頁の実行", "Ex-8-5-2", R8),
    ],
  },
  騎士修道会: {
    skills: [
      sk("仮想聖剣", "Ex-9-3-3", R9),
      sk("仮想聖剣・顕現", "Ex-9-3-3", R9),
      cond(["body", "spirit", "dexterity"], sk("教会の剣", "Ex-9-3-3", R9)),
    ],
  },
  儀術査問部: {
    skills: [
      sk("仮初の釘", "Ex-9-4-2", R9),
      sk("隠密歩法", "Ex-9-4-2", R9),
    ],
  },
  秘徴典拝部: {
    // 聖唱の初期値は【霊】の半分（切り上げ）
    supply_equipment: [{ ...item("聖唱", undefined, "Ex-9-5-2", R9), qtyOf: (d) => Math.ceil(ab(d, "spirit") / 2) }],
    skills: [
      sk("秘跡詠唱", "Ex-9-5-3", R9),
      sk("秘跡照準", "Ex-9-5-3", R9),
      pick("聖唱体", "Ex-9-5-3", R9),
      pick("探求者", "Ex-9-5-3", R9),
    ],
  },
  異植者: {
    skills: [
      pick("頭部強化", "Ex-11-3-3", R11, IMP),
      pick("腕部強化", "Ex-11-3-3", R11, IMP),
      pick("胴体強化", "Ex-11-3-3", R11, IMP),
      pick("脚部強化", "Ex-11-3-3", R11, IMP),
    ],
  },
  渾血: {
    supply_equipment: [item("解放許可", 3, "Ex-11-4-1", R11)],
    skills: [
      sk("拘束", "Ex-11-4-2", R11),
      sk("解放", "Ex-11-4-2", R11),
      pick("人血", "Ex-11-4-2", R11),
      pick("異血", "Ex-11-4-2", R11),
    ],
  },
  来訪者: {
    skills: [
      sk("帰姿戻態", "Ex-11-5-2", R11),
      sk("人転変化", "Ex-11-5-2", R11),
      sk("攻撃能力", "Ex-11-5-2", R11),
    ],
  },
};

const LISTS = ["supply_equipment", "offensive_implements", "defensive_implements", "exorcism", "skills"];

// どこから付いたか：common（全員）／class:分類／aff:所属先。足した項目に init として残し、所属先を変えたら外す
const srcOf = (p, d) => (p === COMMON ? "common" : p === BY_CLASS[d.classification] ? `class:${d.classification}` : `aff:${d.affiliation}`);
const partsOf = (d) => [COMMON, BY_CLASS[d.classification], BY_AFFILIATION[d.affiliation]].filter(Boolean);

// シート d に足すものを計算する。すでに同じ名前があるものは足さない
// 同じ名前があって効果が空なら、効果だけ入れる
// 「自動修得（いずれか一つ）」は choice[キー] で選んだ1つだけ入れる。候補は picks に返す（すでにどれかを持っていれば聞かない）
// 返り値：{ patch, added, filled, later（条件を満たしたら付くもの）, picks: [{ src, label, options }] }
export function initialFor(d, choice = {}) {
  const parts = partsOf(d);
  const patch = {}, added = [], filled = [], later = [], picks = [];
  const replaced = Object.keys(BY_CLASS[d.classification]?.replace || {}); // 教派連合会では形代などを入れない
  const cur = (k) => (patch[k] ?? d[k] ?? []);
  const has = (k, name) => cur(k).some((y) => (y.name || "").trim() === name);
  for (const p of parts) {
    const src = srcOf(p, d);
    if (p.replace) {
      // 基本の支給装備を、その分類のものに置き換える（個数はそのまま）
      patch.supply_equipment = cur("supply_equipment").filter((x) => !(x.name in p.replace) || !(p.supply_equipment || []).some((y) => y.name === p.replace[x.name]));
    }
    for (const k of LISTS) {
      const pk = (p[k] || []).filter((x) => x.category === "auto_pick");
      const picked = pk.length && !pk.some((x) => has(k, x.name)) ? choice[`${src}:${k}`] : null;
      if (pk.length && !pk.some((x) => has(k, x.name))) picks.push({ key: `${src}:${k}`, options: pk.map((x) => x.name) });
      for (const x of p[k] || []) {
        if (x.category === "auto_pick" && x.name !== picked) continue;
        if (x.cond && !x.cond(d)) { later.push(`${x.name}（${x.condText}で修得）`); continue; }
        if (p === COMMON && replaced.includes(x.name)) continue;
        const at = cur(k).findIndex((y) => (y.name || "").trim() === x.name);
        if (at >= 0) {
          if (!(cur(k)[at].description || "").trim()) { patch[k] = cur(k).map((y, n) => (n === at ? { ...y, description: x.description } : y)); filled.push(x.name); }
          continue;
        }
        const { cond: _c, condText: _t, qtyOf, ...rest } = x;
        const v = { ...rest, init: src, ...(qtyOf ? { quantity: qtyOf(d) } : {}) };
        if (v.quantity === undefined) delete v.quantity;
        patch[k] = [...cur(k), v];
        added.push(x.name);
      }
    }
  }
  return { patch, added, filled, later, picks };
}

// 引用文そのまま → どこから付いたか（init を付ける前に入れたものを見分ける）
const DESC_SRC = new Map();
for (const [src, p] of [["common", COMMON], ...Object.entries(BY_CLASS).map(([c, p]) => [`class:${c}`, p]), ...Object.entries(BY_AFFILIATION).map(([a, p]) => [`aff:${a}`, p])]) {
  for (const k of LISTS) for (const x of p[k] || []) DESC_SRC.set(x.description, src);
}
// 分類・所属先を変えたとき、前の分類・所属先で「まとめて入れる」から入ったものを外す
// 返り値：{ patch（書き換える一覧）, removed（外した名前） }
export function dropStale(d) {
  const ok = new Set(["common", `class:${d.classification}`, `aff:${d.affiliation}`]);
  const patch = {}, removed = [];
  for (const k of LISTS) {
    const xs = d[k] || [];
    const keep = xs.filter((x) => {
      const src = x?.init || DESC_SRC.get(x?.description);
      if (!src || ok.has(src)) return true;
      removed.push(x.name);
      return false;
    });
    if (keep.length !== xs.length) patch[k] = keep;
  }
  return { patch, removed };
}

// 新しく人物を作るときの支給装備（効果つき）
export const basicSupply = () => COMMON.supply_equipment.map((x) => ({ ...x }));
export const hasInitial = (d) => !!(BY_CLASS[d?.classification] || BY_AFFILIATION[d?.affiliation]);
