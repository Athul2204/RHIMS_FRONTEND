// src/components/clinical/BackdateApprovals.jsx
// Pharmacist / manager: approve or reject a nurse's late entry (H6). Shared by both modules.
import { useCallback, useEffect, useState } from "react";
import { decideBackdate, getBackdateRequests } from "../../api/clinicalApi";
import { Chip, bigBtn, fmtDateTime, inputStyle } from "./ui";

const TABS = [["PENDING", "Waiting"], ["APPROVED", "Approved"], ["REJECTED", "Rejected"], ["USED", "Used"]];

export default function BackdateApprovals({ accent = "#16A34A" }) {
  const [status, setStatus] = useState("PENDING");
  const [rows, setRows] = useState([]);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows((await getBackdateRequests(status)).results ?? []); setError(""); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const decide = async (r, decision) => {
    if (busy) return;
    setBusy(r.approval_id); setError("");
    try { await decideBackdate(r.approval_id, decision, notes[r.approval_id] ?? ""); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(null); }
  };

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ fontSize: 18, fontWeight: 600, color: "#0F172A", margin: 0 }}>Late entries</h1>
      <p style={{ fontSize: 13, color: "#94A3B8", margin: "2px 0 16px" }}>
        A nurse wants to record work further back than the normal limit. Approving lets her save it with that time; the approval is recorded.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setStatus(k)}
            style={{ padding: "9px 16px", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer",
              border: `1.5px solid ${status === k ? accent : "#E2E8F0"}`, background: status === k ? `${accent}12` : "#fff", color: status === k ? accent : "#475569" }}>
            {label}
          </button>
        ))}
      </div>
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {loading ? <p style={{ textAlign: "center", color: "#94A3B8", padding: 30 }}>Loading…</p>
        : rows.length === 0 ? <p style={{ textAlign: "center", color: "#64748B", padding: 40, fontWeight: 600 }}>Nothing here</p>
        : (
          <div style={{ display: "grid", gap: 12 }}>
            {rows.map((r) => (
              <div key={r.approval_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{r.order_title}</div>
                    <div style={{ fontSize: 13, color: "#475569", marginTop: 3 }}>
                      {r.requested_by_name} wants to record it as <strong>{r.outcome.toLowerCase()}</strong> at <strong>{fmtDateTime(r.requested_done_at)}</strong>
                    </div>
                    <div style={{ fontSize: 13, color: "#334155", marginTop: 6 }}>Reason: {r.reason}</div>
                    <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 4 }}>Requested {fmtDateTime(r.created_at)}</div>
                  </div>
                  <Chip state={r.status === "APPROVED" || r.status === "USED" ? "DONE" : r.status === "REJECTED" ? "MISSED" : "DUE"}>{r.status}</Chip>
                </div>
                {r.status === "PENDING" ? (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
                    <input placeholder="Note (optional)" value={notes[r.approval_id] ?? ""} onChange={(e) => setNotes((p) => ({ ...p, [r.approval_id]: e.target.value }))}
                      style={{ ...inputStyle, flex: "1 1 200px", width: "auto" }} />
                    <button disabled={busy === r.approval_id} onClick={() => decide(r, "approve")} style={bigBtn("#16A34A", "#fff", { minHeight: 42 })}>Approve</button>
                    <button disabled={busy === r.approval_id} onClick={() => decide(r, "reject")} style={bigBtn("#fff", "#DC2626", { minHeight: 42, border: "1px solid #FCA5A5" })}>Reject</button>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: "#64748B", marginTop: 8 }}>
                    Decided by {r.decided_by_name || "—"}{r.decision_note ? ` — ${r.decision_note}` : ""}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
