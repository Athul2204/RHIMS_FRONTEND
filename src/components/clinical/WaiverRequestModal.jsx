// src/components/clinical/WaiverRequestModal.jsx — Stage 8: ask a manager to CANCEL a pending amount (doctor / pharmacy / reception).
import { useState } from "react";
import useSafeSubmit from "./useSafeSubmit";
import { Modal, SaveStatus, bigBtn, inputStyle, labelStyle } from "./ui";
import { WAIVER_CATEGORIES, requestWaiver } from "../../api/dischargeApi";

export default function WaiverRequestModal({ consultationId, patientName, pending, onClose, onDone }) {
  const [amount, setAmount] = useState(String(pending ?? ""));
  const [category, setCategory] = useState("PATIENT_UNABLE");
  const [reason, setReason] = useState("");
  const submit = useSafeSubmit((p) => requestWaiver(p));
  const max = Number(pending ?? 0);
  const valid = Number(amount) > 0 && Number(amount) <= max && reason.trim();
  const save = async () => {
    const r = await submit.run({ consultation_id: consultationId, amount: Number(amount).toFixed(2), category, reason: reason.trim() });
    if (r) onDone(r);
  };
  return (
    <Modal title={`Ask the manager to waive — ${patientName}`} onClose={() => !submit.busy && onClose()} width={460}>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 4px" }}>
        A waiver <b>cancels</b> the amount (it is not paid later). Only a manager can approve it. The bills and items stay on record, marked "Cancelled by manager".
        Pending now: <b>₹{max.toFixed(2)}</b>. A paid amount cannot be waived.
      </p>
      <label style={labelStyle}>Amount to waive (₹) *</label>
      <input type="number" min="0.01" step="0.01" max={max} value={amount} onChange={(e) => setAmount(e.target.value)} style={inputStyle} />
      <label style={labelStyle}>Reason category *</label>
      <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
        {WAIVER_CATEGORIES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      <label style={labelStyle}>Why? (written reason) *</label>
      <textarea rows={3} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} style={{ ...inputStyle, resize: "vertical" }} />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button onClick={save} disabled={!valid || submit.busy} style={bigBtn("#7C3AED", "#fff", { opacity: valid ? 1 : 0.6 })}>{submit.busy ? "Sending…" : "Send to manager"}</button>
      </div>
    </Modal>
  );
}
