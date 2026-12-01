// src/components/clinical/MedicineAlertCards.jsx
// Big, hard-to-miss cards shown the moment a medicine is picked (prescription form and order form):
//   * ALLERGY WARNING  — red, lists each matching allergy with severity and reaction
//   * CONTROLLED DRUG  — purple, tells the doctor each dose needs a second nurse
// Also: PatientAllergyStrip — the patient's allergies (with reactions) at the top of a prescribing dialog.
import { useEffect, useState } from "react";
import { checkAllergy, getAllergies } from "../../api/clinicalApi";

const SEV = {
  SEVERE:   { bg: "#B91C1C", label: "SEVERE" },
  MODERATE: { bg: "#C2410C", label: "MODERATE" },
  MILD:     { bg: "#A16207", label: "MILD" },
};

const Pill = ({ sev }) => {
  const s = SEV[sev] ?? SEV.MODERATE;
  return <span style={{ padding: "2px 9px", borderRadius: 8, fontSize: 11, fontWeight: 800, background: s.bg, color: "#fff", letterSpacing: "0.04em" }}>{s.label}</span>;
};

export function AllergyCard({ warnings = [], children }) {
  if (!warnings.length) return null;
  return (
    <div role="alert" style={{ margin: "10px 0", border: "2px solid #DC2626", borderRadius: 8, background: "#FEF2F2", overflow: "hidden", boxShadow: "0 2px 10px rgba(220,38,38,0.15)" }}>
      <div style={{ background: "#DC2626", color: "#fff", padding: "9px 14px", display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 14, letterSpacing: "0.03em" }}>
        <span style={{ fontSize: 18 }}>⚠</span> ALLERGY WARNING — this patient is allergic to {warnings.length > 1 ? "these" : "this"}
      </div>
      <div style={{ padding: "10px 14px", display: "grid", gap: 8 }}>
        {warnings.map((w) => (
          <div key={w.allergy_id} style={{ background: "#fff", border: "1px solid #FECACA", borderRadius: 6, padding: "9px 12px" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <strong style={{ fontSize: 15, color: "#7F1D1D" }}>{w.substance}</strong> <Pill sev={w.severity} />
            </div>
            <div style={{ fontSize: 13, color: "#7F1D1D", marginTop: 3 }}>
              Reaction: <strong>{w.reaction || "not recorded"}</strong>
              <span style={{ color: "#B91C1C", opacity: 0.7 }}> · matched by {String(w.match_type || "").toLowerCase()}</span>
            </div>
          </div>
        ))}
        {children}
      </div>
    </div>
  );
}

export function ControlledCard() {
  return (
    <div role="note" style={{ margin: "10px 0", border: "2px solid #7C3AED", borderRadius: 8, background: "#F5F3FF", overflow: "hidden" }}>
      <div style={{ background: "#7C3AED", color: "#fff", padding: "8px 14px", display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 14, letterSpacing: "0.03em" }}>
        <span style={{ fontSize: 17 }}>🔒</span> CONTROLLED DRUG
      </div>
      <div style={{ padding: "9px 14px", fontSize: 13, color: "#4C1D95" }}>
        Every dose given in the ward needs a <strong>second nurse to co-sign</strong>, and is written to the controlled-drug register.
      </div>
    </div>
  );
}

export const ControlledBadge = () => (
  <span style={{ fontSize: 9.5, fontWeight: 800, padding: "2px 7px", borderRadius: 20, background: "#7C3AED", color: "#fff", letterSpacing: "0.05em" }}>CONTROLLED</span>
);

/** Fetches the allergy check for the picked medicine and renders both cards. `onMatches` lets the parent require a reason. */
export default function MedicineAlertCards({ consultationId, medicineId, isControlled, children, onMatches }) {
  const [matches, setMatches] = useState([]);
  useEffect(() => {
    let alive = true;
    setMatches([]);
    onMatches?.([]);
    if (consultationId && medicineId) {
      checkAllergy(consultationId, medicineId)
        .then((d) => { if (alive) { setMatches(d.matches ?? []); onMatches?.(d.matches ?? []); } })
        .catch(() => {});
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consultationId, medicineId]);
  return (
    <>
      <AllergyCard warnings={matches}>{children}</AllergyCard>
      {isControlled && <ControlledCard />}
    </>
  );
}

/** Patient's recorded allergies, always visible at the top of a prescribing dialog. */
export function PatientAllergyStrip({ consultationId }) {
  const [list, setList] = useState(null);
  useEffect(() => {
    let alive = true;
    getAllergies(consultationId).then((d) => alive && setList(d.results ?? [])).catch(() => alive && setList([]));
    return () => { alive = false; };
  }, [consultationId]);
  if (!list) return null;
  if (list.length === 0) return <div style={{ margin: "0 0 12px", padding: "7px 12px", borderRadius: 8, background: "#F0FDF4", color: "#166534", fontSize: 12.5 }}>No known allergies recorded for this patient.</div>;
  return (
    <div style={{ margin: "0 0 14px", padding: "10px 12px", borderRadius: 6, background: "#FEF2F2", border: "1.5px solid #FCA5A5" }}>
      <div style={{ fontSize: 11.5, fontWeight: 800, color: "#B91C1C", letterSpacing: "0.05em", marginBottom: 5 }}>⚠ PATIENT ALLERGIES</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {list.map((a) => (
          <span key={a.allergy_id} style={{ padding: "4px 10px", borderRadius: 20, background: "#fff", border: "1px solid #FECACA", fontSize: 12.5, color: "#7F1D1D" }}>
            <strong>{a.substance}</strong> <Pill sev={a.severity} />{a.reaction ? ` · ${a.reaction}` : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
