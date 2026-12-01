// src/components/clinical/StockShortages.jsx
// Stock shortages (D16): ONE flag per item per branch. Opens when a doctor orders, or a nurse is stopped by, an item with no
// usable stock (or staff tap "Tell the pharmacy"). It closes by itself when usable stock is added.
import { useCallback, useEffect, useState } from "react";
import { getShortages } from "../../api/clinicalApi";
import { bigBtn, fmtDateTime } from "./ui";

export default function StockShortages({ accent = "#16A34A" }) {
  const [status, setStatus] = useState("OPEN");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows((await getShortages(status)).results ?? []); setError(""); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [status]);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ fontSize: 18, fontWeight: 600, color: "#0F172A", margin: 0 }}>Stock shortages</h1>
      <p style={{ fontSize: 13, color: "#94A3B8", margin: "2px 0 16px" }}>
        Items doctors and nurses need but cannot get. Each item appears once; the number shows how many times it was asked for.
        A shortage closes by itself when usable stock is added (priced, approved and not expired).
      </p>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[["OPEN", "Open"], ["RESOLVED", "Resolved"]].map(([k, label]) => (
          <button key={k} onClick={() => setStatus(k)}
            style={{ padding: "9px 16px", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer",
              border: `1.5px solid ${status === k ? accent : "#E2E8F0"}`, background: status === k ? `${accent}12` : "#fff", color: status === k ? accent : "#475569" }}>
            {label}
          </button>
        ))}
        <button onClick={load} style={bigBtn("#fff", accent, { minHeight: 40, border: `1px solid ${accent}55`, marginLeft: "auto" })}>Refresh</button>
      </div>
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, overflowX: "auto" }}>
        {loading ? <p style={{ padding: 30, textAlign: "center", color: "#94A3B8" }}>Loading…</p>
          : rows.length === 0 ? <p style={{ padding: 40, textAlign: "center", color: "#16A34A", fontWeight: 700 }}>{status === "OPEN" ? "✓ No open shortages" : "Nothing resolved yet"}</p>
          : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 760 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "#94A3B8", fontSize: 11, textTransform: "uppercase" }}>
                  {["Item", "Type", "Asked", "First asked by", "Last asked", status === "OPEN" ? "Last reason" : "Resolved"].map((h) => <th key={h} style={{ padding: "10px 12px" }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.flag_id} style={{ borderTop: "1px solid #F1F5F9" }}>
                    <td style={{ padding: "10px 12px", fontWeight: 700 }}>{r.item_name}</td>
                    <td style={{ padding: "10px 12px" }}>{r.kind === "MEDICINE" ? "Medicine" : "Supply"}</td>
                    <td style={{ padding: "10px 12px" }}>
                      <span style={{ padding: "2px 10px", borderRadius: 8, fontWeight: 800, background: r.times_requested > 2 ? "#FEE2E2" : "#FEF3C7", color: r.times_requested > 2 ? "#B91C1C" : "#B45309" }}>{r.times_requested}×</span>
                    </td>
                    <td style={{ padding: "10px 12px" }}>{r.first_raised_by_name || "—"}<div style={{ fontSize: 11, color: "#94A3B8" }}>{fmtDateTime(r.first_raised_at)}</div></td>
                    <td style={{ padding: "10px 12px" }}>{fmtDateTime(r.last_raised_at)}</td>
                    <td style={{ padding: "10px 12px", color: "#475569" }}>
                      {status === "OPEN" ? (r.last_context || "—") : `${fmtDateTime(r.resolved_at)} · ${r.resolved_note || ""}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
    </div>
  );
}
