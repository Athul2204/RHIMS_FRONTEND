// src/components/clinical/askAllergyOverride.jsx
// Imperative "allergy warning — give a reason" dialog, so the large existing prescription page needs no new state.
// Resolves with the reason text, or null if the doctor cancels.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Modal, bigBtn, inputStyle, labelStyle } from "./ui";
import { AllergyWarningList } from "./SafetyFields";

function Dialog({ medicine, warnings, done }) {
  const [reason, setReason] = useState("");
  return (
    <Modal title="Allergy warning" onClose={() => done(null)}>
      <p style={{ margin: "0 0 8px", fontSize: 14 }}><strong>{medicine || "This medicine"}</strong> matches an allergy recorded for this patient.</p>
      <AllergyWarningList warnings={warnings} />
      <label style={labelStyle}>Reason for prescribing it anyway *</label>
      <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} style={inputStyle} autoFocus />
      <p style={{ fontSize: 11, color: "#64748B", margin: "6px 0 0" }}>The reason is recorded on the order and in the audit log, and the nursing staff will be asked to confirm before giving it.</p>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => done(null)} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Don't prescribe</button>
        <button disabled={!reason.trim()} onClick={() => done(reason.trim())} style={bigBtn("#B91C1C", "#fff", { opacity: reason.trim() ? 1 : 0.6 })}>Prescribe anyway</button>
      </div>
    </Modal>
  );
}

export default function askAllergyOverride(medicine, warnings) {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (value) => { root.unmount(); host.remove(); resolve(value); };
    root.render(<Dialog medicine={medicine} warnings={warnings} done={done} />);
  });
}

/** Try to save; if the server asks for an allergy override reason, ask the doctor and retry once. */
export async function withAllergyOverride(createFn, rxId, payload) {
  try {
    return await createFn(rxId, payload);
  } catch (e) {
    if (e.code !== "allergy_override_required") throw e;
    const reason = await askAllergyOverride(payload.medicine_name, e.allergy_warnings);
    if (!reason) throw new Error("Not prescribed: the allergy warning was not overridden.");
    return createFn(rxId, { ...payload, allergy_override_reason: reason });
  }
}
