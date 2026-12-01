// src/components/clinical/ChangeDuePage.jsx — Stage 6C: every pending change due of the branch + the day-end cash tally. INTERNAL.
import { useCallback, useEffect, useState } from "react";
import { getCashReport, listPendingChange } from "../../api/changeDueApi";
import { ChangeDueBadge, SettleChangeDialog, inr } from "./ChangeDueParts";

const SRC = { CONSULTATION_BILL: "Consultation bill", PREBOOKING: "Pre-booking", PHARMACY_BILL: "Pharmacy bill", DEPOSIT: "Advance deposit" };

function CashReport() {
  const [day, setDay] = useState(new Date().toLocaleDateString("en-CA"));
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { getCashReport(day).then((r) => { setD(r); setErr(""); }).catch((e) => setErr(e.message)); }, [day]);
  const row = (l, v, strong, color) => <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", fontWeight: strong ? 700 : 400, color }}><span>{l}</span><span>{inr(v)}</span></div>;
  return (
    <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14, marginBottom: 14 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
        <b style={{ fontSize: 15 }}>Day-end cash</b>
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </div>
      {err && <p style={{ color: "#B91C1C", fontSize: 13 }}>{err}</p>}
      {d && (
        <div style={{ fontSize: 13, maxWidth: 440 }}>
          {row("Pharmacy bills (cash)", d.cash_in.pharmacy_bills)}
          {row("Advance deposits (cash)", d.cash_in.advance_deposits)}
          {row("Consultation bills (cash)", d.cash_in.consultation_bills)}
          {row("Pre-bookings (cash)", d.cash_in.prebookings)}
          {row("Extra cash taken (change due)", d.cash_in.excess_received)}
          {row("Total cash in", d.cash_in.total, true)}
          {row("Refunds paid out", d.cash_out.refunds, false, "#B91C1C")}
          {row("Change handed back", d.cash_out.change_returned, false, "#B91C1C")}
          <div style={{ borderTop: "1px solid #E2E8F0", marginTop: 6, paddingTop: 6 }}>{row("Expected in drawer", d.expected_in_drawer, true)}</div>
          <div style={{ marginTop: 8, padding: "8px 10px", background: "#FEF3C7", borderRadius: 6 }}>
            {row(`Still owed to patients (${d.pending_change_due.count})`, d.pending_change_due.amount_owed_to_patients, true, "#92400E")}
            {row("Drawer once all of it is returned", d.drawer_after_returning_pending)}
          </div>
          <p style={{ fontSize: 11.5, color: "#94A3B8", margin: "8px 0 0" }}>Consultation-bill cash is counted by consultation date (bills carry no paid time).</p>
        </div>
      )}
    </div>
  );
}

export default function ChangeDuePage({ role }) {
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState("0");
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [sel, setSel] = useState(null);
  const load = useCallback(async () => {
    try { const r = await listPendingChange(q ? { q } : {}); setRows(r.results); setTotal(r.total_remaining); setError(""); } catch (e) { setError(e.message); }
  }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Change Due</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>Cash taken above a bill amount, waiting to be returned or used. Internal — never printed.</p>
      <CashReport />
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
        <input placeholder="Search patient…" value={q} onChange={(e) => setQ(e.target.value)} style={{ padding: "8px 12px", borderRadius: 6, border: "1.5px solid #E2E8F0", minWidth: 220 }} />
        <span style={{ fontSize: 13, color: "#92400E", fontWeight: 700 }}>Total owed: {inr(total)}</span>
      </div>
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!rows && <p style={{ fontSize: 13, color: "#64748B" }}>Loading…</p>}
      {rows && rows.length === 0 && <p style={{ fontSize: 13, color: "#94A3B8" }}>No pending change due.</p>}
      {(rows || []).map((r) => (
        <div key={r.change_due_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 12, marginBottom: 8, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px" }}>
            <b style={{ fontSize: 14 }}>{r.patient_name || "Walk-in"}</b>
            <div style={{ fontSize: 12, color: "#64748B" }}>{SRC[r.source] || "Payment"} · received {inr(r.amount_received)}, applied {inr(r.bill_amount)} · {new Date(r.collected_at).toLocaleString("en-IN")} · {r.collected_by}</div>
          </div>
          <ChangeDueBadge amount={r.remaining} />
          <button onClick={() => setSel(r)} style={{ padding: "7px 14px", borderRadius: 6, border: "1.5px solid #16A34A", background: "#fff", color: "#15803D", fontWeight: 700, cursor: "pointer" }}>Settle</button>
        </div>
      ))}
      {sel && <SettleChangeDialog item={sel} role={role} onClose={(ok) => { setSel(null); if (ok) load(); }} />}
    </div>
  );
}
