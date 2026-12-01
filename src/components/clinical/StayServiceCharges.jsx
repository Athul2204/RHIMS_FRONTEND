// src/components/clinical/StayServiceCharges.jsx
// Stage 5B — a stay's HELD doctor-visit and nursing charges, with prices, for doctor / pharmacy / reception.
// They are not on any interim bill; they join the discharge bill at discharge. The pharmacist may void an entry
// with a reason (canVoid). Never used for nurses (the nurse module has its own price-free panel).
import { useCallback, useEffect, useState } from "react";
import { getStayCharges, voidServiceCharge } from "../../api/serviceChargesApi";
import useSafeSubmit from "./useSafeSubmit";
import { Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "./ui";

const rs = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const th = { textAlign: "left", fontSize: 11, color: "#64748B", padding: "6px 8px", borderBottom: "1px solid #E2E8F0" };
const td = { fontSize: 13, padding: "7px 8px", borderBottom: "1px solid #F1F5F9", verticalAlign: "top" };

function VoidModal({ entry, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const submit = useSafeSubmit((p) => voidServiceCharge(entry.kind, entry.entry_id, p.reason));
  const save = async () => { const r = await submit.run({ reason: reason.trim() }); if (r) onDone(); };
  return (
    <Modal title="Void this entry" onClose={() => !submit.busy && onClose()} width={420}>
      <p style={{ fontSize: 13, color: "#64748B", margin: 0 }}>The entry stays on record, marked voided, and is left off the discharge bill.</p>
      <label style={labelStyle}>Reason *</label>
      <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} style={inputStyle} />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!reason.trim() || submit.busy} onClick={save} style={bigBtn("#B91C1C", "#fff", { opacity: reason.trim() ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Void"}</button>
      </div>
    </Modal>
  );
}

const Row = ({ cells, entry, canVoid, onVoid }) => (
  <tr style={{ opacity: entry.voided ? 0.5 : 1, textDecoration: entry.voided ? "line-through" : "none" }}>
    {cells.map((c, i) => <td key={i} style={td}>{c}</td>)}
    <td style={td}>
      {entry.voided ? <span style={{ fontSize: 11, color: "#B91C1C" }} title={entry.void_reason}>Voided</span>
        : entry.locked ? <span style={{ fontSize: 11, color: "#64748B" }}>On bill</span>
        : canVoid && entry.can_void ? <button onClick={() => onVoid(entry)} style={bigBtn("#fff", "#B91C1C", { border: "1px solid #FECACA", minHeight: 30, fontSize: 12 })}>Void</button> : null}
    </td>
  </tr>
);

export default function StayServiceCharges({ stayId, canVoid = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [voiding, setVoiding] = useState(null);
  const load = useCallback(async () => {
    try { setData(await getStayCharges(stayId)); setError(""); } catch (e) { setError(e.message); }
  }, [stayId]);
  useEffect(() => { load(); }, [load]);

  if (error && !data) return <div role="alert" style={{ color: "#B91C1C" }}>{error} <button onClick={load} style={bigBtn("#0EA5E9")}>Retry</button></div>;
  if (!data) return <p style={{ color: "#94A3B8" }}>Loading…</p>;
  const t = data.held_totals;
  const Total = ({ label, s }) => (
    <div style={{ flex: "1 1 140px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 6, padding: 10 }}>
      <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 800 }}>{rs(s.total)}</div>
      <div style={{ fontSize: 11, color: "#94A3B8" }}>{s.count} entr{s.count === 1 ? "y" : "ies"}{Number(s.gst) ? ` · GST ${rs(s.gst)}` : ""}</div>
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <p style={{ margin: 0, fontSize: 12, color: "#64748B" }}>{data.held_note}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Total label="Doctor visits (held)" s={t.doctor_visits} />
        <Total label="Nursing charges (held)" s={t.nursing} />
        <div style={{ flex: "1 1 140px", background: "#ECFDF5", border: "1px solid #BBF7D0", borderRadius: 6, padding: 10 }}>
          <div style={{ fontSize: 11, color: "#047857", fontWeight: 600 }}>Held, not yet billed</div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{rs(t.grand_total)}</div>
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#94A3B8", margin: "4px 0" }}>DOCTOR VISITS</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={th}>When</th><th style={th}>Doctor</th><th style={th}>Fee</th><th style={th}>GST</th><th style={th}>Total</th><th style={th} /></tr></thead>
          <tbody>
            {data.doctor_visits.length === 0 && <tr><td style={td} colSpan={6}>No doctor visits recorded.</td></tr>}
            {data.doctor_visits.map((v) => (
              <Row key={v.entry_id} entry={v} canVoid={canVoid} onVoid={(e) => setVoiding(e)}
                cells={[fmtDateTime(v.visited_at), <>{v.doctor_name}{v.note ? <div style={{ fontSize: 11, color: "#64748B" }}>{v.note}</div> : null}</>,
                  ...(v.charged === false ? [<span key="nc" style={{ color: "#64748B", fontStyle: "italic" }}>Visit recorded — no charge</span>, "—", "—"] : [rs(v.fee), rs(v.gst_amount), rs(v.line_total)])]} />
            ))}
          </tbody>
        </table>

        <div style={{ fontSize: 12, fontWeight: 700, color: "#94A3B8", margin: "14px 0 4px" }}>NURSING CHARGES</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={th}>Date</th><th style={th}>Item</th><th style={th}>Qty</th><th style={th}>Amount</th><th style={th}>GST</th><th style={th}>Total</th><th style={th} /></tr></thead>
          <tbody>
            {data.nursing.length === 0 && <tr><td style={td} colSpan={7}>No nursing charges yet.</td></tr>}
            {data.nursing.map((n) => (
              <Row key={n.entry_id} entry={n} canVoid={canVoid} onVoid={(e) => setVoiding(e)}
                cells={[n.service_date, <>{n.description}{n.auto_generated ? <span style={{ fontSize: 11, color: "#64748B" }}> · daily{n.confirmed ? " · confirmed" : " · unconfirmed"}</span> : null}{n.adjusted ? <span style={{ fontSize: 11, color: "#B45309" }}> · adjusted</span> : null}</>, n.quantity, rs(n.amount), rs(n.gst_amount), rs(n.line_total)]} />
            ))}
          </tbody>
        </table>
      </div>
      {voiding && <VoidModal entry={voiding} onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); load(); }} />}
    </div>
  );
}
