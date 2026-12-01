// src/modules/manager/pages/WaiverApprovalsPage.jsx — Stage 8: only a manager approves or rejects a waiver.
// A waiver CANCELS a pending amount (credit, by contrast, is still owed). Bills and items stay on record.
import { useCallback, useEffect, useState } from "react";
import { decideWaiver, getWaivers } from "../../../api/dischargeApi";
import { Chip, Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";

const money = (v) => `₹${Number(v ?? 0).toFixed(2)}`;

function DecideDialog({ req, mode, onClose }) {
  const [note, setNote] = useState("");
  const [release, setRelease] = useState(true);
  const submit = useSafeSubmit((p) => decideWaiver(req.request_id, mode, p));
  const go = async () => { const r = await submit.run(mode === "approve" ? { note, release_medicines: release } : { note }); if (r) onClose(true); };
  return (
    <Modal title={mode === "approve" ? "Approve waiver" : "Reject waiver"} onClose={() => !submit.busy && onClose(false)} width={480}>
      <p style={{ fontSize: 13, margin: "0 0 6px" }}>
        <b>{req.patient_name}</b> · {req.stay_number || "—"} · <b>{money(req.amount)}</b><br />
        {req.category_label}: {req.reason}<br />
        <span style={{ color: "#64748B" }}>Asked by {req.requested_by} ({req.requested_role})</span>
      </p>
      {mode === "approve" && (<>
        <p style={{ fontSize: 12, color: "#92400E", margin: "0 0 8px" }}>
          This <b>cancels</b> the amount: the patient will not pay it later. It is recorded under your name, and the bills and items stay on record.
        </p>
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, cursor: "pointer", padding: "8px 10px", border: "1.5px solid #E2E8F0", borderRadius: 8 }}>
          <input type="checkbox" checked={release} onChange={(e) => setRelease(e.target.checked)} style={{ marginTop: 3 }} />
          <span><b>Release the medicines</b><br /><span style={{ color: "#64748B", fontSize: 12 }}>
            If a prescribed-medicines bill is pending, it is covered too and the medicines are given out (stock goes down). Untick to waive only the stay, treatment and lab charges.</span></span>
        </label>
      </>)}
      <label style={labelStyle}>Note</label>
      <input style={inputStyle} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(false)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Close</button>
        <button onClick={go} disabled={submit.busy} style={bigBtn(mode === "approve" ? "#7C3AED" : "#B91C1C", "#fff")}>{submit.busy ? "Saving…" : mode === "approve" ? "Approve waiver" : "Reject"}</button>
      </div>
    </Modal>
  );
}

export default function WaiverApprovalsPage() {
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("REQUESTED");
  const [error, setError] = useState("");
  const [dlg, setDlg] = useState(null);
  const load = useCallback(async () => {
    try { setRows((await getWaivers(filter ? { status: filter } : {})).results); setError(""); } catch (e) { setError(e.message); }
  }, [filter]);
  useEffect(() => { load(); }, [load]);
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Waiver Approvals</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>
        Doctors, pharmacy and reception ask; only you decide. A waiver <b>cancels</b> a pending amount at discharge — it is never paid later. Every waiver is on the exception report.
      </p>
      <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: 6, borderRadius: 8, border: "1px solid #E2E8F0", marginBottom: 10 }}>
        <option value="REQUESTED">Waiting</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option>
      </select>
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!rows && !error && <p style={{ fontSize: 13 }}>Loading…</p>}
      {rows && rows.length === 0 && <p style={{ fontSize: 13, color: "#94A3B8" }}>Nothing here.</p>}
      {rows && rows.map((r) => (
        <div key={r.request_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 12, marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <b>{r.patient_name}</b> <span style={{ color: "#64748B", fontSize: 12 }}>{r.stay_number}</span>
            <span style={{ fontWeight: 700 }}>{money(r.amount)}</span>
            <Chip state={r.status === "REQUESTED" ? "PENDING" : r.status === "APPROVED" ? "DONE" : "CANCELLED"}>{r.status === "REQUESTED" ? "Waiting" : r.status === "APPROVED" ? `Approved ${money(r.amount_waived)}` : "Rejected"}</Chip>
          </div>
          <div style={{ fontSize: 12.5, color: "#475569", margin: "4px 0" }}>
            {r.category_label}: {r.reason}<br />
            Asked by {r.requested_by} ({r.requested_role}) · {fmtDateTime(r.requested_at)}
            {r.decided_by ? ` · decided by ${r.decided_by}` : ""}{r.decision_note ? ` — ${r.decision_note}` : ""}
            {r.status === "APPROVED" && r.bills.length > 0 && <><br />Applied to: {r.bills.map((b) => `${b.bill_number} (${money(b.amount)})`).join(", ")}{r.release_medicines ? " · medicines released" : ""}</>}
          </div>
          {r.status === "REQUESTED" && (
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setDlg({ req: r, mode: "approve" })} style={bigBtn("#7C3AED", "#fff", { minHeight: 34, padding: "2px 14px", fontSize: 12.5 })}>Approve</button>
              <button onClick={() => setDlg({ req: r, mode: "reject" })} style={bigBtn("#fff", "#B91C1C", { border: "1px solid #FCA5A5", minHeight: 34, padding: "2px 14px", fontSize: 12.5 })}>Reject</button>
            </div>
          )}
        </div>
      ))}
      {dlg && <DecideDialog {...dlg} onClose={(ok) => { setDlg(null); if (ok) load(); }} />}
    </div>
  );
}
