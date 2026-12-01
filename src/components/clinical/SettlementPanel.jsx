// src/components/clinical/SettlementPanel.jsx — Stage 6B: the pharmacist's settlement page for ONE patient.
// Medicines bill (paid in full or not at all) and treatment / discharge bill (partial payments) side by side,
// ONE "Collect payment" dialog with a split preview, payment history + receipts, deposits, cancel & refund with a countdown.
// The server decides every number; the split preview below only mirrors its default rule so the cashier can adjust it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { applyDeposit, cancelAndRefund, getSettlement, previewCancel, refundDeposit, settle } from "../../api/paymentsApi";
import { apiGet } from "./settlementHelpers";
import { adjustChange, lookupChange } from "../../api/changeDueApi";
import { CreditTag, RequestCreditDialog, creditable } from "./CreditParts";
import { AmountReceivedField, ChangeDueBadge, ChangeDueNotice, changePayload, receivedProblem } from "./ChangeDueParts";
import useSafeSubmit from "./useSafeSubmit";
import { Chip, Modal, SaveStatus, bigBtn, inputStyle, labelStyle } from "./ui";

const money = (v) => `₹${Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const STATE_TEXT = { UNPAID: "Unpaid", PARTIAL: "Partly paid", PAID: "Paid" };
const STATE_CHIP = { UNPAID: "DUE", PARTIAL: "PENDING", PAID: "DONE" };
const c2 = (n) => Math.round(n * 100) / 100;

function Countdown({ seconds }) {
  const [left, setLeft] = useState(seconds);
  const t0 = useRef(Date.now());
  useEffect(() => {
    t0.current = Date.now(); setLeft(seconds);
    const id = setInterval(() => setLeft(Math.max(seconds - Math.floor((Date.now() - t0.current) / 1000), 0)), 1000);
    return () => clearInterval(id);
  }, [seconds]);
  if (left <= 0) return <span style={{ color: "#B45309", fontWeight: 600 }}>Refund window closed — a manager must approve</span>;
  return <span style={{ color: "#15803D", fontWeight: 600 }}>Refund window: {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} left — refund happens now</span>;
}

function CollectDialog({ bills, deposits, patientId, onClose }) {
  const payable = bills.filter((b) => Number(b.balance) > 0 && b.status === "COMPLETED");
  const [chosen, setChosen] = useState(() => new Set(payable.map((b) => b.bill_id)));
  const [method, setMethod] = useState("CASH");
  const [ref, setRef] = useState("");
  const sel = payable.filter((b) => chosen.has(b.bill_id));
  const due = c2(sel.reduce((a, b) => a + Number(b.balance), 0));
  const [amount, setAmount] = useState(String(due));
  const [manual, setManual] = useState({});
  const [received, setReceived] = useState("");              // Stage 6C (internal): cash above the amount becomes change due
  useEffect(() => { setAmount(String(due)); setManual({}); }, [due]);

  const split = useMemo(() => {                      // mirrors the server default: medicines bill in full first, rest to treatment
    let left = Number(amount) || 0; const out = {};
    [...sel].sort((a, b) => Number(a.partial_allowed) - Number(b.partial_allowed) || a.bill_id - b.bill_id).forEach((b) => {
      const bal = Number(b.balance);
      let take = b.partial_allowed ? Math.min(bal, left) : (bal <= left ? bal : 0);
      if (manual[b.bill_id] !== undefined) take = Number(manual[b.bill_id]) || 0;
      out[b.bill_id] = c2(take); left = c2(left - take);
    });
    return out;
  }, [sel, amount, manual]);
  const splitSum = c2(Object.values(split).reduce((a, b) => a + b, 0));
  const bad = splitSum !== c2(Number(amount) || 0) || !(Number(amount) > 0) || (method === "UPI" && !ref.trim()) || Number(amount) > due
    || !!receivedProblem({ method, due: Number(amount) || 0, value: received });
  const submit = useSafeSubmit((p) => settle({ bill_ids: sel.map((b) => b.bill_id), amount: p.amount, method, upi_reference: ref.trim(), split: p.split, client_key: p.client_key, ...changePayload({ method, value: received }) }));
  const go = async () => { const r = await submit.run({ amount: Number(amount).toFixed(2), split: Object.fromEntries(Object.entries(split).map(([k, v]) => [k, v.toFixed(2)])) }); if (r) onClose(r); };

  return (
    <Modal title="Collect payment" onClose={() => !submit.busy && onClose(null)} width={520}>
      {payable.map((b) => (
        <label key={b.bill_id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "5px 0", borderBottom: "1px solid #F1F5F9" }}>
          <input type="checkbox" checked={chosen.has(b.bill_id)} onChange={(e) => setChosen((s) => { const n = new Set(s); e.target.checked ? n.add(b.bill_id) : n.delete(b.bill_id); return n; })} />
          <span style={{ flex: 1 }}>{b.bill_number} <small style={{ color: "#64748B" }}>{b.partial_allowed ? "treatment" : "medicines — paid in full"}</small></span>
          <b>{money(b.balance)}</b>
        </label>
      ))}
      <label style={labelStyle}>Amount collected (₹)</label>
      <input style={inputStyle} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setManual({}); }} />
      <label style={labelStyle}>Method</label>
      <div style={{ display: "flex", gap: 6 }}>
        {["CASH", "CARD", "UPI"].map((m) => (
          <button key={m} onClick={() => setMethod(m)} style={bigBtn(method === m ? "#16A34A" : "#fff", method === m ? "#fff" : "#475569", { border: "1px solid #CBD5E1", flex: 1 })}>{m === "CASH" ? "Cash" : m === "CARD" ? "Card" : "UPI"}</button>
        ))}
      </div>
      {method === "UPI" && <input style={{ ...inputStyle, marginTop: 8 }} placeholder="UPI reference number" value={ref} onChange={(e) => setRef(e.target.value)} />}
      <AmountReceivedField method={method} due={Number(amount) || 0} value={received} onChange={setReceived} />
      <div style={{ marginTop: 12, padding: 10, background: "#F8FAFC", borderRadius: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#64748B", marginBottom: 4 }}>SPLIT — one receipt per bill</div>
        {sel.map((b) => (
          <div key={b.bill_id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, marginBottom: 4 }}>
            <span style={{ flex: 1 }}>{b.bill_number}</span>
            <input style={{ ...inputStyle, width: 110, padding: "5px 8px", textAlign: "right" }} inputMode="decimal" value={manual[b.bill_id] ?? split[b.bill_id] ?? 0}
              disabled={!b.partial_allowed && false} onChange={(e) => setManual((m) => ({ ...m, [b.bill_id]: e.target.value }))} />
          </div>
        ))}
        {splitSum !== c2(Number(amount) || 0) && <div style={{ color: "#B91C1C", fontSize: 12 }}>The split ({money(splitSum)}) must equal the amount collected. A medicines bill is paid in full ({"or ₹0"}).</div>}
        {Number(amount) > due && <div style={{ color: "#B91C1C", fontSize: 12 }}>More than the balance ({money(due)}). Change due is not handled yet.</div>}
      </div>
      {Number(deposits?.unapplied) > 0 && <p style={{ fontSize: 12, color: "#15803D", margin: "8px 0 0" }}>Advance deposit available: {money(deposits.unapplied)} — use “Apply deposit” on a bill first if the patient wants it used.</p>}
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(null)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button onClick={go} disabled={submit.busy || bad || sel.length === 0} style={bigBtn("#16A34A", "#fff", { opacity: submit.busy || bad ? 0.5 : 1 })}>{submit.busy ? "Saving…" : "Collect"}</button>
      </div>
    </Modal>
  );
}

function RefundDialog({ bill, onClose }) {
  const [info, setInfo] = useState(null);
  const [scope, setScope] = useState("BILL");
  const [picked, setPicked] = useState(new Set());
  const [reason, setReason] = useState("");
  const [quote, setQuote] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { apiGet(`/pharmacist/payments/bill/${bill.bill_id}/`).then(setInfo).catch((e) => setErr(e.message)); }, [bill.bill_id]);
  const items = [...picked].map((k) => { const [kind, id] = k.split(":"); return { kind, line_id: Number(id) }; });
  useEffect(() => {
    setQuote(null);
    if (scope === "ITEMS" && items.length === 0) return;
    previewCancel(bill.bill_id, { scope, items }).then(setQuote).catch((e) => setErr(e.message));
  }, [scope, picked]); // eslint-disable-line
  const submit = useSafeSubmit((p) => cancelAndRefund(bill.bill_id, { scope, items, reason: reason.trim() }));
  const go = async () => { const r = await submit.run({}); if (r) onClose(r); };
  const seconds = info?.bill?.refund_window_seconds_left ?? 0;

  return (
    <Modal title={`Cancel & refund — ${bill.bill_number}`} onClose={() => !submit.busy && onClose(null)} width={520}>
      {info && <p style={{ margin: "0 0 8px", fontSize: 12.5 }}><Countdown seconds={seconds} /></p>}
      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        {[["BILL", "Whole bill"], ["ITEMS", "Some items"]].map(([v, l]) => (
          <button key={v} onClick={() => setScope(v)} style={bigBtn(scope === v ? "#B91C1C" : "#fff", scope === v ? "#fff" : "#475569", { border: "1px solid #CBD5E1", flex: 1 })}>{l}</button>
        ))}
      </div>
      {scope === "ITEMS" && (info?.lines || []).map((l) => {
        const k = `${l.kind}:${l.line_id}`;
        return (
          <label key={k} style={{ display: "flex", gap: 8, fontSize: 13, padding: "4px 0", borderBottom: "1px solid #F1F5F9" }}>
            <input type="checkbox" checked={picked.has(k)} onChange={(e) => setPicked((s) => { const n = new Set(s); e.target.checked ? n.add(k) : n.delete(k); return n; })} />
            <span style={{ flex: 1 }}>{l.name} × {l.quantity}</span><b>{money(l.amount)}</b>
          </label>
        );
      })}
      <label style={labelStyle}>Reason (required)</label>
      <input style={inputStyle} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. wrong medicine billed" />
      {quote && (
        <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: "#FEF2F2", fontSize: 13 }}>
          Refund to the patient: <b>{money(quote.refund_amount)}</b>
          {quote.needs_approval && <div style={{ color: "#B45309", marginTop: 3 }}>This will be sent to a manager for approval. Nothing changes until they approve.</div>}
        </div>
      )}
      {err && <p style={{ color: "#B91C1C", fontSize: 12.5 }}>{err}</p>}
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(null)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Close</button>
        <button onClick={go} disabled={submit.busy || !reason.trim() || !quote} style={bigBtn("#B91C1C", "#fff", { opacity: !reason.trim() || !quote ? 0.5 : 1 })}>
          {quote?.needs_approval ? "Request refund" : "Cancel & refund now"}
        </button>
      </div>
    </Modal>
  );
}

function DepositRefundDialog({ consultationId, unapplied, onClose }) {
  const [amount, setAmount] = useState(String(unapplied));
  const [method, setMethod] = useState("CASH");
  const [reason, setReason] = useState("");
  const submit = useSafeSubmit((p) => refundDeposit({ consultation_id: consultationId, amount: Number(amount).toFixed(2), method, reason: reason.trim(), client_key: p.client_key }));
  const bad = !(Number(amount) > 0) || Number(amount) > Number(unapplied) || !reason.trim();
  const go = async () => { const r = await submit.run({}); if (r) onClose(r); };
  return (
    <Modal title="Refund unused deposit" onClose={() => !submit.busy && onClose(null)}>
      <p style={{ fontSize: 13, margin: "0 0 6px" }}>Unused deposit: <b>{money(unapplied)}</b></p>
      <label style={labelStyle}>Amount to give back (₹)</label>
      <input style={inputStyle} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label style={labelStyle}>Method</label>
      <select style={inputStyle} value={method} onChange={(e) => setMethod(e.target.value)}><option value="CASH">Cash</option><option value="CARD">Card</option><option value="UPI">UPI</option></select>
      <label style={labelStyle}>Reason (required)</label>
      <input style={inputStyle} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. discharged, balance returned" />
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(null)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button onClick={go} disabled={submit.busy || bad} style={bigBtn("#B91C1C", "#fff", { opacity: bad ? 0.5 : 1 })}>{submit.busy ? "Saving…" : "Refund deposit"}</button>
      </div>
    </Modal>
  );
}

function BillCard({ b, payments, canAct, accent, onRefund, onDeposit, deposits, printReceipt, pendingChange, onUseChange }) {
  const mine = payments.filter((p) => p.bill_id === b.bill_id);
  return (
    <div style={{ border: "1px solid #E2E8F0", borderRadius: 6, padding: 10, marginBottom: 8, background: b.status === "CANCELLED" ? "#F8FAFC" : "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
        <b style={{ fontSize: 13.5 }}>{b.bill_number}<CreditTag credit={b.credit} /></b>
        <Chip state={b.status === "CANCELLED" ? "CANCELLED" : STATE_CHIP[b.payment_state]}>{b.status === "CANCELLED" ? "Cancelled" : STATE_TEXT[b.payment_state]}</Chip>
      </div>
      <div style={{ display: "flex", gap: 14, fontSize: 12.5, margin: "6px 0" }}>
        <span>Total <b>{money(b.total)}</b></span><span>Paid <b style={{ color: "#15803D" }}>{money(b.paid)}</b></span>
        <span>Balance <b style={{ color: Number(b.balance) > 0 ? "#B91C1C" : "#15803D" }}>{money(b.balance)}</b></span>
      </div>
      {mine.map((p) => (
        <div key={p.payment_id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: p.kind === "REFUND" ? "#B91C1C" : "#475569", padding: "2px 0" }}>
          <span>{p.receipt_number} · {p.method}{p.upi_reference ? ` ${p.upi_reference}` : ""}</span>
          <span>{p.kind === "REFUND" ? "−" : ""}{money(p.amount)} <button onClick={() => printReceipt(p.payment_id)} style={{ border: 0, background: "none", color: accent, cursor: "pointer", fontSize: 12 }}>Print</button></span>
        </div>
      ))}
      {canAct && b.status !== "CANCELLED" && (
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          {onRefund && Number(b.paid) > 0 && !b.credit && <button onClick={() => onRefund(b)} style={{ ...bigBtn("#fff", "#B91C1C", { border: "1px solid #FCA5A5", padding: "5px 10px", fontSize: 12 }) }}>Cancel / refund</button>}
          {pendingChange > 0 && Number(b.balance) > 0 && b.status === "COMPLETED" && (
            <button onClick={() => onUseChange(b)} style={{ ...bigBtn("#fff", "#92400E", { border: "1px solid #FCD34D", padding: "5px 10px", fontSize: 12 }) }}>Use pending change ₹{Math.min(pendingChange, Number(b.balance)).toFixed(2)}</button>
          )}
          {Number(deposits?.unapplied) > 0 && Number(b.balance) > 0 && b.status === "COMPLETED" && (
            <button onClick={() => onDeposit(b)} style={{ ...bigBtn("#fff", "#15803D", { border: "1px solid #86EFAC", padding: "5px 10px", fontSize: 12 }) }}>Apply deposit</button>
          )}
        </div>
      )}
    </div>
  );
}

export default function SettlementPanel({ consultationId, canAct = true, accent = "#16A34A", receiptBase = "/pharmacy/receipt", role = "pharmacist", backTo = null }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");
  const [changeNotice, setChangeNotice] = useState(null);        // Stage 6C: "Return ₹X to patient" — on screen only
  const [pendingChange, setPendingChange] = useState({ total: 0, items: [] });
  const navigate = useNavigate();
  const load = useCallback(async () => { try { setData(await getSettlement(consultationId)); setError(""); } catch (e) { setError(e.message); } }, [consultationId]);
  useEffect(() => { setData(null); load(); }, [load]);
  const loadChange = useCallback(async (pid) => {
    if (!pid) return;
    try { const r = await lookupChange({ patient_id: pid }); setPendingChange({ total: parseFloat(r.pending_change_due) || 0, items: r.items || [] }); } catch { /* badge is optional */ }
  }, []);
  useEffect(() => { if (data?.patient_id) loadChange(data.patient_id); }, [data?.patient_id, loadChange]);

  // Use the patient's pending change toward one bill (no cash moves): oldest change due first.
  const useChange = async (b) => {
    let want = Math.min(pendingChange.total, Number(b.balance));
    if (!(want > 0)) return;
    try {
      for (const it of pendingChange.items) {
        if (want <= 0) break;
        const take = Math.min(Number(it.remaining), want);
        if (take > 0) { await adjustChange(it.change_due_id, { target: "PHARMACY_BILL", bill_id: b.bill_id, amount: take.toFixed(2), client_key: `${it.change_due_id}-${b.bill_id}-${take.toFixed(2)}-${b.paid}` }); want = c2(want - take); }
      }
      setNotice("Pending change used on this bill."); load(); loadChange(data.patient_id);
    } catch (e) { setError(e.message); load(); loadChange(data.patient_id); }
  };
  const printReceipt = (id) => navigate(`${receiptBase}/${id}`, backTo ? { state: { backTo } } : undefined);

  const useDeposit = async (b) => {
    const max = Math.min(Number(data.deposits.unapplied), Number(b.balance));
    const amt = window.prompt(`Apply how much deposit to ${b.bill_number}? (up to ${max.toFixed(2)})`, max.toFixed(2));
    if (!amt) return;
    try { await applyDeposit({ bill_id: b.bill_id, amount: Number(amt).toFixed(2) }); setNotice("Deposit applied."); load(); } catch (e) { setError(e.message); }
  };

  if (error && !data) return <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>;
  if (!data) return <p style={{ color: "#64748B", fontSize: 13 }}>Loading…</p>;
  const owing = data.bills.filter((b) => b.status === "COMPLETED" && Number(b.balance) > 0);
  const done = (r) => {
    setDialog(null);
    if (r?.change_due) setChangeNotice(r.change_due);            // internal reminder — never printed
    if (r) {
      setNotice(r.outcome === "PENDING_APPROVAL" ? "Sent to a manager for approval." : r.outcome === "DONE" ? "Cancelled and refunded." : r.payment?.kind === "REFUND" ? "Deposit refunded." : "Payment saved.");
      load();
      const rc = r.payment?.kind === "REFUND" ? r.payment : null;
      if (rc) printReceipt(rc.payment_id);
    }
  };
  const col = (title, rows) => (
    <div style={{ flex: "1 1 280px" }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: "#64748B", marginBottom: 6 }}>{title}</div>
      {rows.length === 0 && <p style={{ fontSize: 12.5, color: "#94A3B8" }}>No issued bills.</p>}
      {rows.map((b) => <BillCard key={b.bill_id} b={b} payments={data.payments} canAct={canAct} accent={accent} deposits={data.deposits}
        onRefund={role === "reception" ? null : (x) => setDialog({ type: "refund", bill: x })} onDeposit={useDeposit} printReceipt={printReceipt}
        pendingChange={pendingChange.total} onUseChange={useChange} />)}
    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16 }}>{data.patient_name}</h3>
        <ChangeDueBadge amount={pendingChange.total} title="This patient has cash to get back. Use it on a bill below, or settle it under Change Due." />
        {Number(data.deposits.received) > 0 && <span style={{ fontSize: 12.5, color: "#15803D" }}>Deposit {money(data.deposits.received)} · unused {money(data.deposits.unapplied)}</span>}
        {canAct && role !== "reception" && Number(data.deposits.unapplied) > 0 && <button onClick={() => setDialog({ type: "depositRefund" })} style={bigBtn("#fff", "#B91C1C", { border: "1px solid #FCA5A5", padding: "6px 12px", fontSize: 12.5 })}>Refund unused deposit</button>}
        {canAct && creditable(data.bills).length > 0 && <button onClick={() => setDialog({ type: "credit" })} style={bigBtn("#fff", "#92400E", { border: "1px solid #FCD34D", padding: "6px 12px", fontSize: 12.5 })}>Request credit</button>}
        {canAct && owing.length > 0 && <button onClick={() => setDialog({ type: "collect" })} style={{ ...bigBtn(accent, "#fff"), marginLeft: "auto" }}>Collect payment</button>}
      </div>
      {notice && <p style={{ fontSize: 12.5, color: "#15803D", margin: "0 0 8px" }}>{notice}</p>}
      {error && <p style={{ fontSize: 12.5, color: "#B91C1C", margin: "0 0 8px" }}>{error}</p>}
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        {col("MEDICINES BILL — paid in full", data.medicines)}
        {col("TREATMENT / DISCHARGE BILL — partial payments allowed", data.treatment)}
      </div>
      <ChangeDueNotice notice={changeNotice} onClose={() => { setChangeNotice(null); loadChange(data.patient_id); }} />
      {dialog?.type === "collect" && <CollectDialog bills={data.bills} deposits={data.deposits} patientId={data.patient_id} onClose={done} />}
      {dialog?.type === "credit" && <RequestCreditDialog bills={creditable(data.bills)} onClose={(r) => { setDialog(null); if (r) { setNotice("Credit request sent to the manager."); load(); } }} />}
      {dialog?.type === "depositRefund" && <DepositRefundDialog consultationId={consultationId} unapplied={data.deposits.unapplied} onClose={done} />}
      {dialog?.type === "refund" && <RefundDialog bill={dialog.bill} onClose={done} />}
    </div>
  );
}
