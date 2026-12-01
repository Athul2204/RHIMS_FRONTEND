// src/modules/manager/pages/RefundApprovalsPage.jsx — Stage 6B: refund requests made after the refund window (D44).
import { useCallback, useEffect, useState } from "react";
import { decideRefund, getCollections, getReconcile, listRefundRequests } from "../../../api/paymentsApi";
import { Chip, Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";
import useBranchScope from "../../admin/hooks/useBranchScope";

const money = (v) => `₹${Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function DecideDialog({ req, mode, onClose }) {
  const [note, setNote] = useState("");
  const [writeOff, setWriteOff] = useState(true);
  const submit = useSafeSubmit(() => {
    const stock_actions = {};
    (req.items || []).forEach((i) => { stock_actions[`${i.kind}:${i.line_id}`] = writeOff ? "WRITE_OFF" : "RETURN_TO_STOCK"; });
    return decideRefund(req.request_id, mode, { note, stock_actions });
  });
  const go = async () => { const r = await submit.run({}); if (r) onClose(true); };
  return (
    <Modal title={mode === "approve" ? "Approve refund" : "Reject refund"} onClose={() => !submit.busy && onClose(false)}>
      <p style={{ fontSize: 13, margin: "0 0 6px" }}>{req.bill_number} · refund <b>{money(req.amount)}</b><br />Reason: {req.reason}</p>
      {mode === "approve" && (
        <>
          <label style={labelStyle}>Medicines that were already dispensed</label>
          <select style={inputStyle} value={writeOff ? "W" : "R"} onChange={(e) => setWriteOff(e.target.value === "W")}>
            <option value="W">Write off (do not put back on the shelf)</option>
            <option value="R">Return to stock (sealed, still sellable)</option>
          </select>
          <p style={{ fontSize: 11.5, color: "#64748B" }}>Bedside / stay lines are never put back on the shelf; they are released as unbilled.</p>
        </>
      )}
      <label style={labelStyle}>Note</label>
      <input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} />
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(false)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Close</button>
        <button onClick={go} disabled={submit.busy} style={bigBtn(mode === "approve" ? "#16A34A" : "#B91C1C", "#fff")}>{submit.busy ? "Saving…" : mode === "approve" ? "Approve & refund" : "Reject"}</button>
      </div>
    </Modal>
  );
}

function CollectionsCard() {
  const today = new Date().toLocaleDateString("en-CA");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { getCollections({ from, to }).then((d) => { setData(d); setErr(""); }).catch((e) => setErr(e.message)); }, [from, to]);
  const rows = [["PAYMENT", "Bill payments"], ["ADVANCE_DEPOSIT", "Advance deposits"], ["REFUND", "Refunds"]];
  return (
    <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 12, marginBottom: 14 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
        <b style={{ fontSize: 14 }}>Collections (money actually received)</b>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /> – <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {err && <p style={{ color: "#B91C1C", fontSize: 12.5 }}>{err}</p>}
      {data && (
        <table style={{ width: "100%", fontSize: 12.5, borderCollapse: "collapse" }}>
          <thead><tr style={{ color: "#64748B", textAlign: "right" }}><th style={{ textAlign: "left" }}> </th><th>Cash</th><th>Card</th><th>UPI</th><th>Total</th></tr></thead>
          <tbody>
            {rows.map(([k, l]) => (
              <tr key={k} style={{ textAlign: "right", color: k === "REFUND" ? "#B91C1C" : "#0F172A" }}>
                <td style={{ textAlign: "left" }}>{l}</td><td>{money(data.by_method[k].CASH)}</td><td>{money(data.by_method[k].CARD)}</td><td>{money(data.by_method[k].UPI)}</td><td><b>{money(data.totals[k])}</b></td>
              </tr>
            ))}
            <tr style={{ textAlign: "right", borderTop: "1px solid #E2E8F0" }}><td style={{ textAlign: "left" }}><b>Net received</b></td><td /><td /><td /><td><b>{money(data.totals.NET)}</b></td></tr>
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function RefundApprovalsPage() {
  const { isGroupAdmin, selectedBranch, listParams } = useBranchScope();
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("PENDING");
  const [error, setError] = useState("");
  const [dlg, setDlg] = useState(null);
  const [check, setCheck] = useState(null);
  const load = useCallback(async () => { try { setRows((await listRefundRequests(filter)).results); setError(""); } catch (e) { setError(e.message); } }, [filter]);
  useEffect(() => { load(); }, [load]);
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Refund Approvals</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>Cancel-and-refund requests made after the refund window. You cannot approve a request you made yourself.</p>
      <CollectionsCard />
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: 6, borderRadius: 8, border: "1px solid #E2E8F0" }}>
          <option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option>
        </select>
        <button onClick={async () => setCheck(await (isGroupAdmin && !selectedBranch ? Promise.reject(new Error("Choose a branch in the header switcher first.")) : getReconcile(listParams)).catch((e) => ({ ok: false, problems: [{ problem: e.message }] })))} style={bigBtn("#fff", "#475569", { border: "1px solid #CBD5E1", marginLeft: "auto" })}>Run payment check</button>
      </div>
      {check && <p style={{ fontSize: 13, color: check.ok ? "#15803D" : "#B91C1C" }}>{check.ok ? "Payment ledger is consistent." : `${check.problems.length} problem(s): ${check.problems.map((p) => `${p.bill || p.account || ""} ${p.problem}`).join("; ")}`}</p>}
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!rows && <p style={{ fontSize: 13, color: "#64748B" }}>Loading…</p>}
      {rows && rows.length === 0 && <p style={{ fontSize: 13, color: "#94A3B8" }}>Nothing here.</p>}
      {(rows || []).map((r) => (
        <div key={r.request_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 12, marginBottom: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <b>{r.bill_number} · {r.scope === "BILL" ? "whole bill" : `${r.items.length} item(s)`}</b>
            <Chip state={r.status === "PENDING" ? "PENDING" : r.status === "APPROVED" ? "DONE" : "CANCELLED"}>{r.status}</Chip>
          </div>
          <div style={{ fontSize: 13, margin: "4px 0" }}>Refund {money(r.amount)} · {r.reason}</div>
          <div style={{ fontSize: 12, color: "#64748B" }}>Asked by {r.requested_by} · {fmtDateTime(r.requested_at)}{r.decided_by ? ` · decided by ${r.decided_by}` : ""}{r.decision_note ? ` — ${r.decision_note}` : ""}</div>
          {r.status === "PENDING" && (
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button onClick={() => setDlg({ req: r, mode: "approve" })} style={bigBtn("#16A34A", "#fff", { padding: "6px 12px", fontSize: 12.5 })}>Approve</button>
              <button onClick={() => setDlg({ req: r, mode: "reject" })} style={bigBtn("#fff", "#B91C1C", { border: "1px solid #FCA5A5", padding: "6px 12px", fontSize: 12.5 })}>Reject</button>
            </div>
          )}
        </div>
      ))}
      {dlg && <DecideDialog {...dlg} onClose={(ok) => { setDlg(null); if (ok) load(); }} />}
    </div>
  );
}
