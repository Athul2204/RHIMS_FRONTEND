// src/components/clinical/DischargeBoard.jsx — Stage 8: who is waiting to leave, and is the payment gate clear?
// Used by the pharmacy (collect payment, ask for a waiver) and reception (see Cleared / Pending, ask for a waiver).
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getDischargeBoard } from "../../api/dischargeApi";
import { bigBtn, fmtDateTime } from "./ui";
import WaiverRequestModal from "./WaiverRequestModal";

const OUTCOME = { DISCHARGED: "Discharged", LAMA: "LAMA", REFERRED: "Referred", DECEASED: "Deceased" };
const money = (v) => `₹${Number(v ?? 0).toFixed(2)}`;

export default function DischargeBoard({ settlementPath, title = "Discharges in progress" }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [waive, setWaive] = useState(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    try { setRows((await getDischargeBoard()).results); setError(""); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>{title}</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>
        A patient can leave only when everything is paid, or a manager has approved credit or a waiver. <b>Cleared</b> means the doctor can complete the discharge.
      </p>
      {toast && <div role="status" style={{ background: "#D1FAE5", color: "#047857", padding: "8px 12px", borderRadius: 8, fontSize: 13, marginBottom: 10 }}>{toast}</div>}
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!rows && !error && <p style={{ fontSize: 13 }}>Loading…</p>}
      {rows && rows.length === 0 && <p style={{ fontSize: 13, color: "#94A3B8" }}>Nobody is being discharged right now.</p>}
      {rows && rows.map((r) => (
        <div key={r.stay_id} style={{ background: "#fff", border: `1px solid ${r.gate_ok ? "#BBF7D0" : "#E2E8F0"}`, borderRadius: 6, padding: 12, marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <b>{r.patient_name}</b>
            <span style={{ color: "#64748B", fontSize: 12 }}>{[r.stay_number, r.mrd_number && `MRD ${r.mrd_number}`].filter(Boolean).join(" · ")}</span>
            <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: "#F1F5F9", color: "#475569" }}>{OUTCOME[r.outcome] || r.outcome}</span>
            <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 800, padding: "3px 12px", borderRadius: 999,
              background: r.gate_ok ? "#D1FAE5" : "#FEF3C7", color: r.gate_ok ? "#047857" : "#B45309" }}>
              {r.gate_ok ? "Cleared" : `Pending ${money(r.pending_total)}`}
            </span>
          </div>
          <div style={{ fontSize: 12, color: "#64748B", margin: "4px 0" }}>Started {fmtDateTime(r.initiated_at)}</div>
          {!r.gate_ok && r.blockers.map((b, i) => <div key={i} style={{ fontSize: 12.5, color: "#B45309" }}>• {b}</div>)}
          {!r.gate_ok && (
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              {settlementPath && <button onClick={() => navigate(settlementPath(r.consultation_id))} style={bigBtn("#16A34A", "#fff", { minHeight: 34, padding: "2px 14px", fontSize: 12.5 })}>Collect payment</button>}
              {Number(r.pending_total) > 0 && (
                <button onClick={() => setWaive(r)} style={bigBtn("#fff", "#7C3AED", { border: "1.5px solid #C4B5FD", minHeight: 34, padding: "2px 14px", fontSize: 12.5 })}>Ask manager to waive</button>
              )}
            </div>
          )}
        </div>
      ))}
      {waive && <WaiverRequestModal consultationId={waive.consultation_id} patientName={waive.patient_name} pending={waive.pending_total}
        onClose={() => setWaive(null)} onDone={() => { setWaive(null); setToast("Sent to the manager."); setTimeout(() => setToast(""), 4000); load(); }} />}
    </div>
  );
}
