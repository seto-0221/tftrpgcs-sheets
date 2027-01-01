import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import V2Frame from "@/components/V2Frame";
import V2Stage from "@/components/V2Stage";
import V2Share from "@/components/V2Share";
import V2SheetBody from "@/components/V2SheetBody";
import useSheets from "@/components/useSheets";
import { LEDGERS, sheetUrl, ledgerOf, inLedger, imgsOf, pad, ledgerRows, recNo, getSheet, setPublic } from "@/lib/sheets";
import { exportHumanCharacter, exportKaiiCharacter, downloadJson } from "@/lib/tfcsExport";
import KomaOptions from "@/components/koma/KomaOptions";
import { loadNote, mergeSections } from "@/lib/privateNotes";
import { LockCtx } from "@/components/Secret";
import { hashPw, redact } from "@/lib/vis";
import V2Loading from "@/components/V2Loading";
import { altTarget } from "@/lib/links";
import { ReikenView } from "@/pages/Reiken";

// 人物照会DB v2 シート（閲覧・共有・コマ出力）
export default function V2Sheet() {
  const [sp] = useSearchParams();
  const params = useParams();
  // 共有用の短いURL /s/<id>/ と、旧来の /sheet?type=&id= の両方を受け付ける
  const id = params.id || sp.get("id");
  const [t, setT] = useState(sp.get("type") === "kaii" ? "kaii" : "human");
  const { data, reload } = useSheets();
  const [r, setR] = useState(null);
  const [missing, setMissing] = useState(false);
  const [share, setShare] = useState(false);
  const [secs, setSecs] = useState(null);
  const [komaOpen, setKomaOpen] = useState(false);
  // 鍵付きの部分を開けたか。ページを開くたびに閉じた状態から（毎回入れ直す）
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [id]);

  useEffect(() => {
    if (!data) return;
    const hit = data.items.find((x) => x.r.id === id) || data.reiken?.find((x) => x.r.id === id);
    if (hit) { setT(hit.t); setR(hit.r); return; }
    getSheet(id).then((x) => (x ? (setT(x.t), setR(x.r)) : setMissing(true)), () => setMissing(true));
  }, [data, id]);

  const isOwner = !!(r && data?.isOwner(r));
  const lock = {
    owner: isOwner, open,
    // 何度でも試せる（本当の秘密の受け渡しに使わせないため、回数は数えない）
    unlock: async (pw) => { if (!r?.lock || !pw) return false; const ok = (await hashPw(r.id, pw)) === r.lock; if (ok) setOpen(true); return ok; },
  };
  const shown = r ? redact(r, lock) : r; // コマ出力・JSON は、見られる部分だけ
  const alt = altTarget(shown?.alternate_form_url, data?.items); // 別形態（非公開なら出さない）
  useEffect(() => {
    if (!isOwner) return setSecs(null);
    loadNote(t, r.id).then((n) => setSecs(mergeSections(r, n)));
  }, [isOwner, r, t]);
  const blocked = r && !r.is_public && !isOwner;
  // タブの名前をキャラ名に（非公開で見られないときは出さない）
  useEffect(() => {
    if (!r?.name || blocked) return;
    const prev = document.title;
    document.title = `${r.name}｜人物照会DB`;
    return () => { document.title = prev; };
  }, [r?.name, blocked]);
  const l = r ? ledgerOf(t, r) : "exorcist";
  // 台帳と同じ数え方（非公開も含めた登録数・古いものから 001）
  const list = data ? inLedger(ledgerRows(data), l) : [];
  const no = r ? recNo(list, list.find((x) => x.r.id === r.id)) : 0;

  const copyUrl = async (msg) => {
    try { await navigator.clipboard.writeText(sheetUrl(t, r.id)); toast.success(msg); }
    catch { toast.error("コピーできませんでした。アドレス欄からコピーしてください"); }
  };
  const publish = async () => {
    try { await setPublic(r.id, true); } catch { return toast.error("公開にできませんでした"); }
    setR({ ...r, is_public: true }); setShare(false); reload();
    copyUrl("公開にしてURLをコピーしました");
  };

  const json = () => downloadJson(t === "kaii" ? exportKaiiCharacter(shown) : exportHumanCharacter(shown), `TFCS_${r.name}.json`);

  return (
    <V2Frame user={data?.user} active="ledger">
      {!r && !missing && <V2Loading msg="人物記録を照会しています" />}
      {(missing || blocked) && (
        <div className="wrap narrow" style={{ padding: "48px 16px 80px" }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>{missing ? "シートが見つかりません" : "このシートは非公開です"}</h1>
          <p style={{ color: "var(--sub)", margin: "0 0 20px" }}>{missing ? "削除されたか、URLが間違っているか、持ち主だけが開ける非公開のシートです。" : "持ち主がログインしているときだけ開けます。"}</p>
          <Link className="btn press" to="/">ホームへ戻る</Link>
        </div>
      )}
      {r && !blocked && t === "reiken" && <ReikenView r={r} isOwner={isOwner} onChanged={() => { setR({ ...r, is_public: !r.is_public }); reload(); }} />}
      {r && !blocked && t !== "reiken" && (
        <div className="sh">
          <V2Stage imgs={imgsOf(r)} name={r.name} rec={r.is_public && no ? `${pad(no)} / ${pad(list.length)}` : "非公開"} />
          <div className="pane">
            <div className="crumb">
              <Link to={`/ledger?l=${l}`}>← {LEDGERS[l].n}台帳</Link>
              <span className={`vis${r.is_public ? "" : " priv"}`}><b />{r.is_public ? "公開" : "非公開"}</span>
            </div>
            <h1 className="big"><i>[</i>{r.name}<i>]</i></h1>
            {r.name_furigana && <p className="furi">{r.name_furigana}</p>}
            <div className="tri" aria-hidden="true"><i /><i /><i /></div>
            <div className="acts2">
              {isOwner
                ? <Link className="btn fill press" to={`/edit?type=${t}&id=${r.id}`}>編集</Link>
                : <button type="button" className="btn fill press" onClick={() => setKomaOpen(true)}>コマ出力</button>}
              {isOwner && <button type="button" className="btn press" onClick={() => setKomaOpen(true)}>コマ出力</button>}
              <button type="button" className="btn press" onClick={() => (r.is_public ? copyUrl("URLをコピーしました") : setShare(true))}>共有</button>
              {!isOwner && <button type="button" className="btn press" onClick={json}>JSON</button>}
              <Link className="btn press" to={`/card?id=${r.id}`}>紹介カード</Link>
              {alt && (alt.internal
                ? <Link className="btn press" to={alt.to}>別形態</Link>
                : <a className="btn press" href={alt.to} target="_blank" rel="noopener noreferrer nofollow ugc">別形態</a>)}
            </div>
            <LockCtx.Provider value={lock}>
              <V2SheetBody t={t} r={r} isOwner={isOwner} sections={secs} />
            </LockCtx.Provider>
          </div>
        </div>
      )}
      <KomaOptions open={komaOpen} t={t} r={shown} onClose={() => setKomaOpen(false)} />
      <V2Share open={share} isOwner={isOwner} onKeep={() => { setShare(false); copyUrl("非公開のままURLをコピーしました"); }} onPublish={publish} onClose={() => setShare(false)} />
    </V2Frame>
  );
}
