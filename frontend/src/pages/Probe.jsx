import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";

export default function Probe() {
  const [data, setData] = useState(null);
  const [rules, setRules] = useState(null);
  const [err, setErr] = useState("");
  const [frame, setFrame] = useState(0);

  const load = useCallback(async () => {
    try {
      const [d, r] = await Promise.all([api("/探温"), api("/温规")]);
      setData(d);
      setRules(r.温规);
      setFrame((f) => f + 1);
    } catch (e) {
      setErr(String(e.message || e));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [load]);

  const max = data?.最高 ?? 0;
  const up = Number(rules?.up_celsius ?? 70);
  const over = max >= up;
  const pct = Math.max(0, Math.min(100, ((max - 20) / 80) * 100));

  return (
    <div>
      <h1>探温</h1>
      <p className="lead">
        看各探头当前温度与最高温。最高温越过升档阈只作「负载计数对探温」的旁读，
        回执口径由负载册7钉死，连续刷新多帧不翻听。
      </p>
      {err && <div className="err">{err}</div>}
      <div className="row probe-frame-row">
        <span className="frame-tag" data-testid="probe-frame">探温帧 #{frame}</span>
        <span className={`badge ${over ? "bad" : "ok"}`} data-testid="probe-over-badge">
          最高 {Number(max).toFixed(1)}℃ {over ? `≥ 升档阈 ${up}℃（过阈旁读）` : `< 升档阈 ${up}℃`}
        </span>
        <button onClick={load} data-testid="btn-probe-refresh">刷新探温</button>
      </div>
      <div className="grid">
        <div className="card">
          <h2>最高℃</h2>
          <div className="metric" data-testid="probe-max">{max?.toFixed?.(1) ?? "-"}</div>
          <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${pct}%` }} /></div>
          <div className="muted" style={{ marginTop: 8 }}>板芯 {data?.板芯 ?? "-"} · 升档阈 {up}℃</div>
        </div>
        {(data?.探头 || []).map((p) => (
          <div className="card" key={p.id} data-testid={`probe-${p.name}`}>
            <h2>{p.name}</h2>
            <div className="metric">{Number(p.celsius).toFixed(1)}</div>
            <div className="muted">存活 {p.alive} · {p.at.replace("T", " ").replace(/\.\d+Z$/, "")}</div>
          </div>
        ))}
      </div>
      <div className="row"><button onClick={load}>刷新</button></div>
    </div>
  );
}
