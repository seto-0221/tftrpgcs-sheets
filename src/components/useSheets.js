import { useEffect, useState } from "react";
import { loadSheets, onSheetsChanged } from "@/lib/sheets";

// 公開シートと自分のシートを読み込む（ページをまたいで使い回す）
export default function useSheets() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    loadSheets().then((d) => live && setData(d), (e) => live && setError(e));
    return () => { live = false; };
  }, [tick]);
  // 引き継ぎなどでシートが変わったら読み直す
  useEffect(() => onSheetsChanged(() => setTick((n) => n + 1)), []);
  return { data, error, reload: () => setTick((n) => n + 1) };
}
