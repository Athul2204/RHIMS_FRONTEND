// src/components/clinical/ReconciliationPanel.jsx — Stage 9: one component, used by the pharmacist and the manager.
// Per kind: status badge (text + symbol, never colour alone), last run, problem count, problems table with a deep link, "Run now".
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RECON_KINDS, getReconciliation, getReconciliationHistory, runReconciliationNow } from "../../api/reconciliationApi";
import { SaveStatus, bigBtn, fmtDateTime } from "./ui";
import useSafeSubmit from "./useSafeSubmit";

const STATUS = {
  CLEAN:    { label: "Clean",         symbol: "✓", bg: "#DCFCE7", fg: "#166534" },
  MISMATCH: { label: "Mismatch",      symbol: "▲", bg: "#FEE2E2", fg: "#991B1B" },
  FAILED:   { label: "Failed to run", symbol: "✕", bg: "#FEF3C7", fg: "#92400E" },
  NONE:     { label: "Never run",     symbol: "–", bg: "#F1F5F9", fg: "#475569" },
};

export const StatusBadge = ({ status }) => {
  const s = STATUS[status] || STATUS.NONE;
  return <span style={{ background: s.bg, color: s.fg, fontWeight: 700, fontSize: 12, padding: "3px 10px", borderRadius: 999, whiteSpace: "nowrap" }}>{s.symbol} {s.label}</span>;
};

// Where a problem's reference leads. Only pages that exist for the role are linked; otherwise no link.
export function linkFor(ref = {}, role) {
  if (role === "pharmacist") {
    if (ref.bill_id) return { to: `/pharmacy/bills/print/${ref.bill_id}`, label: "Open bill" };
    if (ref.payment) return { to: `/pharmacy/receipt/${ref.payment}`, label: "Open receipt" };
    if (ref.line || ref.stock_log || ref.usage_log || ref.completion) return { to: "/pharmacy/treatment-bills", label: "Treatment bills" };
    if (ref.batch) return { to: "/pharmacy/stock", label: "Stock & batches" };
    if (ref.account || ref.account_id) return { to: "/pharmacy/settlement", label: "Collect payment" };
  }
  if (role === "manager") {
    if (ref.bill_id) return { to: "/manager/bills", label: "Bills overview" };
    if (ref.account_id) return { to: "/manager/credit", label: "Credit accounts" };
  }
  return null;
}

function KindCard({ kind, title, hint, run, role, onRan }) {
  const submit = useSafeSubmit(() => runReconciliationNow(kind));
  const go = async () => { const r = await submit.run({}); if (r) onRan(r.kinds); };
  const problems = run?.problems || [];
  return (
    <section style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14, marginBottom: 12 }} aria-label={`${title} reconciliation`}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
        <StatusBadge status={run ? run.status : "NONE"} />
        <span style={{ fontSize: 12.5, color: "#64748B" }}>
          {run ? <>Last run {fmtDateTime(run.started_at)} · {run.trigger === "SCHEDULED" ? "nightly" : `by ${run.run_by || "a user"}`} · <b>{run.problem_count}</b> problem{run.problem_count === 1 ? "" : "s"}</> : "No run recorded yet"}
        </span>
        <span style={{ flex: 1 }} />
        <button onClick={go} disabled={submit.busy} style={bigBtn("#0F766E", "#fff", { minHeight: 38, padding: "2px 16px", fontSize: 13 })}>{submit.busy ? "Running…" : "Run now"}</button>
      </div>
      <p style={{ margin: "4px 0 0", fontSize: 12, color: "#94A3B8" }}>{hint}</p>
      <SaveStatus {...submit} onRetry={go} />
      {run && run.problem_count > 0 && (
        <div style={{ overflowX: "auto", marginTop: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 520 }}>
            <thead><tr style={{ textAlign: "left", background: "#F8FAFC" }}><th style={th}>Code</th><th style={th}>What is wrong</th><th style={th}>Go to</th></tr></thead>
            <tbody>
              {problems.map((p, i) => {
                const l = linkFor(p.ref, role);
                return (
                  <tr key={`${p.code}-${i}`} style={{ borderTop: "1px solid #F1F5F9" }}>
                    <td style={{ ...td, fontFamily: "monospace", whiteSpace: "nowrap" }}>{p.code}</td>
                    <td style={td}>{p.message}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{l ? <Link to={l.to}>{l.label} →</Link> : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {run.truncated && <p style={{ fontSize: 12, color: "#92400E", margin: "6px 0 0" }}>Only the first {problems.length} of {run.problem_count} problems are listed. Fix these and run again.</p>}
        </div>
      )}
      {run && run.status === "CLEAN" && <p style={{ fontSize: 13, color: "#166534", margin: "8px 0 0" }}>✓ Everything agrees.</p>}
    </section>
  );
}
const th = { padding: "6px 8px", fontWeight: 600 };
const td = { padding: "6px 8px", verticalAlign: "top" };

export default function ReconciliationPanel({ role }) {
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const [d, h] = await Promise.all([getReconciliation(), getReconciliationHistory({ limit: 15 })]);
      setData(d); setHistory(h.results || []); setError("");
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const merge = (kinds) => { setData((d) => ({ ...d, kinds: { ...d.kinds, ...kinds } })); getReconciliationHistory({ limit: 15 }).then((h) => setHistory(h.results || [])).catch(() => {}); };

  return (
    <div style={{ padding: 16, maxWidth: 1000 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Reconciliation</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>
        These checks run every night and compare stock, money and bills against each other. A mismatch also raises an alert on the bell.
        {data?.last_scheduled_run_at ? <> Nightly job last ran <b>{fmtDateTime(data.last_scheduled_run_at)}</b>.</> : <> <b>The nightly job has not run yet.</b></>}
      </p>
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error} <button onClick={load} style={bigBtn("#fff", "#0F766E", { border: "1px solid #99F6E4", minHeight: 32, padding: "2px 12px", fontSize: 12 })}>Retry</button></p>}
      {!data && !error && <p style={{ fontSize: 13 }}>Loading…</p>}
      {data && RECON_KINDS.map(([k, title, hint]) => <KindCard key={k} kind={k} title={title} hint={hint} run={data.kinds[k]} role={role} onRan={merge} />)}
      {history.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Recent runs ({history.length})</summary>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, marginTop: 6, minWidth: 420 }}>
              <thead><tr style={{ textAlign: "left", background: "#F8FAFC" }}><th style={th}>When</th><th style={th}>Check</th><th style={th}>Result</th><th style={th}>Problems</th><th style={th}>Started by</th></tr></thead>
              <tbody>{history.map((r) => (
                <tr key={r.run_id} style={{ borderTop: "1px solid #F1F5F9" }}>
                  <td style={td}>{fmtDateTime(r.started_at)}</td><td style={td}>{r.kind}</td><td style={td}><StatusBadge status={r.status} /></td>
                  <td style={td}>{r.problem_count}</td><td style={td}>{r.trigger === "SCHEDULED" ? "nightly job" : r.run_by || "—"}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
