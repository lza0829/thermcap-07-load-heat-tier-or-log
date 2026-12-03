import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";

function fmtTime(s) {
  if (!s) return "";
  return String(s).replace("T", " ").replace(/\.\d+Z$/, "Z").slice(0, 19);
}

export default function Admit() {
  const [data, setData] = useState(null);
  const [payload, setPayload] = useState("负载庚");
  const [last, setLast] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api("/许写"));
    } catch (e) {
      setErr(String(e.message || e));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [load]);

  const submit = async () => {
    setErr("");
    setBusy(true);
    try {
      const r = await api("/许写", { method: "POST", body: JSON.stringify({ payload }) });
      setLast(r);
      await load();
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const lastOk = last && String(last.结果).startsWith("成功");

  return (
    <div>
      <h1>许写</h1>
      <p className="lead">
        按题面记号「负载计数对探温」，本笔只听负载次数：计数到 7 即放行落点，
        探温过阈只作旁读；回执与档名同屏，口径连续两笔不翻听。
      </p>
      {err && <div className="err" data-testid="admit-err">{err}</div>}
      <div className="row">
        <input
          value={payload}
          onChange={(e) => setPayload(e.target.value)}
          data-testid="admit-payload"
        />
        <button className="primary" onClick={submit} disabled={busy} data-testid="btn-admit">
          申请许写
        </button>
        <button onClick={load} data-testid="btn-admit-refresh">刷新</button>
      </div>

      {last && (
        <div className="card receipt-nail" data-testid="admit-receipt">
          <h2>
            最近回执 · 回执与档名同屏
            <span className="tag-listen" data-testid="receipt-listen">
              只支持一种听法：{last.听法}（{last.记号}）
            </span>
          </h2>
          <div className={`result-line ${lastOk ? "ok" : "bad"}`} data-testid="admit-result">
            {last.结果}
          </div>
          <div className="four-cells compact" data-testid="receipt-four">
            <div className="cell" data-testid="receipt-cell-result">
              <div className="cell-label">回执</div>
              <div className={`cell-value ${lastOk ? "ok" : "bad"}`}>{last.结果}</div>
            </div>
            <div className="cell" data-testid="receipt-cell-tier">
              <div className="cell-label">档名</div>
              <div className="cell-value">{last.档位}</div>
              <div className="cell-note">回执所见档（对拍档名）</div>
            </div>
            <div className="cell" data-testid="receipt-cell-count">
              <div className="cell-label">加压计数</div>
              <div className="cell-value">{last.计数} <span className="cell-sub">/ {last.次数阈}</span></div>
            </div>
            <div className="cell" data-testid="receipt-cell-temp">
              <div className="cell-label">最高温旁读</div>
              <div className="cell-value">{Number(last.最高温).toFixed(1)}<span className="cell-sub">℃</span></div>
              <div className={`cell-note ${last.温过升档阈 ? "bad" : "ok"}`}>
                {last.温过升档阈 ? "已过升档阈（旁读，不改本笔口径）" : "未过升档阈"}
              </div>
            </div>
          </div>
          <div className="muted" data-testid="receipt-meta">
            听法原文：{last.听法原文}　·　预算余 {last.预算余}　·
            {last.落点成功 ? "已成功落点" : "未落点（拒写）"}
          </div>
        </div>
      )}

      <div className="card" style={{ marginTop: 12 }}>
        <h2>落点</h2>
        <table>
          <thead><tr><th>键</th><th>值</th></tr></thead>
          <tbody>
            {(data?.落点 || []).map((r) => <tr key={r.key} data-testid={`landing-${r.key}`}><td>{r.key}</td><td>{r.value}</td></tr>)}
          </tbody>
        </table>
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <h2>回执列表（连续两笔同听法，不翻听）</h2>
        <table>
          <thead>
            <tr><th>结果</th><th>载荷</th><th>听法</th><th>计数</th><th>最高温</th><th>所见档</th><th>预算后</th><th>时间</th></tr>
          </thead>
          <tbody>
            {(data?.回执 || []).map((r) => (
              <tr key={r.id} data-testid={`write-row-${r.id}`}>
                <td className={String(r.result).startsWith("成功") ? "ok" : "bad"}>{r.result}</td>
                <td>{r.payload}</td>
                <td><span className="tag-listen small">{r.listen_mode || "次数"}</span></td>
                <td>{r.count_at_write ?? 0}</td>
                <td>{r.max_c_at_write ?? "-"}</td>
                <td>{r.tier_seen}</td>
                <td>{r.budget_after}</td>
                <td title={r.at}>{fmtTime(r.at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
