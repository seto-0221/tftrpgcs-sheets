// 峡人・異植者（Ex-11-3）：祭具と特技に「異植」の印を付け、その数を異植総数として数える
// 異植の器＝【体】と【霊】を足して2で割った値（端数切り上げ）。異植総数は常に異植の器以下
export const IMPLANT_LISTS = ["offensive_implements", "defensive_implements", "skills"];
export const IMPLANT_MARK = { key: "implant", label: "異植" };
export const IMPLANT_OFF = "所属先が異植者ではないため、異植の対象外です。";

const ab = (d, k) => (Number(d?.[k]) || 0) + (Number(d?.[`${k}_modifier`]) || 0);
export const isImplanter = (d) => d?.classification === "峡人" && d?.affiliation === "異植者";
export const implantCount = (d) => IMPLANT_LISTS.reduce((n, k) => n + (d?.[k] || []).filter((x) => x?.implant).length, 0);
export const implantVessel = (d) => Math.ceil((ab(d, "body") + ab(d, "spirit")) / 2);
