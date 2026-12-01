// src/components/clinical/CreditAccountsPage.jsx — Stage 6D: credit accounts. Pharmacy collects; reception and manager only look.
import { useCallback, useEffect, useState } from "react";
import { getCreditAccount, getCreditOutstanding, listCreditAccounts, payCredit } from "../../api/creditApi";
import { AmountReceivedField, ChangeDueNotice, changePayload, receivedProblem } from "./ChangeDueParts";
import { money } from "./CreditParts";
import useSafeSubmit from "./useSafeSubmit";
import { Chip, Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "./ui";

function CollectDialog({ acc, onClose }) {
  const [amount, setAmount] = useState(String(acc.balance));
  const [method, setMethod] = useState("CASH");
  const [ref, setRef] = useState("");
  const [received, setReceived] = useState("");
  const submit = useSafeSubmit((p) => payCredit(acc.account_id, { amount: Number(amount).toFixed(2), method, upi_reference: ref.trim(), client_key: p.client_key, ...changePayload({ method, value: received }) }));
  const bad = !(Number(amount) > 0) || Number(amount) > Number(acc.balance) || (method === "UPI" && !ref.trim()) || !!receivedProblem({ method, due: Number(amount) || 0, value: received });
  const go = async () => { const r = await submit.run({}); if (r) onClose(r); };
  return (
    <Modal title={`Collect credit payment — ${acc.patient_name}`} onClose={() => !submit.busy && onClose(null)} width={440}>
      <p style={{ fontSize: 13, margin: "0 0 8px" }}>Credit balance <b>{money(acc.balance)}</b>. Any part can be paid now; no approval needed. The oldest bill is paid first.</p>
      <label style={labelStyle}>Amount</label>
      <input style={inputStyle} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label style={labelStyle}>Method</label>
      <select style={inputStyle} value={method} onChange={(e) => setMethod(e.target.value)}><option>CASH</option><option>CARD</option><option>UPI</option></select>
      {method === "UPI" && <input style={{ ...inputStyle, marginTop: 8 }} placeholder="UPI reference number" value={ref} onChange={(e) => setRef(e.target.value)} />}
      <AmountReceivedField method={method} due={Number(amount) || 0} value={received} onChange={setReceived} />
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(null)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Close</button>
        <button onClick={go} disabled={bad || submit.busy} style={bigBtn("#16A34A", "#fff")}>{submit.busy ? "Saving…" : "Collect"}</button>
      </div>
    </Modal>
  );
}

function StatementDialog({ id, onClose }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { getCreditAccount(id).then(setD).catch((e) => setErr(e.message)); }, [id]);
  return (
    <Modal title="Credit statement" onClose={() => onClose()} width={560}>
      {err && <p style={{ color: "#B91C1C", fontSize: 13 }}>{err}</p>}
      {!d && !err && <p style={{ fontSize: 13 }}>Loading…</p>}
      {d && (
        <div style={{ fontSize: 13 }}>
          <p style={{ margin: "0 0 6px" }}><b>{d.patient_name}</b> · approved {money(d.approved_amount)} · paid {money(d.paid)} · <b>owed {money(d.balance)}</b></p>
          {d.responsible && <p style={{ margin: "0 0 8px", color: "#475569" }}>Responsible: {d.responsible.name} ({d.responsible.relation}, {d.responsible.phone}) — {d.responsible.reason}</p>}
          <b>Bills on credit</b>
          {d.bills.map((b) => <div key={b.bill_id}>{b.bill_number}: {money(b.on_credit)} · still owed {money(b.still_owed)}</div>)}
          <div style={{ marginTop: 8 }}><b>Payments</b></div>
          {d.payments.length === 0 && <div style={{ color: "#94A3B8" }}>None yet</div>}
          {d.payments.map((p) => <div key={p.payment_id}>{fmtDateTime(p.collected_at)} · {p.receipt_number} · {money(p.amount)} {p.method}</div>)}
        </div>
      )}
    </Modal>
  );
}

export default function CreditAccountsPage({ role = "pharmacist" }) {
  const [rows, setRows] = useState(null);
  const [rep, setRep] = useState(null);
  const [filter, setFilter] = useState("OPEN");
  const [error, setError] = useState("");
  const [dlg, setDlg] = useState(null);
  const [notice, setNotice] = useState(null);
  const canCollect = role === "pharmacist" || role === "admin";
  const load = useCallback(async () => {
    try {
      setRows((await listCreditAccounts(filter ? { status: filter } : {})).results);
      if (role !== "receptionist") setRep(await getCreditOutstanding());
      setError("");
    } catch (e) { setError(e.message); }
  }, [filter, role]);
  useEffect(() => { load(); }, [load]);
  const done = (r) => { setDlg(null); if (r) { if (r.change_due) setNotice(r.change_due); load(); } };
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Credit Accounts</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>Balances a manager allowed patients to pay later.{canCollect ? " Collect any part, any time." : " View only."}</p>
      {rep && (
        <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 12, marginBottom: 12, fontSize: 13 }}>
          Total owed on credit: <b>{money(rep.total)}</b>
          <span style={{ marginLeft: 12, color: "#64748B" }}>{Object.entries(rep.by_age).map(([k, v]) => `${k} days: ${money(v)}`).join(" · ")}</span>
        </div>
      )}
      <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: 6, borderRadius: 8, border: "1px solid #E2E8F0", marginBottom: 10 }}>
        <option value="OPEN">Open</option><option value="CLOSED">Paid off</option><option value="">All</option>
      </select>
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!rows && !error && <p style={{ fontSize: 13 }}>Loading…</p>}
      {rows && rows.length === 0 && <p style={{ fontSize: 13, color: "#94A3B8" }}>No credit accounts.</p>}
      {rows && rows.map((a) => (
        <div key={a.account_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 12, marginBottom: 8, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px" }}>
            <b>{a.patient_name}</b> <Chip state={a.status === "OPEN" ? (a.overdue ? "DUE" : "PENDING") : "DONE"}>{a.status === "OPEN" ? (a.overdue ? "Overdue" : "Open") : "Paid off"}</Chip>
            <div style={{ fontSize: 12, color: "#64748B" }}>Approved {money(a.approved_amount)} · paid {money(a.paid)} · {a.age_days} day(s) old{a.due_date ? ` · pay by ${a.due_date}` : ""}</div>
          </div>
          <div style={{ fontWeight: 700, color: a.status === "OPEN" ? "#B91C1C" : "#15803D" }}>{money(a.balance)}</div>
          <button onClick={() => setDlg({ type: "statement", id: a.account_id })} style={bigBtn("#fff", "#475569", { border: "1px solid #CBD5E1", minHeight: 34, padding: "2px 12px", fontSize: 12 })}>Statement</button>
          {canCollect && a.status === "OPEN" && <button onClick={() => setDlg({ type: "collect", acc: a })} style={bigBtn("#16A34A", "#fff", { minHeight: 34, padding: "2px 12px", fontSize: 12 })}>Collect payment</button>}
        </div>
      ))}
      {dlg?.type === "collect" && <CollectDialog acc={dlg.acc} onClose={done} />}
      {dlg?.type === "statement" && <StatementDialog id={dlg.id} onClose={() => setDlg(null)} />}
      <ChangeDueNotice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
}
