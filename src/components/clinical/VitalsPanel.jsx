// src/components/clinical/VitalsPanel.jsx — vitals history + entry. Doctor and nurse.
import { useState } from "react";
import { addVitals } from "../../api/clinicalApi";
import useSafeSubmit from "./useSafeSubmit";
import VitalsTrendChart from "./VitalsTrendChart";
import { SaveStatus, fmtDateTime, inputStyle, labelStyle, bigBtn } from "./ui";

export const VITAL_FIELDS = [
  ["bp_systolic", "BP systolic"], ["bp_diastolic", "BP diastolic"], ["pulse", "Pulse"],
  ["temperature", "Temp °C"], ["resp_rate", "Resp rate"], ["spo2", "SpO₂ %"],
  ["blood_sugar", "Sugar mg/dL"], ["pain_score", "Pain 0–10"],
];
const FIELDS = VITAL_FIELDS;
export const EMPTY_VITALS = Object.fromEntries(VITAL_FIELDS.map(([k]) => [k, ""]));
const EMPTY = EMPTY_VITALS;

export function VitalsEntry({ consultationId, onSaved, compact }) {
  const [v, setV] = useState(EMPTY);
  const submit = useSafeSubmit((p) => addVitals(p));

  const save = async () => {
    const body = { consultation: consultationId };
    FIELDS.forEach(([k]) => { if (v[k] !== "") body[k] = v[k]; });
    const res = await submit.run(body);
    if (res) { setV(EMPTY); submit.reset(); onSaved?.(res); }
  };

  return (
    <div>
      <div style={{ display: "grid", gap: 8, gridTemplateColumns: `repeat(auto-fit, minmax(${compact ? 110 : 130}px, 1fr))` }}>
        {FIELDS.map(([k, label]) => (
          <div key={k}>
            <label style={{ ...labelStyle, marginTop: 0 }}>{label}</label>
            <input inputMode="decimal" value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} style={inputStyle} />
          </div>
        ))}
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center" }}>
        <button disabled={submit.busy} onClick={save} style={bigBtn("#0EA5E9", "#fff", { opacity: submit.busy ? 0.7 : 1 })}>
          {submit.busy ? "Saving…" : "Save vitals"}
        </button>
      </div>
      <SaveStatus {...submit} onRetry={save} />
    </div>
  );
}

export default function VitalsPanel({ consultationId, readings = [], thresholds, onSaved, canAdd = true }) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {canAdd && (
        <div className="panel" style={{ padding: "12px 14px" }}>
          <div className="panel-title" style={{ marginBottom: 10 }}>Record vitals</div>
          <VitalsEntry consultationId={consultationId} onSaved={onSaved} />
        </div>
      )}
      {/* Stage 9: trend above the table, so the doctor StayPage and the nurse chart both get it. Refetches when a new reading arrives. */}
      {consultationId != null && <VitalsTrendChart consultationId={consultationId} refreshKey={readings[0]?.reading_id ?? 0} />}
      <div className="panel" style={{ overflowX: "auto" }}>
        {readings.length === 0 ? (
          <p style={{ padding: 24, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>No readings yet</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 620 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "#94A3B8", fontSize: 11, textTransform: "uppercase" }}>
                {["Time", "BP", "Pulse", "Temp", "RR", "SpO₂", "Sugar", "Pain", "By"].map((h) => <th key={h} style={{ padding: "10px 12px" }}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {readings.map((r) => {
                const bad = (f) => r.abnormal_fields?.includes(f) ? { color: "#B91C1C", fontWeight: 800 } : null;
                return (
                  <tr key={r.reading_id} style={{ borderTop: "1px solid #F1F5F9", background: r.abnormal ? "#FEF2F2" : "transparent" }}>
                    <td style={{ padding: "9px 12px" }}>{fmtDateTime(r.recorded_at)}</td>
                    <td style={{ padding: "9px 12px", ...(bad("bp_systolic") || bad("bp_diastolic")) }}>{r.bp_systolic ?? "—"}/{r.bp_diastolic ?? "—"}</td>
                    <td style={{ padding: "9px 12px", ...bad("pulse") }}>{r.pulse ?? "—"}</td>
                    <td style={{ padding: "9px 12px", ...bad("temperature") }}>{r.temperature ?? "—"}</td>
                    <td style={{ padding: "9px 12px", ...bad("resp_rate") }}>{r.resp_rate ?? "—"}</td>
                    <td style={{ padding: "9px 12px", ...bad("spo2") }}>{r.spo2 ?? "—"}</td>
                    <td style={{ padding: "9px 12px", ...bad("blood_sugar") }}>{r.blood_sugar ?? "—"}</td>
                    <td style={{ padding: "9px 12px", ...bad("pain_score") }}>{r.pain_score ?? "—"}</td>
                    <td style={{ padding: "9px 12px", color: "#64748B" }}>{r.recorded_by_name}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {thresholds && (
        <p style={{ fontSize: 11, color: "#94A3B8", margin: 0 }}>
          Alert limits in use: pulse {thresholds.pulse?.min}–{thresholds.pulse?.max}, SpO₂ ≥ {thresholds.spo2?.min},
          temp ≤ {thresholds.temperature?.max} °C, systolic {thresholds.systolic?.min}–{thresholds.systolic?.max}.
        </p>
      )}
    </div>
  );
}
