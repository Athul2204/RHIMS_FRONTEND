// src/modules/doctor/pages/StayPage.jsx
// Stage 2 — doctor's stay page. Tabs: Overview, Vitals, Medication chart, Orders, Notes.
// (Lab and Discharge tabs are added in later stages.)
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getStayDetail } from "../api/doctorApi";
import { getChart } from "../../../api/clinicalApi";
import OrderForm from "../components/OrderForm";
import OrdersList from "../components/OrdersList";
import MedicationChart from "../components/MedicationChart";
import VitalsPanel from "../../../components/clinical/VitalsPanel";
import NotesPanel from "../../../components/clinical/NotesPanel";
import NursingInstructionsPanel from "../../../components/clinical/NursingInstructionsPanel";
import AllergyPanel from "../../../components/clinical/AllergyPanel";
import StayServiceCharges from "../../../components/clinical/StayServiceCharges";
import DischargePanel from "../../../components/clinical/DischargePanel";
import { Chip, bigBtn, fmtDateTime } from "../../../components/clinical/ui";

const G = "#16A34A";
const TABS = [["overview", "Overview"], ["vitals", "Vitals"], ["meds", "Medication chart"], ["orders", "Orders"], ["instructions", "Nursing instructions"], ["notes", "Notes"], ["charges", "Visits & nursing charges"], ["discharge", "Discharge"]];
// DISCHARGE_INITIATED (Stage 8): orders, vitals and charges are frozen while the bill is settled.
const CLOSED = ["COMPLETED", "CANCELLED", "DISCHARGE_INITIATED"];

const Stat = ({ label, value, danger }) => (
  <div style={{ flex: "1 1 130px", background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14 }}>
    <div style={{ fontSize: 22, fontWeight: 800, color: danger && value > 0 ? "#B91C1C" : "#0F172A" }}>{value}</div>
    <div style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>{label}</div>
  </div>
);

export default function StayPage() {
  const { stayId } = useParams();
  const navigate = useNavigate();
  const [stay, setStay] = useState(null);
  const [chart, setChart] = useState(null);
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  // ?tab=discharge opens the Discharge tab directly (used by "Mark Complete" on a consultation with an active stay).
  const [tab, setTab] = useState(TABS.some(([k]) => k === requestedTab) ? requestedTab : "overview");
  const [error, setError] = useState("");

  const loadChart = useCallback(async (cid) => {
    try { setChart(await getChart(cid)); } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => {
    getStayDetail(stayId)
      .then((s) => { setStay(s); return loadChart(s.consultation); })
      .catch((e) => setError(e.message));
  }, [stayId, loadChart]);

  useEffect(() => {
    if (!stay) return undefined;
    const t = setInterval(() => loadChart(stay.consultation), 60000);
    return () => clearInterval(t);
  }, [stay, loadChart]);

  if (error && !stay) return <div role="alert" style={{ padding: 32, textAlign: "center", color: "#B91C1C" }}>{error}</div>;
  if (!stay || !chart) return <p style={{ textAlign: "center", color: "#94A3B8", padding: 40 }}>Loading…</p>;

  const reload = () => loadChart(stay.consultation);
  const closed = CLOSED.includes(chart.consultation.status);
  const s = chart.summary;
  const needsAck = chart.orders.filter((o) => o.needs_acknowledgement).length;

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <button onClick={() => navigate(stay.stay_type === "IP" ? "/doctor/in-patients" : "/doctor/observation")}
        style={{ background: "none", border: "none", color: G, fontWeight: 600, cursor: "pointer", padding: 0, marginBottom: 8 }}>← Back to list</button>

      <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 18, marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{stay.patient_name}</div>
            <div style={{ fontSize: 13, color: "#64748B", marginTop: 3 }}>
              {[stay.patient_age != null ? `${stay.patient_age}y` : null, stay.patient_gender, stay.patient_mrd ? `MRD ${stay.patient_mrd}` : null].filter(Boolean).join(" · ")}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <Chip state={stay.status === "ACTIVE" ? "ACTIVE" : "STOPPED"}>{stay.stay_number} · {stay.status_display}</Chip>
            <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>{stay.room_bed ? `Room/bed ${stay.room_bed} · ` : ""}since {fmtDateTime(stay.started_at)}</div>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            style={{ padding: "10px 16px", borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: "pointer",
              border: `1.5px solid ${tab === k ? G : "#E2E8F0"}`, background: tab === k ? `${G}12` : "#fff", color: tab === k ? G : "#475569" }}>
            {label}{k === "orders" && needsAck ? ` (${needsAck})` : ""}
          </button>
        ))}
      </div>

      <AllergyPanel consultationId={stay.consultation} allergies={chart.allergies} canDeactivate readOnly={closed} onChanged={reload} compact />

      {tab === "overview" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Stat label="Active orders" value={s.active_orders} />
            <Stat label="Pending tasks" value={s.pending_tasks} />
            <Stat label="Overdue tasks" value={s.overdue_tasks} danger />
            <Stat label="Abnormal vitals" value={s.abnormal_vitals} danger />
            <Stat label="Awaiting your acknowledgement" value={s.needs_acknowledgement} danger />
          </div>
          <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16, fontSize: 14 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Reason</div>
            <div style={{ color: "#334155" }}>{stay.reason}</div>
            <button onClick={() => navigate(`/doctor/consultations/${stay.consultation}`)} style={{ ...bigBtn("#fff", G, { border: `1.5px solid ${G}40`, minHeight: 40 }), marginTop: 12 }}>
              Open consultation
            </button>
          </div>
        </div>
      )}
      {tab === "vitals" && <VitalsPanel consultationId={stay.consultation} readings={chart.vitals} thresholds={chart.thresholds} onSaved={reload} canAdd={!closed} />}
      {tab === "meds" && <MedicationChart orders={chart.orders} tasks={chart.tasks} />}
      {tab === "orders" && (
        <div style={{ display: "grid", gap: 14 }}>
          {!closed && <OrderForm consultationId={stay.consultation} onCreated={reload} />}
          <OrdersList orders={chart.orders} onChanged={reload} readOnly={closed} />
        </div>
      )}
      {tab === "charges" && <StayServiceCharges stayId={stay.stay_id ?? stayId} />}
      {tab === "discharge" && <DischargePanel stayId={stay.stay_id ?? stayId} consultationId={stay.consultation} patientName={stay.patient_name} onChanged={reload} />}
      {tab === "instructions" && <NursingInstructionsPanel stayId={stay.stay_id ?? stayId} instructions={chart.instructions ?? []} role="doctor" stayActive={!closed && stay.status === "ACTIVE"} onChanged={reload} />}
      {tab === "notes" && <NotesPanel consultationId={stay.consultation} notes={chart.notes} onSaved={reload} accent={G} />}
    </div>
  );
}
