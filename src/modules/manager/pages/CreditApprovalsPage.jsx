// src/modules/manager/pages/CreditApprovalsPage.jsx — Stage 6D: only a manager approves or rejects credit.
import { useCallback, useEffect, useState } from "react";
import { decideCredit, listCreditRequests } from "../../../api/creditApi";
import { Chip, Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";
import { money } from "../../../components/clinical/CreditParts";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";

function DecideDialog({ req, mode, onClose }) {
  const [note, setNote] = useState("");
  const submit = useSafeSubmit(() => decideCredit(req.request_id, mode, { note }));
  const go = async () => { const r = await submit.run({}); if (r) onClose(true); };
  return (
    <Modal title={mode === "approve" ? "Approve credit" : "Reject credit"} onClose={() => !submit.busy && onClose(false)} width={460}>
      <p style={{ fontSize: 13, margin: "0 0 6px" }}><b>{req.patient_name}</b> · {money(req.amount)}<br />Reason: {req.reason}</p>
      {mode === "approve" && <p style={{ fontSize: 12, color: "#92400E", margin: "0 0 6px" }}>The patient will still owe this money. Medicines on a prescribed-medicines bill are given out right after you approve.</p>}
      <label style={labelStyle}>Note</label>
      <input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} />
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(false)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Close</button>
        <button onClick={go} disabled={submit.busy} style={bigBtn(mode === "approve" ? "#16A34A" : "#B91C1C", "#fff")}>{submit.busy ? "Saving…" : mode === "approve" ? "Approve credit" : "Reject"}</button>
      </div>
    </Modal>
  );
}

export default function CreditApprovalsPage() {
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("REQUESTED");
  const [error, setError] = useState("");
  const [dlg, setDlg] = useState(null);
  const load = useCallback(async () => { try { setRows((await listCreditRequests(filter)).results); setError(""); } catch (e) { setError(e.message); } }, [filter]);
  useEffect(() => { load(); }, [load]);
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Credit Approvals</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>Pharmacy and reception ask; only you decide. Credit is still owed — it is not a waiver.</p>
      <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: 6, borderRadius: 8, border: "1px solid #E2E8F0", marginBottom: 10 }}>
        <option value="REQUESTED">Waiting</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option>
      </select>
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!rows && !error && <p style={{ fontSize: 13 }}>Loading…</p>}
      {rows && rows.length === 0 && <p style={{ fontSize: 13, color: "#94A3B8" }}>Nothing here.</p>}
      {rows && rows.map((r) => (
        <div key={r.request_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 12, marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <b>{r.patient_name}</b> <span style={{ fontWeight: 700 }}>{money(r.amount)}</span>
            <Chip state={r.status === "REQUESTED" ? "PENDING" : r.status === "APPROVED" ? "DONE" : "CANCELLED"}>{r.status === "REQUESTED" ? "Waiting" : r.status === "APPROVED" ? "Approved" : "Rejected"}</Chip>
          </div>
          <div style={{ fontSize: 12.5, color: "#475569", margin: "4px 0" }}>
            Bills: {r.bills.map((b) => b.bill_number).join(", ")}<br />
            Reason: {r.reason}<br />
            Responsible: {r.responsible_name} ({r.responsible_relation}) · {r.responsible_phone}{r.due_date ? ` · pay by ${r.due_date}` : ""}<br />
            Asked by {r.requested_by} · {fmtDateTime(r.requested_at)}{r.decided_by ? ` · decided by ${r.decided_by}` : ""}{r.decision_note ? ` — ${r.decision_note}` : ""}
          </div>
          {r.status === "REQUESTED" && (
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setDlg({ req: r, mode: "approve" })} style={bigBtn("#16A34A", "#fff", { minHeight: 34, padding: "2px 14px", fontSize: 12.5 })}>Approve</button>
              <button onClick={() => setDlg({ req: r, mode: "reject" })} style={bigBtn("#fff", "#B91C1C", { border: "1px solid #FCA5A5", minHeight: 34, padding: "2px 14px", fontSize: 12.5 })}>Reject</button>
            </div>
          )}
        </div>
      ))}
      {dlg && <DecideDialog {...dlg} onClose={(ok) => { setDlg(null); if (ok) load(); }} />}
    </div>
  );
}
