// src/modules/receptionist/pages/DepositsPage.jsx — Stage 6B: advance deposits against an Observation / IP stay (D32, D33).
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createDeposit, listDeposits } from "../../../api/paymentsApi";
import { getStayList } from "../../../api/stayBillsApi";
import { AmountReceivedField, ChangeDueNotice, changePayload, receivedProblem } from "../../../components/clinical/ChangeDueParts";
import { Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";

const money = (v) => `₹${Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function DepositForm({ stay, onClose }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [ref, setRef] = useState("");
  const [received, setReceived] = useState("");
  const submit = useSafeSubmit((p) => createDeposit({ consultation_id: stay.consultation_id, amount: Number(amount).toFixed(2), method, upi_reference: ref.trim(), client_key: p.client_key, ...changePayload({ method, value: received }) }));
  const bad = !(Number(amount) > 0) || (method === "UPI" && !ref.trim()) || !!receivedProblem({ method, due: Number(amount) || 0, value: received });
  const go = async () => { const r = await submit.run({}); if (r) onClose(r.payment, r.change_due); };
  return (
    <Modal title={`Advance deposit — ${stay.patient_name}`} onClose={() => !submit.busy && onClose(null)}>
      <label style={labelStyle}>Amount (₹)</label>
      <input style={inputStyle} inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label style={labelStyle}>Method</label>
      <select style={inputStyle} value={method} onChange={(e) => setMethod(e.target.value)}><option value="CASH">Cash</option><option value="CARD">Card</option><option value="UPI">UPI</option></select>
      {method === "UPI" && <input style={{ ...inputStyle, marginTop: 8 }} placeholder="UPI reference number" value={ref} onChange={(e) => setRef(e.target.value)} />}
      <AmountReceivedField method={method} due={Number(amount) || 0} value={received} onChange={setReceived} />
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(null)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button onClick={go} disabled={submit.busy || bad} style={bigBtn("#16A34A", "#fff", { opacity: bad ? 0.5 : 1 })}>{submit.busy ? "Saving…" : "Take deposit"}</button>
      </div>
    </Modal>
  );
}

export default function DepositsPage() {
  const navigate = useNavigate();
  const [stays, setStays] = useState(null);
  const [sel, setSel] = useState(null);
  const [dep, setDep] = useState(null);
  const [form, setForm] = useState(false);
  const [error, setError] = useState("");
  const [afterNotice, setAfterNotice] = useState(null);      // { notice, paymentId }: show "Return ₹X", then open the receipt
  useEffect(() => { getStayList("reception", { scope: "active" }).then((d) => setStays(d.results)).catch((e) => setError(e.message)); }, []);
  const loadDep = useCallback(async () => { if (!sel) return; try { setDep(await listDeposits(sel.consultation_id)); } catch (e) { setError(e.message); } }, [sel]);
  useEffect(() => { setDep(null); loadDep(); }, [loadDep]);
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Advance Deposits</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>Take a deposit against an admitted patient's account. Bills are paid at the pharmacy.</p>
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(240px, 340px) 1fr", gap: 16, alignItems: "start" }}>
        <div>
          {!stays && <p style={{ fontSize: 13, color: "#64748B" }}>Loading…</p>}
          {(stays || []).map((s) => (
            <button key={s.stay_id} onClick={() => setSel(s)} style={{ display: "block", width: "100%", textAlign: "left", padding: "9px 11px", marginBottom: 6, borderRadius: 6, cursor: "pointer",
              border: `1.5px solid ${sel?.stay_id === s.stay_id ? "#16A34A" : "#E2E8F0"}`, background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><b style={{ fontSize: 13.5 }}>{s.patient_name}</b>
                <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: s.cleared ? "#DCFCE7" : "#FEF3C7", color: s.cleared ? "#15803D" : "#B45309" }}>{s.cleared ? "Cleared" : "Pending"}</span></div>
              <div style={{ fontSize: 12, color: "#475569", marginTop: 3 }}>Total {money(s.summary.total_charges)} · Paid {money(s.summary.paid)} · Balance <b>{money(s.summary.balance)}</b></div>
            </button>
          ))}
        </div>
        <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16, minHeight: 160 }}>
          {!sel && <p style={{ color: "#94A3B8", fontSize: 13 }}>Select a patient.</p>}
          {sel && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 16 }}>{sel.patient_name}</h3>
                <button onClick={() => setForm(true)} style={{ ...bigBtn("#16A34A", "#fff"), marginLeft: "auto" }}>Take deposit</button>
              </div>
              {dep && <p style={{ fontSize: 13, margin: "8px 0" }}>Deposits received <b>{money(dep.received)}</b> · not yet used <b>{money(dep.unapplied)}</b></p>}
              {(dep?.deposits || []).map((d) => (
                <div key={d.payment_id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", borderBottom: "1px solid #F1F5F9" }}>
                  <span>{d.receipt_number} · {d.method} · {fmtDateTime(d.collected_at)}</span>
                  <span>{money(d.amount)} <button onClick={() => navigate(`/reception/deposits/receipt/${d.payment_id}`)} style={{ border: 0, background: "none", color: "#16A34A", cursor: "pointer" }}>Print</button></span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
      <ChangeDueNotice notice={afterNotice?.notice} onClose={() => { const id = afterNotice.paymentId; setAfterNotice(null); navigate(`/reception/deposits/receipt/${id}`); }} />
      {form && sel && <DepositForm stay={sel} onClose={(p, cd) => {
        setForm(false);
        if (!p) return;
        loadDep();
        if (cd) setAfterNotice({ notice: cd, paymentId: p.payment_id });
        else navigate(`/reception/deposits/receipt/${p.payment_id}`);
      }} />}
    </div>
  );
}
