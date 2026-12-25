import { useState } from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import V2Frame from "@/components/V2Frame";
import ClaimLegacy from "@/components/ClaimLegacy";
import ImportRow from "@/components/ImportRow";
import useSheets from "@/components/useSheets";
import { parseAny, saveEntry } from "@/lib/importer";
import { invalidateSheets } from "@/lib/sheets";
import V2Loading from "@/components/V2Loading";

let seq = 0;

// 人物照会DB v2 取り込み（JSONファイル・貼り付け・ココフォリアのコマ）
export default function V2Import() {
  const { data } = useSheets();
  const [rows, setRows] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const addText = (src, file) => {
    const mine = data?.mine || [];
    const add = parseAny(src).map((e) => {
      const key = `r${++seq}`;
      if (e.error) return { key, error: e.error, file };
      const dups = mine.filter((x) => x.t === e.sheetType && (x.r.name || "").trim() === e.name).map((x) => x.r);
      return { key, ...e, file, dups, on: true, action: "create", target: dups[0]?.id || "", status: "" };
    });
    setRows((r) => [...r, ...add]);
    return add;
  };
  const onFiles = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    for (const f of files) addText(await f.text().catch(() => ""), f.name);
  };
  const onPaste = () => {
    if (!text.trim()) return;
    const a = addText(text);
    if (a.some((x) => !x.error)) setText("");
  };
  const fromClip = async () => {
    try { const s = await navigator.clipboard.readText(); if (s.trim()) { addText(s); return; } } catch { /* 下へ */ }
    toast.error("クリップボードを読めませんでした。下の欄に貼り付けてください");
  };
  const set = (key, p) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const targets = rows.filter((x) => !x.error && x.on && x.status !== "done");

  const run = async () => {
    setBusy(true);
    let ok = 0;
    for (const row of targets) {
      try {
        const id = await saveEntry(row, data.mine);
        set(row.key, { status: "done", savedId: id }); ok++;
      } catch (e) {
        set(row.key, { status: "error", msg: e?.message || "通信を確かめてください" });
      }
    }
    invalidateSheets();
    setBusy(false);
    if (ok === targets.length) toast.success(`${ok}件を取り込みました`);
    else toast.error(`${targets.length - ok}件を保存できませんでした`);
  };

  return (
    <V2Frame user={data?.user}>
      <div className="wrap narrow imp">
        <h1 className="ttl2">シートを取り込む</h1>
        {!data ? <V2Loading msg="取り込みの準備をしています" steps={["台帳に接続", "本人確認", "端末を準備"]} /> : !data.user ? (
          <div className="sec">
            <p className="lead">取り込んだシートはあなたのものとして保存されるので、ログインが必要です。</p>
            <Link className="btn fill press" to="/login?next=%2Fimport">ログインする</Link>
          </div>
        ) : (
          <>
            <p className="lead">このサイトで書き出したJSON（1件・まとめて）と、ココフォリアのコマを読み込めます。取り込んだシートは非公開で追加されます。</p>
            <h3 className="bar">LEGACY<span>旧サイトから引き継ぐ</span></h3>
            <ClaimLegacy />
            <h3 className="bar">FILE<span>ファイルから</span></h3>
            <label className="drop">
              <input type="file" accept=".json,application/json" multiple onChange={onFiles} />
              <b>JSONファイルを選ぶ</b><small>複数まとめて選べます</small>
            </label>
            <h3 className="bar">PASTE<span>コピーした内容から</span></h3>
            <button type="button" className="btn press" onClick={fromClip}>クリップボードから読み込む</button>
            <textarea className="ta mono" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="ココフォリアでコマをコピーした内容や、JSONの中身をここに貼り付けても読み込めます" aria-label="貼り付ける内容" style={{ marginTop: 8 }} />
            <button type="button" className="btn press" onClick={onPaste} disabled={!text.trim()} style={{ marginTop: 8, width: "100%" }}>貼り付けた内容を読み込む</button>
            {rows.length > 0 && (
              <>
                <h3 className="bar">CHECK<span>取り込む内容の確認</span></h3>
                <ul className="irs">{rows.map((r) => <ImportRow key={r.key} row={r} set={(p) => set(r.key, p)} remove={() => setRows((x) => x.filter((y) => y.key !== r.key))} />)}</ul>
              </>
            )}
          </>
        )}
      </div>
      {targets.length > 0 && (
        <div className="selbar on"><div className="wrap">
          <p><b className="num">{targets.length}</b>件を取り込みます<span>上書き{targets.filter((x) => x.action === "update").length}件・追加{targets.filter((x) => x.action !== "update").length}件</span></p>
          <button type="button" className="fill press" onClick={run} disabled={busy}>{busy ? "取り込み中…" : "取り込む"}</button>
        </div></div>
      )}
    </V2Frame>
  );
}
