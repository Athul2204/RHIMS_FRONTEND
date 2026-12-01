// src/components/clinical/StayChargesOverview.jsx
// Stage 5B (H4) — active stays with their HELD doctor-visit / nursing charges (not yet billed). Used by the pharmacy
// (can void) and reception (read-only). Also shows when the nightly nursing job last ran.
import { useCallback, useEffect, useState } from "react";
import { getStayChargesOverview } from "../../api/serviceChargesApi";
import StayServiceCharges from "./StayServiceCharges";
import { bigBtn, fmtDateTime, inputStyle } from "./ui";

const rs = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function StayChargesOverview({ canVoid = false, accent = "#16A34A" }) {
  const [rows, setRows] = useState(null);
  const [job, setJob] = useState(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { const d = await getStayChargesOverview(search ? { search } : {}); setRows(d.results); setJob(d.job); setError(""); }
    catch (e) { setError(e.message); }
  }, [search]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Stay service charges</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>
        Doctor visits and nursing care held on each stay's account. They are added to the discharge bill only — never to daily bills.
      </p>
      {job && (
        <div style={{ fontSize: 12, marginBottom: 10, color: job.status === "FAILED" ? "#B91C1C" : "#64748B" }}>
          Nightly nursing job: {job.status === "NEVER_RUN" ? "has not run yet" : `${job.status === "OK" ? "last ran" : "FAILED, last ran"} ${fmtDateTime(job.last_run_at)}`}{job.summary ? ` — ${job.summary}` : ""}
        </div>
      )}
      <input placeholder="Search patient, MRD or stay number…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...inputStyle, maxWidth: 360, marginBottom: 12 }} />
      {error && <p role="alert" style={{ color: "#B91C1C" }}>{error} <button onClick={load} style={bigBtn(accent)}>Retry</button></p>}
      {rows && rows.length === 0 && <p style={{ color: "#64748B" }}>No active stays.</p>}
      <div style={{ display: "grid", gap: 10 }}>
        {(rows || []).map((r) => (
          <div key={r.stay_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 700 }}>{r.patient_name} <span style={{ color: "#64748B", fontWeight: 500 }}>· {r.stay_number}</span></div>
                <div style={{ fontSize: 12, color: "#64748B" }}>{r.patient_mrd ? `MRD ${r.patient_mrd} · ` : ""}since {fmtDateTime(r.started_at)}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 12, color: "#64748B" }}>Held charges, not yet billed</div>
                <div style={{ fontWeight: 800 }}>{rs(r.held_totals.grand_total)}</div>
              </div>
              <button onClick={() => setOpen(open === r.stay_id ? null : r.stay_id)} style={bigBtn("#fff", accent, { border: `1.5px solid ${accent}55`, minHeight: 38 })}>
                {open === r.stay_id ? "Hide" : "Details"}
              </button>
            </div>
            {open === r.stay_id && <div style={{ marginTop: 12 }}><StayServiceCharges stayId={r.stay_id} canVoid={canVoid} /></div>}
          </div>
        ))}
      </div>
    </div>
  );
}
