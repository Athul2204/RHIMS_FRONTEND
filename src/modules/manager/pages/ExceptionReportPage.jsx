// src/modules/manager/pages/ExceptionReportPage.jsx — Stage 9 (H10): the day's exceptions in one place.
import { useCallback, useEffect, useState } from "react";
import { downloadExceptionReportCsv, getExceptionReport } from "../../../api/exceptionReportApi";
import { SaveStatus, bigBtn, fmtDateTime } from "../../../components/clinical/ui";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";

const money = (v) => (v == null ? "" : `₹${Number(v).toFixed(2)}`);
const todayLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const th = { padding: "6px 8px", fontWeight: 600, whiteSpace: "nowrap" };
const td = { padding: "6px 8px", verticalAlign: "top" };

function Category({ id, cat }) {
  return (
    <section id={`cat-${id}`} aria-label={cat.label} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14, marginBottom: 12 }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>{cat.label} <span style={{ color: "#64748B", fontWeight: 500 }}>({cat.count})</span></h3>
      {cat.count === 0 && <p style={{ margin: 0, fontSize: 13, color: "#94A3B8" }}>None on this day.</p>}
      {cat.count > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 720 }}>
            <thead><tr style={{ textAlign: "left", background: "#F8FAFC" }}>
              <th style={th}>Time</th><th style={th}>Who</th><th style={th}>Original entry by</th><th style={th}>Patient / bill</th><th style={th}>Reason</th><th style={th}>Detail</th><th style={{ ...th, textAlign: "right" }}>Amount</th>
            </tr></thead>
            <tbody>
              {cat.rows.map((r, i) => (
                <tr key={`${r.time}-${i}`} style={{ borderTop: "1px solid #F1F5F9" }}>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDateTime(r.time)}</td>
                  <td style={td}>{r.actor || "—"}</td>
                  <td style={td}>{r.original_actor || "—"}</td>
                  <td style={td}>{r.reference}</td>
                  <td style={td}>{r.reason || "—"}</td>
                  <td style={{ ...td, color: "#475569" }}>{r.detail}</td>
                  <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>{money(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {cat.truncated && <p style={{ fontSize: 12, color: "#92400E", margin: "6px 0 0" }}>Only the first {cat.rows.length} of {cat.count} rows are listed here; download the CSV for the same limit, or pick a narrower day.</p>}
        </div>
      )}
    </section>
  );
}

export default function ExceptionReportPage() {
  const [date, setDate] = useState(todayLocal());
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { setData(await getExceptionReport(date)); } catch (e) { setData(null); setError(e.message); }
  }, [date]);
  useEffect(() => { load(); }, [load]);
  const csv = useSafeSubmit(() => downloadExceptionReportCsv(date));

  return (
    <div style={{ padding: 16, maxWidth: 1100 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Exception Report</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>
        Everything unusual on one day: backdated entries, voids, refunds, waivers, credit approvals, nurse-added procedures, allergy overrides and controlled-drug entries. Read here or download; nothing is emailed.
      </p>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <label style={{ fontSize: 13, fontWeight: 600 }}>Day <input type="date" value={date} max={todayLocal()} onChange={(e) => e.target.value && setDate(e.target.value)}
          style={{ marginLeft: 6, minHeight: 38, padding: "0 8px", borderRadius: 8, border: "1px solid #CBD5E1" }} /></label>
        <button onClick={load} style={bigBtn("#fff", "#0F766E", { border: "1px solid #99F6E4", minHeight: 38, padding: "2px 14px", fontSize: 13 })}>Refresh</button>
        <button onClick={() => csv.run({})} disabled={csv.busy || !data} style={bigBtn("#0F766E", "#fff", { minHeight: 38, padding: "2px 14px", fontSize: 13 })}>{csv.busy ? "Preparing…" : "Download CSV"}</button>
      </div>
      <SaveStatus busy={false} error={csv.error} network={csv.network} saved={false} onRetry={() => csv.run({})} />
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!data && !error && <p style={{ fontSize: 13 }}>Loading…</p>}
      {data && (
        <>
          <div role="list" aria-label="Counts per category" style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: 14 }}>
            {Object.entries(data.categories).map(([id, c]) => (
              <a key={id} role="listitem" href={`#cat-${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                style={{ textDecoration: "none", background: c.count ? "#FFF7ED" : "#F8FAFC", border: `1px solid ${c.count ? "#FDBA74" : "#E2E8F0"}`, borderRadius: 6, padding: "10px 12px", color: "#0F172A", minHeight: 44 }}>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{c.count}</div>
                <div style={{ fontSize: 12, color: "#475569" }}>{c.label}</div>
              </a>
            ))}
          </div>
          <p style={{ fontSize: 13, margin: "0 0 10px" }}><b>{data.total}</b> exception{data.total === 1 ? "" : "s"} on {data.date}.</p>
          {Object.entries(data.categories).map(([id, c]) => <Category key={id} id={id} cat={c} />)}
        </>
      )}
    </div>
  );
}
