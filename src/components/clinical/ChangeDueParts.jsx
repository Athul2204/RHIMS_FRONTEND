// src/components/clinical/ChangeDueParts.jsx — Stage 6C building blocks shared by reception, pharmacy and manager screens.
// INTERNAL ONLY (R15): everything here is an on-screen aid for the cashier. None of it may be used in a print page.
import { useEffect, useMemo, useState } from "react";
import { adjustChange, returnChange, writeOffChange } from "../../api/changeDueApi";

export const inr = (v) => `₹${Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const c2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`);
const box = { width: "100%", padding: "10px 12px", borderRadius: 6, border: "1.5px solid #E2E8F0", fontSize: 14, boxSizing: "border-box", outline: "none" };
const lab = { fontSize: 11.5, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: 0.5, margin: "10px 0 4px", display: "block" };

/** What to send with a payment: only what the cashier typed (nothing typed = the old behaviour exactly). */
export function changePayload({ method, value, usePending }) {
  const out = {};
  if (method === "CASH" && value !== "" && value != null) out.amount_received = Number(value).toFixed(2);
  if (usePending) out.use_pending_change = true;
  return out;
}

/** Why the Confirm button must stay disabled, or "" when the box is fine. */
export function receivedProblem({ method, due, value, pending = 0, usePending }) {
  if (method !== "CASH" || value === "" || value == null) return "";
  const cashDue = c2(due - (usePending ? Math.min(pending, due) : 0));
  if (!(Number(value) >= 0) || Number.isNaN(Number(value))) return "Enter the cash received.";
  if (cashDue > 0 && c2(value) < cashDue) return `Amount received is less than ${inr(cashDue)}.`;
  return "";
}

/** "Amount received" (cash only) with a live "Return ₹X" hint, plus the optional "Use pending change" tick. */
export function AmountReceivedField({ method, due, value, onChange, pending = 0, usePending = false, onUsePending }) {
  const credit = usePending ? Math.min(pending, due) : 0;
  const cashDue = c2(due - credit);
  const excess = value !== "" && value != null ? c2(Number(value) - cashDue) : 0;
  if (method !== "CASH" && !(pending > 0)) return null;
  return (
    <div style={{ marginTop: 10 }}>
      {pending > 0 && (
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, background: "#FEF9C3", padding: "8px 10px", borderRadius: 6, marginBottom: 8 }}>
          <input type="checkbox" checked={usePending} onChange={(e) => onUsePending?.(e.target.checked)} />
          <span>Use pending change of this patient — <b>{inr(pending)}</b> available (no cash for that part)</span>
        </label>
      )}
      {method === "CASH" && (cashDue > 0 ? (
        <>
          <label style={lab}>Amount received (cash) — optional</label>
          <input style={box} inputMode="decimal" placeholder={`Same as the amount: ${cashDue.toFixed(2)}`} value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))} />
          {excess > 0 && <div style={{ marginTop: 6, fontSize: 13.5, fontWeight: 700, color: "#B45309" }}>Return {inr(excess)} to the patient — only {inr(cashDue)} will be applied to the bill.</div>}
          {value !== "" && excess < 0 && <div style={{ marginTop: 6, fontSize: 12.5, color: "#B91C1C" }}>Less than the amount to collect ({inr(cashDue)}).</div>}
        </>
      ) : (
        <div style={{ fontSize: 12.5, color: "#15803D" }}>The pending change covers the whole amount — no cash to take.</div>
      ))}
    </div>
  );
}

