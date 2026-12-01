// src/components/clinical/CreditParts.jsx — Stage 6D: ask for credit, and the small "On credit" tag.
import { useState } from "react";
import { requestCredit } from "../../api/creditApi";
import useSafeSubmit from "./useSafeSubmit";
import { Modal, SaveStatus, bigBtn, inputStyle, labelStyle } from "./ui";

export const money = (v) => `₹${Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Bills a credit can be asked for: issued, still owing, not already on credit.
export const creditable = (bills = []) => bills.filter((b) => b.status === "COMPLETED" && Number(b.balance) > 0 && !b.credit);

export function CreditTag({ credit }) {
  if (!credit) return null;
  const open = Number(credit.open) > 0;
  return (
    <span title="A manager approved credit for this bill. The patient still owes this money." style={{ marginLeft: 6, padding: "2px 8px", borderRadius: 999, fontSize: 10.5, fontWeight: 700,
      background: open ? "#FEF3C7" : "#DCFCE7", color: open ? "#92400E" : "#166534" }}>{open ? `ON CREDIT ${money(credit.open)}` : "CREDIT PAID"}</span>
  );
}

export function RequestCreditDialog({ bills, onClose }) {
  const [picked, setPicked] = useState(() => bills.map((b) => b.bill_id));
  const [f, setF] = useState({ reason: "", responsible_name: "", responsible_phone: "", responsible_relation: "", due_date: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const sel = bills.filter((b) => picked.includes(b.bill_id));
  const total = sel.reduce((s, b) => s + Number(b.balance), 0);
  const bad = !sel.length || !f.reason.trim() || !f.responsible_name.trim() || !f.responsible_phone.trim() || !f.responsible_relation.trim();
  const submit = useSafeSubmit(() => requestCredit({ bill_ids: picked, ...f, due_date: f.due_date || null }));
  const go = async () => { const r = await submit.run({}); if (r) onClose(r); };
  return (
    <Modal title="Request credit" onClose={() => !submit.busy && onClose(null)} width={500}>
      <p style={{ fontSize: 12.5, color: "#475569", margin: "0 0 8px" }}>A manager must approve. Until then nothing changes on the bills, and medicines are not given out.</p>
      {bills.map((b) => (
        <label key={b.bill_id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, padding: "3px 0" }}>
          <input type="checkbox" checked={picked.includes(b.bill_id)} onChange={() => setPicked(picked.includes(b.bill_id) ? picked.filter((x) => x !== b.bill_id) : [...picked, b.bill_id])} />
          {b.bill_number} — balance <b>{money(b.balance)}</b>
        </label>
      ))}
      <p style={{ fontSize: 13, margin: "6px 0 0" }}>On credit: <b>{money(total)}</b></p>
      <label style={labelStyle}>Reason</label>
      <input style={inputStyle} value={f.reason} onChange={set("reason")} />
      <label style={labelStyle}>Responsible person — name</label>
      <input style={inputStyle} value={f.responsible_name} onChange={set("responsible_name")} />
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}><label style={labelStyle}>Phone</label><input style={inputStyle} inputMode="tel" value={f.responsible_phone} onChange={set("responsible_phone")} /></div>
        <div style={{ flex: 1 }}><label style={labelStyle}>Relation</label><input style={inputStyle} value={f.responsible_relation} onChange={set("responsible_relation")} /></div>
      </div>
      <label style={labelStyle}>Pay by (optional)</label>
      <input type="date" style={inputStyle} value={f.due_date} onChange={set("due_date")} />
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(null)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Close</button>
        <button onClick={go} disabled={bad || submit.busy} style={bigBtn("#B45309", "#fff")}>{submit.busy ? "Sending…" : "Send to manager"}</button>
      </div>
    </Modal>
  );
}
