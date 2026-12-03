import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

function fmtTime(s) {
  if (!s) return "";
  return String(s).replace("T", " ").replace(/\.\d+Z$/, "Z").slice(0, 19);
}

function Rope({ color, label }) {
  return (
    <div className="bag-rope" style={{ "--rope": color }} aria-hidden="true">
      <span className="rope-knot" />
      <span className="rope-line" />
      <span className="rope-word">袋绳色 {color} · {label}</span>
    </div>
  );
}

function Cell({ testid, label, children, note, className = "" }) {
  return (
    <div className={`cell ${className}`} data-testid={testid}>
      <div className="cell-label">{label}</div>
      {children}
      {note ? <div className="cell-note">{note}</div> : null}
    </div>
  );
}

export default function Load() {
  const [snap, setSnap] = useState(null);
  const [delta, setDelta] = useState(8);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastPress, setLastPress] = useState(null);
  const [qianciMsg, setQianciMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api("/负载册7");
      setSnap(d);
    } catch (e) {
      setErr(String(e.message || e));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [load]);

  const run = async (path, body, after) => {
    setErr("");
    setBusy(true);
    try {
      const r = await api(path, { method: "POST", body: JSON.stringify(body) });
      if (r && typeof r.计数后 === "number") setLastPress(r);
      if (after) after(r);
      await load();
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const runQianci = async () => {
    setErr("");
    try {
      const r = await api("/负载册/欠次7甲/对拍", { method: "POST", body: "{}" });
      setQianciMsg(r?.仲裁?.result || "");
      await load();
    } catch (e) {
      setErr(String(e.message || e));
    }
  };

  const four = snap?.四格;
  const sec = snap?.副芯旁读 || {};
  const q = snap?.欠次7甲 || {};
  const half = snap?.半7 || {};
  const count = four?.加压计数 ?? snap?.计数台账?.press_count ?? 0;
  const countPct = Math.max(0, Math.min(100, (count / (snap?.次数阈 || 7)) * 100));
  const receiptClass = four?.回执成功
    ? "ok"
    : four?.回执 && String(four.回执).startsWith("失败")
      ? "bad"
      : "muted";

  return (
    <div className="load-page">
      <h1>负载 · 加压</h1>
      <p className="lead">
        对主芯连按加压，计数到题面次数阈 7；探温最高温同时越过升档阈也只作旁读。
        本条记号「负载计数对探温」钉死只听负载次数。
      </p>
      {err && <div className="err" data-testid="load-err">{err}</div>}

      <div className="card pin-head" data-testid="count-threshold-pin">
        <div className="pin-marker">
          本条记号：<b className="marker-token">{snap?.记号 || "负载计数对探温"}</b>
          <span className="pin-listen-tag">本笔听法：{snap?.听法原文 || "听负载次数"}</span>
        </div>
        <div className="pin-text" data-testid="count-threshold-text">
          {snap?.次数阈原文 || "次数阈旁读原文加载中…"}
        </div>
      </div>

      <div className="row control-row">
        <label className="delta-label">
          每次Δ℃
          <input
            type="number"
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            data-testid="press-delta"
          />
        </label>
        <button
          className="primary"
          onClick={() => run("/负载/加压", { delta_c: Number(delta) })}
          disabled={busy}
          data-testid="btn-press"
        >
          加压
        </button>
        <button
          onClick={() => run("/负载/卸压", { delta_c: Number(delta) })}
          disabled={busy}
          data-testid="btn-depress"
        >
          卸压
        </button>
        <button
          onClick={() => run("/负载/半截回退", {})}
          disabled={busy}
          data-testid="btn-half-rollback"
        >
          半截回退
        </button>
        <button onClick={load} data-testid="btn-load-refresh">刷新</button>
      </div>

      <div className="card book7" data-bag="负载记7" data-testid="book7">
        <Rope color={snap?.册7?.rope_color || "#E8A33D"} label={snap?.册7?.rope_label || "赭黄绳"} />
        <h2>
          负载记7 · 负载册7
          <span className="tag-marker">{snap?.记号 || "负载计数对探温"}</span>
        </h2>
        <div className="four-cells" data-testid="four-cells">
          <Cell testid="cell-count" label="① 加压计数">
            <div className="cell-value">
              <span data-testid="cell-count-value">{four?.加压计数 ?? "-"}</span>
              <span className="cell-sub">/ {snap?.次数阈 ?? 7} 次</span>
            </div>
            <div className="bar"><i style={{ width: `${countPct}%` }} /></div>
            <div className="cell-note" data-testid="count-delta-evidence">
              加压前后差值可抄：
              {lastPress
                ? ` ${lastPress.计数前} → ${lastPress.计数后}（差 ${lastPress.计数差 >= 0 ? "+" : ""}${lastPress.计数差}）`
                : " 每次加压计数 +1（见下方记录计数前/后两列）"}
            </div>
          </Cell>
          <Cell testid="cell-temp" label="② 最高温（探温旁读）">
            <div className="cell-value">
              <span data-testid="cell-temp-value">{four?.最高温?.toFixed?.(1) ?? "-"}</span>
              <span className="cell-sub">℃</span>
            </div>
            <div className={`badge ${snap?.温过升档阈 ? "bad" : "ok"}`} data-testid="temp-over-badge">
              {snap?.温过升档阈
                ? `已越过升档阈 ${Number(snap?.升档阈).toFixed(1)}℃`
                : `未过升档阈 ${Number(snap?.升档阈).toFixed(1)}℃`}
            </div>
            <div className="cell-note">温度再高不改次数听法的放行口径</div>
          </Cell>
          <Cell testid="cell-receipt" label="③ 回执（许写负载庚）">
            <div className={`cell-value receipt ${receiptClass}`} data-testid="cell-receipt-value">
              {four?.回执 ?? "待回执"}
            </div>
            <div className="cell-note">
              听法：<b>{four?.听法 ?? snap?.听法 ?? "次数"}</b>
              {four?.回执载荷 ? ` · 载荷 ${four.回执载荷}` : ""}
            </div>
          </Cell>
          <Cell testid="cell-tier" label="④ 档名（与回执同屏）">
            <div className="cell-value" data-testid="cell-tier-value">{four?.档名 ?? "-"}</div>
            <div className="cell-note">
              {four?.档名钉于回执
                ? `档名钉于该笔回执（${fmtTime(four?.回执时间)}）`
                : `当前档 ${snap?.当前档 ?? "-"}（回执后钉档名）`}
            </div>
          </Cell>
        </div>
        <div className="stamp-line muted" data-testid="stamp-line">
          写前计数拓印：{fmtTime(four?.拓印时间) || "尚未拓印（许写时写前抄入）"}
          {"　｜　"}回执时间：{fmtTime(four?.回执时间) || "—"}
          {"　｜　"}末次加压行：{fmtTime(snap?.册7?.last_press_at) || "—"}
        </div>
        <div className="row">
          <Link className="btn-link primary" to="/admit" data-testid="goto-admit">去许写负载庚 →</Link>
        </div>

        {/* 纸面最后一格：只抄次数阈旁读原文（与题头钉文逐字一致，不掺判词） */}
        <div className="paper-last-cell" data-testid="paper-last-cell">
          <div className="cell-label">纸面最后一格 · 次数阈旁读原文（只抄原文）</div>
          <div className="pin-text" data-testid="paper-threshold-text">
            {snap?.次数阈原文 || "次数阈旁读原文加载中…"}
          </div>
        </div>
      </div>

      <div className="card duipai-cells" data-testid="duipai-three-cells">
        <h2>负载联调三格（对拍）</h2>
        <div className="grid three-grid">
          <div className="card mini-cell" data-testid="lj-cell-1-count">
            <h2>格一 · 只记计数</h2>
            <div className="metric">
              {snap?.计数台账?.press_count ?? 0}
              <span className="muted"> / {snap?.次数阈 ?? 7}</span>
            </div>
            <div className="muted">有效加压计数（卸压/回退可减）</div>
          </div>
          <div className="card mini-cell" data-testid="lj-cell-2-temp">
            <h2>格二 · 只记最高温</h2>
            <div className="metric">{snap?.最高温?.toFixed?.(1) ?? "-"}<span className="muted"> ℃</span></div>
            <div className="muted">探温页最高温同值同刷</div>
          </div>
          <div className="card mini-cell" data-testid="lj-cell-3-qianci">
            <h2>格三 · 核对欠次7甲</h2>
            <div className="metric">
              {q.count_value ?? 6}<span className="muted"> / {q.threshold ?? 7}</span>
              <span className="badge bad">欠次</span>
            </div>
            <div className="muted">
              绳色 {q.rope_color || "#4F9DDE"}（与记7不同）
            </div>
            <button onClick={runQianci} data-testid="btn-qianci-duipai">欠次7甲对拍</button>
            {qianciMsg && <div className="bad" data-testid="qianci-msg">{qianciMsg}</div>}
          </div>
        </div>
      </div>

      <div className="bags-grid">
        <div className="card bag bag-qianci" data-bag="欠次7甲" data-testid="bag-qianci">
          <Rope color={q.rope_color || "#4F9DDE"} label={q.rope_label || "青蓝绳"} />
          <h2>欠次7甲 · 计数不够对照夹具（另袋）</h2>
          <div className="bag-head-line">
            <span className="metric">{q.count_value ?? 6}</span>
            <span className="muted"> / {q.threshold ?? 7} 次</span>
            <span className="badge bad">欠次（{q.count_value ?? 6} &lt; 7）· 不得冒充次数够</span>
          </div>
          <div>最高温：<b>{Number(q.max_celsius ?? 0).toFixed(1)}℃</b>　档名：<b>{q.tier_name || "-"}</b></div>
          <div className={q.receipt_ok ? "ok" : "bad"} data-testid="qianci-receipt">
            对拍回执：{q.receipt || "—"}
          </div>
          <div className="muted bag-note">{q.note}</div>
          <div className="row">
            <button className="primary" onClick={runQianci} data-testid="btn-qianci-bag">重跑欠次7甲对拍</button>
          </div>
        </div>

        <div className="card bag bag-half" data-bag="负载半7" data-testid="bag-half">
          <Rope color={half.rope_color || "#A98BE8"} label={half.rope_label || "紫绳"} />
          <h2>负载半7 · 半截水位袋</h2>
          <div className="bag-head-line">
            <span className="metric">{half.count_value ?? 0}</span>
            <span className="muted"> / 7</span>
            <span className="badge">{half.water_pct ?? 0}% 水位</span>
          </div>
          <div className="bar water-bar"><i style={{ width: `${half.water_pct ?? 0}%` }} /></div>
          <div className="muted" data-testid="half-state">{half.half_state || "空水位"}</div>
          <div className="row">
            <button onClick={() => run("/负载/半截回退", {})} data-testid="btn-half-rollback-bag">
              半截加压回退（水位同回）
            </button>
          </div>
        </div>

        <div className="card bag bag-secondary" data-testid="bag-secondary">
          <h2>副芯壳温旁读</h2>
          <div className="metric">{sec.壳温?.toFixed?.(1) ?? "-"}<span className="muted"> ℃</span></div>
          <div className="muted">
            副芯最高 {sec.最高温?.toFixed?.(1) ?? "-"}℃ · 副芯加压计数 {sec.加压计数 ?? 0}
          </div>
          <div className="side-diff" data-testid="secondary-diff">
            副芯旁读差记作 <b className="diff-zero">{sec.旁读差记号 || "〇"}</b>
            （差值 {sec.旁读差 ?? 0}℃ · 基线 {sec.基线壳温 ?? 41.0}℃）
          </div>
          <div className="muted">主芯加压只写主芯，副芯壳温不被带走。</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h2>加压记录（含加压前后计数差值）</h2>
        <table>
          <thead>
            <tr>
              <th>动作</th><th>Δ℃</th><th>计数前</th><th>计数后</th><th>结果</th><th>时间</th>
            </tr>
          </thead>
          <tbody>
            {(snap?.加压记录 || []).map((r) => (
              <tr
                key={r.id}
                className={r.action === "加压" ? "row-press" : r.action === "卸压" ? "row-rollback" : ""}
                data-testid={`load-row-${r.id}`}
              >
                <td>{r.action}</td>
                <td>{r.delta_c}</td>
                <td>{r.count_before ?? 0}</td>
                <td>{r.count_after ?? 0}</td>
                <td>{r.result}</td>
                <td title={r.at}>{fmtTime(r.at)}</td>
              </tr>
            ))}
            {!(snap?.加压记录 || []).length && (
              <tr><td colSpan={6} className="muted">暂无加压记录</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