/** Prominent on-screen reminder shown right after a payment that left change due. NEVER printed. */
export function ChangeDueNotice({ notice, onClose }) {
  if (!notice) return null;
  const cd = notice.change_due && typeof notice.change_due === "object" ? notice.change_due : notice;   // reception wraps the row, pharmacy sends it directly
  const used = notice.pending_change_used;
  if (!cd?.change_due && !used) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 3000, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(15,23,42,0.55)" }} />
      <div role="alertdialog" aria-modal="true" style={{ position: "relative", background: "#fff", borderRadius: 8, padding: "28px 26px", maxWidth: 400, width: "calc(100% - 32px)", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,.25)" }}>
        {cd?.change_due && (
          <>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#B45309", textTransform: "uppercase", letterSpacing: 1 }}>Change due</div>
            <div style={{ fontSize: 34, fontWeight: 800, color: "#B45309", margin: "6px 0" }}>Return {inr(cd.change_due)}</div>
            <div style={{ fontSize: 14, color: "#334155" }}>to <b>{cd.patient_name || "the patient"}</b></div>
            <div style={{ fontSize: 12.5, color: "#64748B", marginTop: 8 }}>Received {inr(cd.amount_received)} · applied to the bill {inr(cd.bill_amount)}</div>
          </>
        )}
        {used && <div style={{ fontSize: 13, color: "#15803D", marginTop: 8 }}>Pending change used on this payment: {inr(used)}</div>}
        <div style={{ fontSize: 11.5, color: "#94A3B8", margin: "12px 0 16px" }}>This reminder is internal. It is not printed on the bill or receipt.</div>
        <button onClick={onClose} autoFocus style={{ padding: "11px 28px", borderRadius: 6, border: "none", background: "#16A34A", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Done</button>
      </div>
    </div>
  );
}

export function ChangeDueBadge({ amount, onClick, title }) {
  if (!(Number(amount) > 0)) return null;
  return (
    <button type="button" onClick={onClick} title={title || "Change due — tap to settle"}
      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 9px", borderRadius: 99, border: "1px solid #FCD34D", background: "#FEF3C7", color: "#92400E", fontSize: 11.5, fontWeight: 700, cursor: onClick ? "pointer" : "default" }}>
      Change due {inr(amount)}
    </button>
  );
}

/**
 * Settle one change due. role 'manager'/'admin' may also write off.
 * adjustTarget (optional): { target: "PHARMACY_BILL", bill_id, label } or { target: "DEPOSIT", consultation_id, label } — Adjust only
 * appears where there is somewhere to apply it.
 */
export function SettleChangeDialog({ item, role, adjustTarget, onClose }) {
  const canWriteOff = role === "manager" || role === "admin";
  const [action, setAction] = useState("RETURN");
  const [amount, setAmount] = useState(String(item.remaining));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const key = useMemo(newKey, [action]);
  useEffect(() => { setAmount(String(item.remaining)); }, [item.remaining]);
  const bad = !(Number(amount) > 0) || Number(amount) > Number(item.remaining) || (action === "WRITEOFF" && !note.trim());

  const go = async () => {
    setBusy(true); setErr("");
    try {
      const body = { amount: Number(amount).toFixed(2), client_key: key };
      if (action === "RETURN") await returnChange(item.change_due_id, { ...body, note });
      else if (action === "ADJUST") await adjustChange(item.change_due_id, { ...body, ...adjustTarget });
      else await writeOffChange(item.change_due_id, { ...body, reason: note.trim() });
      onClose(true);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const opt = (v, label) => (
    <button key={v} onClick={() => setAction(v)} style={{ flex: 1, padding: "9px 6px", borderRadius: 6, cursor: "pointer", fontWeight: 600, fontSize: 13,
      border: `2px solid ${action === v ? "#16A34A" : "#E2E8F0"}`, background: action === v ? "#F0FDF4" : "#fff", color: action === v ? "#15803D" : "#64748B" }}>{label}</button>
  );
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2500, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(15,23,42,0.5)" }} onClick={() => !busy && onClose(false)} />
      <div style={{ position: "relative", background: "#fff", borderRadius: 8, padding: 22, maxWidth: 420, width: "calc(100% - 32px)", boxShadow: "0 20px 60px rgba(0,0,0,.2)" }}>
        <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Settle change due</h3>
        <p style={{ margin: "0 0 10px", fontSize: 13, color: "#475569" }}><b>{item.patient_name || "Walk-in"}</b> — {inr(item.remaining)} left of {inr(item.change_due)}</p>
        <div style={{ display: "flex", gap: 6 }}>
          {opt("RETURN", "Returned in cash")}
          {adjustTarget && opt("ADJUST", "Adjust")}
          {canWriteOff && opt("WRITEOFF", "Write off")}
        </div>
        {action === "ADJUST" && <p style={{ fontSize: 12, color: "#64748B", margin: "8px 0 0" }}>Use it on {adjustTarget?.label || "this payment"}. No cash moves.</p>}
        {!adjustTarget && <p style={{ fontSize: 11.5, color: "#94A3B8", margin: "8px 0 0" }}>To use it on a later bill, tick “Use pending change” when the patient pays, or use Adjust from the pharmacy Collect Payment page.</p>}
        <label style={lab}>Amount (₹)</label>
        <input style={box} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} />
        <label style={lab}>{action === "WRITEOFF" ? "Reason (required)" : "Note (optional)"}</label>
        <input style={box} value={note} onChange={(e) => setNote(e.target.value)} />
        {err && <p style={{ color: "#B91C1C", fontSize: 12.5, margin: "8px 0 0" }}>{err}</p>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
          <button onClick={() => onClose(false)} disabled={busy} style={{ padding: "9px 18px", borderRadius: 6, border: "1.5px solid #E2E8F0", background: "#fff", cursor: "pointer", fontWeight: 600, color: "#64748B" }}>Close</button>
          <button onClick={go} disabled={busy || bad} style={{ padding: "9px 18px", borderRadius: 6, border: "none", background: action === "WRITEOFF" ? "#B91C1C" : "#16A34A", color: "#fff", fontWeight: 700, cursor: busy || bad ? "not-allowed" : "pointer", opacity: busy || bad ? 0.55 : 1 }}>
            {busy ? "Saving…" : action === "RETURN" ? "Mark returned" : action === "ADJUST" ? "Adjust" : "Write off"}
          </button>
        </div>
      </div>
    </div>
  );
}
