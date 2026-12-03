import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";

function fmtTime(s) {
  if (!s) return "";
  return String(s).replace("T", " ").replace(/\.\d+Z$/, "Z").slice(0, 19);
}

const LANE_KINDS = new Set(["加压", "卸压", "半截回退", "许写", "欠次7甲对拍"]);

export default function Trail() {
  const [data, setData] = useState(null);
  const [book, setBook] = useState(null);
  const [filter, setFilter] = useState("全部");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const [ev, bk] = await Promise.all([api("/烫迹"), api("/负载册7")]);
      setData(ev);
      setBook(bk);
    } catch (e) {
      setErr(String(e.message || e));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [load]);

  const all = data?.事件 || [];
  const rows = all.filter((r) => {
    if (filter === "加压") return r.kind === "加压" || r.kind === "卸压" || r.kind === "半截回退";
    if (filter === "许写") return r.kind === "许写";
    return true;
  });
  const four = book?.四格;

  return (
    <div>
      <h1>烫迹</h1>
      <p className="lead">
        加压事件行与许写回执在同一条烫迹流水、同一侧表内；加压行时间与写前计数拓印的先后可按时间列核对。
      </p>
      {err && <div className="err">{err}</div>}

      <div className="card stamp-line" data-testid="trail-stamp-line">
        <span>记号 <b>{book?.记号 || "负载计数对探温"}</b> · 听法 <b>{book?.听法 || "次数"}</b></span>
        <span>写前计数拓印：<b>{fmtTime(four?.拓印时间) || "—"}</b></span>
        <span>末次加压行：<b>{fmtTime(book?.册7?.last_press_at) || "—"}</b></span>
        <span>回执时间：<b>{fmtTime(four?.回执时间) || "—"}</b></span>
      </div>

      <div className="row">
        {["全部", "加压", "许写"].map((f) => (
          <button
            key={f}
            className={filter === f ? "primary" : ""}
            onClick={() => setFilter(f)}
            data-testid={`trail-filter-${f}`}
          >
            {f === "加压" ? "只看加压行" : f === "许写" ? "只看许写回执" : "全部同屏"}
          </button>
        ))}
        <button onClick={load}>刷新</button>
      </div>

      <div className="card trail-same-side" data-testid="trail-table-card">
        <h2>烫迹流水 · 加压行与回执同侧</h2>
        <table data-testid="trail-table">
          <thead>
            <tr><th>侧</th><th>种类</th><th>详情</th><th>时间</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className={
                  r.kind === "加压" ? "row-press"
                  : r.kind === "许写" ? "row-receipt"
                  : r.kind === "欠次7甲对拍" ? "row-qianci"
                  : r.kind === "卸压" || r.kind === "半截回退" ? "row-rollback"
                  : ""
                }
                data-testid={`trail-row-${r.id}`}
              >
                <td>
                  {LANE_KINDS.has(r.kind)
                    ? <span className={`lane-tag lane-${r.kind === "许写" ? "receipt" : "press"}`}>负载册7同侧</span>
                    : <span className="muted">—</span>}
                </td>
                <td>{r.kind}</td>
                <td className="detail-cell">{r.detail}</td>
                <td title={r.at} data-testid={`trail-time-${r.id}`}>{fmtTime(r.at)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="muted">暂无事件</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
