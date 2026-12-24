import { Link } from "react-router-dom";
import { imgsOf, sheetPath, pad, tagNames, blank } from "@/lib/sheets";
import { selection } from "@/lib/koma";
import { thumbOf } from "@/lib/images";

// 非公開シートの行。続いているものはまとめて「非公開 N件」にする
export function StubRow({ n, nos, total }) {
  nos = [...nos].sort((a, b) => a - b);
  const range = nos.length > 1 && nos[nos.length - 1] - nos[0] === nos.length - 1 ? `${pad(nos[0])}–${pad(nos[nos.length - 1])}` : pad(nos[0]);
  return (
    <li className="it stub">
      <div className="stb">
        <div className="who"><i>[</i><span className="blk" aria-hidden="true">███</span><i>]</i><span className="priv">非公開{n > 1 ? ` ${n}件` : ""}</span></div>
        <div className="af">機密情報:閲覧権限が不足しています</div>
      </div>
      <span className="no">{range}{nos.length > 1 && nos[nos.length - 1] - nos[0] !== nos.length - 1 ? " ほか" : ""} / {pad(total)}</span>
    </li>
  );
}

const AB = [["体", "body"], ["霊", "spirit"], ["巧", "dexterity"], ["術", "magic"]];

// 台帳の1行。チェックで複数選択、行を押すとシートを開く
export default function V2Row({ x, no, total, checked }) {
  const { t, r, key } = x;
  const hid = r._hid || {};
  const img = imgsOf(r)[0];
  const tags = [...new Set(tagNames(r.tags))];
  const af = t === "kaii"
    ? hid.rank ? "▇▇" : r.rank || "号級未設定"
    : hid.classification || hid.affiliation ? "▇▇"
    : r.classification
      ? [r.classification === "その他" ? r.classification_custom || "その他" : r.classification,
         r.affiliation === "その他" ? r.affiliation_custom : r.affiliation].filter(Boolean).join("／")
      : null;
  return (
    <li className="it">
      <label className="ck" title="コマ出力・JSON出力の対象にする">
        <input type="checkbox" checked={checked} onChange={() => selection.toggle(key)} aria-label={`${r.name}を出力対象にする`} />
      </label>
      <Link to={sheetPath(t, r.id)}>
        <div className="th">
          {img
            ? <img src={thumbOf(img)} alt="" loading="lazy" referrerPolicy="no-referrer" onLoad={(e) => e.currentTarget.classList.add("ld")} />
            : <><span className="mark" /><small>NO IMAGE</small></>}
        </div>
        <div>
          {no && <span className="no">{pad(no)} / {pad(total)}</span>}
          {r.name_furigana && <div className="yomi">{r.name_furigana}</div>}
          <div className="who"><i>[</i>{r.name}<i>]</i>{!r.is_public && <span className="priv">非公開</span>}</div>
          <div className="af">
            {af ?? <span className="warn">分類未設定</span>}
            {t === "kaii" && "　界異"}
            {r.player_name && `　PL ${r.player_name}`}
          </div>
          <div className="st">{AB.map(([a, k]) => <span key={k}>{a}{hid[k] ? <b className="hid" title="機密情報">▇</b> : blank(r[k]) ? <b className="na" title="未記入">—</b> : <b>{r[k]}</b>}</span>)}</div>
          {tags.length > 0 && <ul className="tg" aria-label="タグ">{tags.slice(0, 3).map((g) => <li key={g}>{g}</li>)}{tags.length > 3 && <li className="more">+{tags.length - 3}</li>}</ul>}
        </div>
      </Link>
    </li>
  );
}
