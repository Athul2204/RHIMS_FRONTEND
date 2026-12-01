// src/modules/pharmacist/pages/SettlementPage.jsx — Stage 6B: pick a stay patient, then collect payment / refund on their bills.
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getStayList } from "../../../api/stayBillsApi";
import SettlementPanel from "../../../components/clinical/SettlementPanel";

export default function SettlementPage() {
  const { consultationId } = useParams();
  const navigate = useNavigate();
  const [stays, setStays] = useState(null);
  useEffect(() => { getStayList("pharmacist", { scope: "all" }).then((d) => setStays(d.results)).catch(() => setStays([])); }, []);
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Collect Payment</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>Medicines bill and treatment / discharge bill of one patient, with receipts and refunds.</p>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr", gap: 16, alignItems: "start" }}>
        <div>
          {!stays && <p style={{ fontSize: 13, color: "#64748B" }}>Loading…</p>}
          {(stays || []).map((s) => (
            <button key={s.stay_id} onClick={() => navigate(`/pharmacy/settlement/${s.consultation_id}`)}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "9px 11px", marginBottom: 6, borderRadius: 6, cursor: "pointer",
                border: `1.5px solid ${String(s.consultation_id) === consultationId ? "#16A34A" : "#E2E8F0"}`, background: "#fff" }}>
              <b style={{ fontSize: 13.5 }}>{s.patient_name}</b>
              <div style={{ fontSize: 12, color: Number(s.summary.balance) > 0 ? "#B91C1C" : "#15803D" }}>Balance ₹{Number(s.summary.balance).toFixed(2)}</div>
            </button>
          ))}
        </div>
        <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16, minHeight: 200 }}>
          {consultationId ? <SettlementPanel consultationId={consultationId} /> : <p style={{ color: "#94A3B8", fontSize: 13 }}>Select a patient.</p>}
        </div>
      </div>
    </div>
  );
}
