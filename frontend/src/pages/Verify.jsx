import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";

function fmtTime(s) {
  if (!s) return "";
  return String(s).replace("T", " ").replace(/\.\d+Z$/, "Z").slice(0, 19);
}

export default function Verify() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setData(await api("/烫核"));
    } catch (e) {
      setErr(String(e.message || e));
    }
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [load]);

  const four = data?.册7四格;

  return (
    <div>
      <h1>烫核</h1>
      <p className="lead">
        探温、档位、预算、冷却投影与负载册7四格放在一屏；本核与负载、探温、档位、许写、烫迹同刷。
      </p>
      {err && <div className="err">{err}</div>}
      <div className="grid">
        <div className="card"><h2>档位</h2><div className="metric" data-testid="verify-tier">{data?.档位 ?? "-"}</div></div>
        <div className="card"><h2>最高℃</h2><div className="metric" data-testid="verify-max">{data?.最高?.toFixed?.(1) ?? "-"}</div></div>
        <div className="card"><h2>预算</h2><div className="metric">{data?.预算 ? `${data.预算[0]}/${data.预算[1]}` : "-"}</div></div>
      </div>

      <div className="card book7 verify-book" style={{ marginTop: 12 }} data-testid="verify-book7">
        <h2>
          负载册7 · 四格同窗
          <span className="tag-marker">{data?.记号 || "负载计数对探温"} · 听法 {data?.听法 || "次数"}</span>
        </h2>
        <div className="four-cells compact">
          <div className="cell"><div className="cell-label">加压计数</div>
            <div className="cell-value">{four?.加压计数 ?? "-"}<span className="cell-sub">/{four?.次数阈 ?? 7}</span></div>
          </div>
          <div className="cell"><div className="cell-label">最高温</div>
            <div className="cell-value">{four?.最高温?.toFixed?.(1) ?? "-"}<span className="cell-sub">℃</span></div>
          </div>
          <div className="cell"><div className="cell-label">回执</div>
            <div className={`cell-value ${four?.回执成功 ? "ok" : four?.回执 && String(four.回执).startsWith("失败") ? "bad" : "muted"}`}>
              {four?.回执 ?? "-"}
            </div>
          </div>
          <div className="cell"><div className="cell-label">档名</div>
            <div className="cell-value">{four?.档名 ?? "-"}</div>
            <div className="cell-note">{four?.档名钉于回执 ? `钉于回执 ${fmtTime(four?.回执时间)}` : "当前档"}</div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h2>投影</h2>
        <table>
          <thead><tr><th>种类</th><th>投影</th><th>时间</th></tr></thead>
          <tbody>
            {(data?.投影 || []).map((r) => (
              <tr key={r.id}><td>{r.kind}</td><td>{r.projection}</td><td>{r.at.replace("T", " ").replace(/\.\d+Z$/, "")}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row"><button onClick={load}>刷新烫核</button></div>
    </div>
  );
}
