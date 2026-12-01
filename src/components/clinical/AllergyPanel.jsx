// src/components/clinical/AllergyPanel.jsx
// Patient allergies (D57 / D63): shown on the consultation, the stay page and the nurse chart.
// Doctors and nurses can add; ONLY a doctor can deactivate (reason required, the record stays).
import { useCallback, useEffect, useState } from "react";
import { addAllergy, deactivateAllergy, getAllergies } from "../../api/clinicalApi";
import useSafeSubmit from "./useSafeSubmit";
import { Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "./ui";

const SEV = {
  SEVERE:   { bg: "#FDECEA", color: "#B42318", label: "Severe" },
  MODERATE: { bg: "#FEF0E0", color: "#B54708", label: "Moderate" },
  MILD:     { bg: "#FEF7D7", color: "#854A0E", label: "Mild" },
};

function AddForm({ consultationId, onSaved, onCancel }) {
  const [f, setF] = useState({ substance: "", reaction: "", severity: "MODERATE", note: "" });
  const submit = useSafeSubmit((p) => addAllergy(p));
  const save = async () => {
    const r = await submit.run({ consultation: consultationId, ...f });
    if (r) { submit.reset(); onSaved(); }
  };
  return (
    <div style={{ marginTop: 10, padding: 12, background: "#fff", border: "1px solid #E4E7EC", borderRadius: 8 }}>
      <label style={{ ...labelStyle, marginTop: 0 }}>Allergic to *</label>
      <input value={f.substance} onChange={(e) => setF({ ...f, substance: e.target.value })} placeholder="e.g. Penicillin, Sulfa, Latex" style={inputStyle} autoFocus />
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
        <div>
          <label style={labelStyle}>Severity</label>
          <select value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })} style={inputStyle}>
            <option value="MILD">Mild</option><option value="MODERATE">Moderate</option><option value="SEVERE">Severe</option>
          </select>
        </div>
        <div>
          <label style={labelStyle}>Reaction</label>
          <input value={f.reaction} onChange={(e) => setF({ ...f, reaction: e.target.value })} placeholder="e.g. rash, swelling" style={inputStyle} />
        </div>
      </div>
      <p style={{ fontSize: 12, color: "#667085", margin: "8px 0 0" }}>
        Type the generic name when you can (e.g. “amoxicillin”). Matching is by whole words only and does not know drug families — a penicillin allergy will not flag amoxicillin unless amoxicillin is also listed.
      </p>
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", gap: 8, marginTop: 10, justifyContent: "flex-end" }}>
        <button onClick={onCancel} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!f.substance.trim() || submit.busy} onClick={save} style={bigBtn("#B91C1C", "#fff", { opacity: f.substance.trim() ? 1 : 0.6 })}>
          {submit.busy ? "Saving…" : "Record allergy"}
        </button>
      </div>
    </div>
  );
}

function DeactivateModal({ allergy, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const submit = useSafeSubmit((p) => deactivateAllergy(allergy.allergy_id, p.reason));
  const save = async () => { const r = await submit.run({ reason: reason.trim() }); if (r) onDone(); };
  return (
    <Modal title={`Deactivate allergy — ${allergy.substance}`} onClose={() => !submit.busy && onClose()} width={400}>
      <p style={{ fontSize: 13, color: "#64748B", margin: 0 }}>The allergy stays on record as inactive. Medicines will no longer be flagged for it.</p>
      <label style={labelStyle}>Reason *</label>
      <input value={reason} onChange={(e) => setReason(e.target.value)} style={inputStyle} autoFocus />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Keep active</button>
        <button disabled={!reason.trim() || submit.busy} onClick={save} style={bigBtn("#DC2626", "#fff", { opacity: reason.trim() ? 1 : 0.6 })}>Deactivate</button>
      </div>
    </Modal>
  );
}

/**
 * allergies: optional preloaded ACTIVE list (e.g. from the chart). When omitted the panel loads its own.
 * canDeactivate: true for doctors only.
 */
export default function AllergyPanel({ consultationId, allergies, canDeactivate = false, onChanged, compact = false, readOnly = false }) {
  const [own, setOwn] = useState(null);
  const [adding, setAdding] = useState(false);
  const [target, setTarget] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try { setOwn((await getAllergies(consultationId)).results ?? []); setError(""); }
    catch (e) { setError(e.message); }
  }, [consultationId]);
  useEffect(() => { if (allergies === undefined) load(); }, [allergies, load]);

  const list = allergies ?? own ?? [];
  const changed = () => { setAdding(false); setTarget(null); if (allergies === undefined) load(); onChanged?.(); };

  const has = list.length > 0;
  return (
    <section aria-label="Allergies" style={{ background: has ? "#FEF3F2" : "#fff", border: `1px solid ${has ? "#FDA29B" : "#E4E7EC"}`, borderRadius: 8,
      padding: compact ? "8px 12px" : "10px 14px", marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", minHeight: 28 }}>
        <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: has ? "#B42318" : "#475467" }}>
          {has ? `⚠ Allergies (${list.length})` : "Allergies"}
        </h2>
        {!readOnly && !adding && (
          <button className="btn btn-sm" onClick={() => setAdding(true)} style={{ color: has ? "#B42318" : undefined, borderColor: has ? "#FDA29B" : undefined }}>+ Record allergy</button>
        )}
      </div>
      {error && <p role="alert" style={{ color: "#B42318", fontSize: 12, margin: "6px 0 0" }}>{error}</p>}
      {!has && !adding && <p style={{ fontSize: 13, color: "#667085", margin: "2px 0 2px" }}>No known allergies recorded.</p>}
      <div style={{ display: "grid", gap: 6, marginTop: has ? 8 : 0 }}>
        {list.map((a) => {
          const s = SEV[a.severity] ?? SEV.MODERATE;
          return (
            <div key={a.allergy_id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap", background: "#fff", borderRadius: 6, padding: "7px 10px", border: "1px solid #FEE4E2" }}>
              <div style={{ minWidth: 0 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{a.substance}</span>{" "}
                <span className="chip" style={{ background: s.bg, color: s.color, marginLeft: 2 }}>{s.label}</span>
                {a.reaction && <span style={{ fontSize: 13, color: "#475467" }}>, {a.reaction}</span>}
                <div style={{ fontSize: 11, color: "#667085", marginTop: 1 }}>Recorded by {a.recorded_by_name} ({a.recorded_by_role}) · {fmtDateTime(a.recorded_at)}</div>
              </div>
              {canDeactivate && !readOnly && (
                <button className="btn btn-sm" onClick={() => setTarget(a)}>Deactivate</button>
              )}
            </div>
          );
        })}
      </div>
      {adding && <AddForm consultationId={consultationId} onSaved={changed} onCancel={() => setAdding(false)} />}
      {target && <DeactivateModal allergy={target} onClose={() => setTarget(null)} onDone={changed} />}
    </section>
  );
}
