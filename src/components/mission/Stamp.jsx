import { STATUS } from "@/lib/missions";

// 任務の状態の印（募集中だけ朱で目立たせる）
export default function MissionStamp({ s }) {
  return <span className={`mst ${s}`}>{STATUS[s]?.n || s}</span>;
}
