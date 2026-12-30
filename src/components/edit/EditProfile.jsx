import { TextF, SelectF } from "./Fields";
import { AFFILIATION_MAP, BUILD_METHODS } from "@/lib/calc";
import { isSiteSheetUrl } from "@/lib/links";

// 基本情報。分類を変えると所属先の選択肢が切り替わる
export default function EditProfile({ t, d, set }) {
  const kai = t === "kaii";
  const affs = AFFILIATION_MAP[d.classification] || [];
  return (
    <div className="flg">
      <TextF label="名前" value={d.name} onChange={(v) => set("name", v)} wide />
      <TextF label="振り仮名" value={d.name_furigana} onChange={(v) => set("name_furigana", v)} />
      <TextF label="プレイヤー名" value={d.player_name} onChange={(v) => set("player_name", v)} />
      {kai ? (
        <TextF label="号級" value={d.rank} onChange={(v) => set("rank", v)} placeholder="例：丙号" />
      ) : (
        <>
          <TextF label="年齢" value={d.age} onChange={(v) => set("age", v)} />
          <TextF label="性別" value={d.gender} onChange={(v) => set("gender", v)} />
          <SelectF label="ビルド方式" value={d.build_method} options={BUILD_METHODS} onChange={(v) => set("build_method", v)} />
          <SelectF label="分類" value={d.classification} options={Object.keys(AFFILIATION_MAP)} empty="未設定" onChange={(v) => set("classification", v)} />
          {d.classification === "その他" && <TextF label="分類（自由入力）" value={d.classification_custom} max={20} onChange={(v) => set("classification_custom", v)} />}
          {affs.length > 0
            ? <SelectF label="所属先" value={d.affiliation} options={[...affs, "その他"]} empty="未設定" onChange={(v) => set("affiliation", v)} />
            : <TextF label="所属先" value={d.affiliation_custom || ""} max={20} onChange={(v) => { set("affiliation", v ? "その他" : ""); set("affiliation_custom", v); }} />}
          {affs.length > 0 && d.affiliation === "その他" && <TextF label="所属先（自由入力）" value={d.affiliation_custom} max={20} onChange={(v) => set("affiliation_custom", v)} />}
        </>
      )}
      {!kai && <TextF label="決め台詞" value={d.catchphrase || ""} max={40} onChange={(v) => set("catchphrase", v)} placeholder="紹介カードに縦書きで入ります（任意・40字まで）" wide />}
      <TextF label="別形態リンク" value={d.alternate_form_url} onChange={(v) => set("alternate_form_url", v)} placeholder="変身後などの、このサイトのシートのURL（https://env-zingidb.jp/s/…）" wide />
      {d.alternate_form_url?.trim() && !isSiteSheetUrl(d.alternate_form_url) && <p className="ferr wide">このサイトのシートのURLだけ入れられます。ほかのサイトのURLは表示されません。</p>}
    </div>
  );
}
