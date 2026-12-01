// src/components/clinical/DischargeSummaryDocument.jsx — Stage 8: A5, English-only discharge summary print (D51 / D62).
// Same paged-media conventions as StayBillDocument. A clinical document: it shows NO prices or bill figures (R15).
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getDischargeDocument } from "../../api/dischargeApi";

const dateOnly = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const dateTime = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const OUTCOME = { DISCHARGED: "Discharged", LAMA: "Left against medical advice", REFERRED: "Referred to another hospital", DECEASED: "Deceased" };
const FREQ = { STAT: "Once now", ONCE: "Once", OD: "Once a day", BD: "Twice a day", TDS: "Three times a day", QID: "Four times a day",
  Q1H: "Every hour", Q4H: "Every 4 hours", Q6H: "Every 6 hours", Q8H: "Every 8 hours", Q12H: "Every 12 hours", HS: "At bedtime", SOS: "When needed" };

const CSS = `
.dsd{font-family:Inter,Arial,sans-serif;color:#0F172A;font-size:9pt;max-width:148mm;margin:0 auto;background:#fff;padding:14px}
.dsd .hd{text-align:center;border-bottom:2px solid #E5E7EB;padding-bottom:5px;margin-bottom:6px}
.dsd .hd h1{font-size:14pt;margin:0}.dsd .hd p{margin:1px 0 0;font-size:8.5pt;color:#64748B}
.dsd h2{font-size:11pt;text-align:center;margin:6px 0}
.dsd .meta{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;font-size:8.5pt;margin:4px 0 6px}
.dsd .meta .l{color:#94A3B8;display:inline-block;min-width:74px}
.dsd .sec{font-size:7.5pt;font-weight:700;color:#94A3B8;text-transform:uppercase;letter-spacing:.5px;margin:9px 0 3px}
.dsd .txt{white-space:pre-wrap;font-size:9pt;line-height:1.35}
.dsd table{width:100%;border-collapse:collapse}.dsd tr{page-break-inside:avoid}
.dsd th{background:#F8FAFC;font-size:7.5pt;color:#64748B;text-align:left;padding:3px 4px;border-bottom:1px solid #E5E7EB}
.dsd td{padding:3px 4px;border-bottom:1px solid #F1F5F9;font-size:8.5pt;vertical-align:top}
.dsd .stamp{display:inline-block;border:1.5px solid #B45309;color:#B45309;font-weight:700;font-size:8pt;padding:1px 6px;border-radius:4px;margin-left:6px}
.dsd .sign{margin-top:26px;display:flex;justify-content:space-between;font-size:8.5pt}
.dsd .sign div{border-top:1px solid #94A3B8;padding-top:3px;min-width:55mm;text-align:center}
@media print{
  @page{size:A5 portrait;margin:8mm 8mm 12mm 8mm}
  .no-print{display:none!important}
  body{background:#fff}.dsd{padding:0;max-width:none}
}`;

export default function DischargeSummaryDocument({ backTo }) {
  const { stayId } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getDischargeDocument(stayId).then(setDoc).catch((e) => setError(e.message)); }, [stayId]);

  if (error) return <div role="alert" style={{ padding: 32, textAlign: "center", color: "#B91C1C" }}>{error}</div>;
  if (!doc) return <p style={{ textAlign: "center", color: "#94A3B8", padding: 40 }}>Loading…</p>;
  const { hospital, patient, stay, summary, medicines } = doc;
  return (
    <div>
      <style>{CSS}</style>
      <div className="no-print" style={{ maxWidth: "148mm", margin: "0 auto 12px", display: "flex", gap: 8, alignItems: "center" }}>
        <button onClick={() => navigate(backTo || -1)} style={{ border: "1px solid #E2E8F0", background: "#fff", borderRadius: 8, padding: "7px 14px", cursor: "pointer", fontWeight: 600 }}>← Back</button>
        <button onClick={() => window.print()} style={{ marginLeft: "auto", background: "#16A34A", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontWeight: 700 }}>Print</button>
      </div>
      <div className="dsd">
        <div className="hd">
          <h1>{hospital.name}</h1>
          <p>{[hospital.address, hospital.phone].filter(Boolean).join(" · ")}</p>
        </div>
        <h2>DISCHARGE SUMMARY{!doc.is_final && <span className="stamp">DRAFT — not yet discharged</span>}</h2>
        <div className="meta">
          <div><span className="l">Patient</span><b>{patient.name}</b></div>
          <div><span className="l">MRD</span>{patient.mrd_number || "—"}</div>
          <div><span className="l">Age / Sex</span>{[patient.age != null ? `${patient.age} y` : null, patient.gender].filter(Boolean).join(" / ") || "—"}</div>
          <div><span className="l">Stay</span>{stay.stay_number}{stay.room_bed ? ` · ${stay.room_bed}` : ""}</div>
          <div><span className="l">Admitted</span>{dateTime(stay.admitted_at)}</div>
          <div><span className="l">{doc.is_final ? "Left on" : "Status"}</span>{doc.is_final ? dateTime(stay.ended_at) : "In hospital"}</div>
          <div><span className="l">Outcome</span>{OUTCOME[stay.outcome] || "—"}</div>
          <div><span className="l">Doctor</span>{doc.doctor || "—"}</div>
        </div>

        <div className="sec">Diagnosis</div>
        <div className="txt">{summary.diagnosis}</div>
        <div className="sec">Course in hospital</div>
        <div className="txt">{summary.course}</div>

        {medicines.length > 0 && (<>
          <div className="sec">Medicines at discharge</div>
          <table>
            <thead><tr><th>Medicine</th><th>Dose</th><th>How often</th><th>Days</th></tr></thead>
            <tbody>
              {medicines.map((m, i) => (
                <tr key={i}>
                  <td><b>{m.name}</b>{(m.route || m.meal_timing || m.instructions) && <div style={{ color: "#64748B", fontSize: "7.5pt" }}>{[m.route, m.meal_timing, m.instructions].filter(Boolean).join(" · ")}</div>}</td>
                  <td>{m.dose || "—"}</td><td>{FREQ[m.frequency] || m.frequency || "—"}</td><td>{m.duration_days ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>)}

        {summary.advice && (<><div className="sec">Advice</div><div className="txt">{summary.advice}</div></>)}
        {summary.follow_up_date && (<><div className="sec">Follow-up</div><div className="txt"><b>{dateOnly(summary.follow_up_date)}</b></div></>)}

        <div className="sign"><div>Patient / relative</div><div>Doctor{doc.doctor ? ` — ${doc.doctor}` : ""}</div></div>
      </div>
    </div>
  );
}
