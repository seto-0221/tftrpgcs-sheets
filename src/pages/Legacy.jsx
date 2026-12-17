import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import V2Frame from "@/components/V2Frame";
import { getByLegacyId, sheetPath } from "@/lib/sheets";

// 旧サイトのURL（/CharacterSheet?id=… や /KaiSheet?id=…）を新しいシートへ転送する
export default function Legacy() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [miss, setMiss] = useState(false);
  useEffect(() => {
    const id = sp.get("id");
    if (!id) return setMiss(true);
    getByLegacyId(id).then((x) => (x ? nav(sheetPath(x.kind, x.id), { replace: true }) : setMiss(true)), () => setMiss(true));
  }, [sp, nav]);
  return (
    <V2Frame>
      {!miss ? <p className="loading">REDIRECTING…</p> : (
        <div className="wrap narrow" style={{ padding: "48px 16px 80px" }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>シートが見つかりません</h1>
          <p style={{ color: "var(--sub)", margin: "0 0 20px" }}>旧サイトのリンクです。まだ移っていないか、非公開のシートの可能性があります。</p>
          <Link className="btn press" to="/">ホームへ</Link>
        </div>
      )}
    </V2Frame>
  );
}
