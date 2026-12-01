// src/modules/manager/pages/LabMoneyPage.jsx — Stage 8D
// One page per branch. The view follows the branch's lab type:
//   HOSPITAL    -> "Lab profit"      (revenue, costs, profit, margin %)
//   THIRD_PARTY -> "Lab collections" (information only; not hospital revenue)
// Used by the manager (/manager/lab-money) and by a group admin (/admin/lab-money, with a branch chosen).
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { Toast, useToast } from "../../../components/shared/Toast";
import { getLabMoney, downloadLabMoneyCsv, recordLabPartnerPayment } from "../api/managerApi";

const ACCENT = "#16A34A";
const fmt = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const PERIODS = [["today", "Today"], ["week", "This week"], ["month", "This month"], ["custom", "Custom"]];
const todayStr = () => new Date().toISOString().split("T")[0];

const card = { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: "14px 16px" };
const inp = { padding: "8px 10px", borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 13, color: "#1E293B" };
const btn = { padding: "8px 14px", borderRadius: 8, border: "1px solid #E2E8F0", background: "#fff", fontWeight: 600, fontSize: 12, cursor: "pointer" };
const th = { textAlign: "left", fontSize: 11, color: "#64748B", padding: "8px 10px", borderBottom: "1px solid #E2E8F0", whiteSpace: "nowrap" };
const td = { fontSize: 13, color: "#1E293B", padding: "8px 10px", borderBottom: "1px solid #F1F5F9" };
const num = { ...td, textAlign: "right", fontVariantNumeric: "tabular-nums" };

function Stat({ label, value, sub, color }) {
  return (
    <div style={card}>
      <div style={{ fontSize: 12, color: "#64748B", marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || "#0F172A" }}>{value}</div>
      {sub ? <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 2 }}>{sub}</div> : null}
    </div>
  );
}

function Table({ title, head, rows, empty = "Nothing in this period.", right = [] }) {
  return (
    <div style={{ ...card, padding: 0, overflowX: "auto" }}>
      <div style={{ padding: "12px 16px", fontWeight: 700, fontSize: 14, color: "#0F172A" }}>{title}</div>
      {rows.length === 0 ? <div style={{ padding: "0 16px 16px", fontSize: 13, color: "#94A3B8" }}>{empty}</div> : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{head.map((h, i) => <th key={h} style={{ ...th, textAlign: right.includes(i) ? "right" : "left" }}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} style={right.includes(j) ? num : td}>{c}</td>)}</tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

function PartnerModal({ onClose, onSaved, branchId, showToast }) {
  const [form, setForm] = useState({ amount: "", date: todayStr(), title: "", receipt_number: "" });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => {
    setSaving(true); setErr("");
    try {
      await recordLabPartnerPayment({ ...form, ...(branchId ? { branch: branchId } : {}) });
      showToast("Partner payment recorded");
      onSaved();
    } catch (e) {
      const d = e?.response?.data;
      setErr(d?.error || Object.values(d?.errors || {}).join(" ") || "Could not save.");
    } finally { setSaving(false); }
  };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <div style={{ background: "#fff", borderRadius: 8, width: "100%", maxWidth: 440, padding: 22 }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Partner payment received</h3>
        <p style={{ margin: "0 0 14px", fontSize: 12, color: "#64748B" }}>Rent or share the third-party lab paid the hospital. Saved as Other Income. Only this counts as hospital income.</p>
        {[["Amount received (₹)", "amount", "number"], ["Date", "date", "date"], ["Note (optional)", "title", "text"], ["Receipt no (optional)", "receipt_number", "text"]].map(([l, k, t]) => (
          <label key={k} style={{ display: "block", marginBottom: 10, fontSize: 12, color: "#475569" }}>{l}
            <input type={t} min={t === "number" ? "0" : undefined} max={k === "date" ? todayStr() : undefined} value={form[k]} onChange={(e) => set(k, e.target.value)} style={{ ...inp, width: "100%", boxSizing: "border-box", marginTop: 4 }} />
          </label>
        ))}
        {err ? <div style={{ color: "#DC2626", fontSize: 12, marginBottom: 8 }}>{err}</div> : null}
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button style={btn} onClick={onClose}>Cancel</button>
          <button style={{ ...btn, background: ACCENT, color: "#fff", borderColor: ACCENT }} disabled={saving || !form.amount} onClick={save}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

function Reconciliation({ rc, third }) {
  const ok = Number(rc.difference) === 0;
  return (
    <div style={{ ...card, borderColor: ok ? "#BBF7D0" : "#FECACA", background: ok ? "#F0FDF4" : "#FEF2F2", fontSize: 13, color: "#334155" }}>
      <b>Ties to the Finance dashboard:</b>{" "}
      {third
        ? `its lab figure is ${fmt(rc.finance_lab_figure)} here (third-party collections of ${fmt(rc.collected_by_third_party_lab)} are excluded); partner payments of ${fmt(rc.partner_payments_in_hospital_income)} appear under Other income.`
        : `lab figure ${fmt(rc.finance_lab_figure)} = collected ${fmt(rc.lab_revenue_collected)} + waived ${fmt(rc.plus_waived)} + on credit ${fmt(rc.plus_on_credit)}.`}
      {ok ? " ✓" : ` Difference: ${fmt(rc.difference)}`}
    </div>
  );
}

function Collections({ d, onPartner }) {
  const c = d.cards;
  return (
    <>
      <div style={{ ...card, background: "#FFFBEB", borderColor: "#FDE68A", fontSize: 13, color: "#92400E" }}>{d.label}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }}>
        <Stat label="Bills raised" value={c.bills_raised} />
        <Stat label="Total billed" value={fmt(c.total_billed)} />
        <Stat label="Discounts" value={fmt(c.discounts)} />
        <Stat label="Collected" value={fmt(c.collected.total)} color={ACCENT}
          sub={`Cash ${fmt(c.collected.cash)} · UPI ${fmt(c.collected.upi)} · Card ${fmt(c.collected.card)}${c.collected.other ? ` · Other ${fmt(c.collected.other)}` : ""}`} />
        <Stat label="Pending" value={fmt(c.pending)} sub={`${c.pending_count} bill(s)`} color="#D97706" />
      </div>
      <div style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Partner payments to the hospital</div>
          <div style={{ fontSize: 12, color: "#64748B" }}>{d.partner_payments.note}</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: ACCENT, marginTop: 4 }}>{fmt(d.partner_payments.total)}</div>
        </div>
        <button style={{ ...btn, background: ACCENT, color: "#fff", borderColor: ACCENT }} onClick={onPartner}>+ Record payment received</button>
      </div>
      {d.partner_payments.rows.length > 0 && (
        <Table title="Partner payments received" head={["Date", "Note", "Receipt", "Amount"]} right={[3]}
          rows={d.partner_payments.rows.map((r) => [r.date, r.title, r.receipt_number || "—", fmt(r.amount)])} />
      )}
      <Table title="Day by day" head={["Date", "Bills", "Billed", "Collected", "Pending"]} right={[1, 2, 3, 4]}
        rows={d.by_day.map((r) => [r.date, r.bills, fmt(r.billed), fmt(r.collected), fmt(r.pending)])} />
      <Table title="Test-wise" head={["Test", "Count", "Amount"]} right={[1, 2]}
        rows={d.by_test.map((r) => [r.name, r.count, fmt(r.amount)])} />
      <Table title="Bills (read-only)" head={["Bill no", "Patient", "Amount", "Status", "Date"]} right={[2]}
        rows={d.bills.map((r) => [r.bill_number, r.patient, fmt(r.amount), r.paid_status === "PAID" ? "Paid" : "Pending", r.date])} />
      <Reconciliation rc={d.reconciliation} third />
    </>
  );
}

function Profit({ d }) {
  const { revenue: rv, costs: co } = d;
  const maxBar = Math.max(1, ...d.trend.map((t) => Math.max(t.revenue, t.costs)));
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }}>
        <Stat label="Revenue" value={fmt(rv.total)} sub={`Counter ${fmt(rv.counter.amount)} · Discharge bills ${fmt(rv.discharge_bills.amount)}`} />
        <Stat label="Costs" value={fmt(co.total)} sub={`Salaries ${fmt(co.salaries.amount)} · Lab expenses ${fmt(co.lab_expenses.amount)}`} />
        <Stat label="Profit" value={fmt(d.profit)} color={d.profit < 0 ? "#DC2626" : ACCENT} />
        <Stat label="Margin" value={d.margin_percent === null ? "—" : `${d.margin_percent}%`} sub={d.margin_percent === null ? "No revenue yet" : undefined} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }}>
        <Stat label="Discounts given" value={fmt(rv.discounts)} />
        <Stat label="Waived (lost revenue)" value={fmt(rv.waived)} color="#DC2626" />
        <Stat label="On credit (receivable)" value={fmt(rv.on_credit)} color="#D97706" />
        <Stat label="Pending" value={fmt(rv.pending)} sub={`${rv.pending_count} bill(s) not yet paid or settled`} color="#D97706" />
      </div>
      <div style={{ ...card, fontSize: 12, color: "#64748B" }}>{rv.note} {co.consumables_note}</div>
      <div style={card}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Month by month</div>
        {d.trend.map((t) => (
          <div key={t.month} style={{ display: "grid", gridTemplateColumns: "80px 1fr 110px", gap: 10, alignItems: "center", marginBottom: 8, fontSize: 12 }}>
            <span>{t.month}</span>
            <div>
              <div style={{ height: 8, width: `${(t.revenue / maxBar) * 100}%`, background: ACCENT, borderRadius: 4, marginBottom: 3 }} title={`Revenue ${fmt(t.revenue)}`} />
              <div style={{ height: 8, width: `${(t.costs / maxBar) * 100}%`, background: "#F97316", borderRadius: 4 }} title={`Costs ${fmt(t.costs)}`} />
            </div>
            <span style={{ textAlign: "right", color: t.profit < 0 ? "#DC2626" : "#0F172A", fontWeight: 600 }}>{fmt(t.profit)}</span>
          </div>
        ))}
        <div style={{ fontSize: 11, color: "#94A3B8" }}>Green = revenue, orange = costs, right = profit.</div>
      </div>
      <Table title="Top tests by revenue" head={["Test", "Count", "Revenue"]} right={[1, 2]} rows={d.top_tests.map((r) => [r.name, r.count, fmt(r.revenue)])} />
      <div style={{ ...card, background: "#FFFBEB", borderColor: "#FDE68A" }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: "#92400E" }}>Receivables</div>
        <div style={{ fontSize: 13, color: "#92400E", marginTop: 4 }}>
          On credit {fmt(d.receivables.on_credit)} + pending {fmt(d.receivables.pending)} = <b>{fmt(d.receivables.total)}</b> still to come in.
        </div>
      </div>
      <Reconciliation rc={d.reconciliation} />
    </>
  );
}

export default function LabMoneyPage() {
  const { isGroupAdmin, branches, selectedBranch } = useAuth();
  const [period, setPeriod] = useState("month");
  const [start, setStart] = useState(todayStr());
  const [end, setEnd] = useState(todayStr());
  const [branchId, setBranchId] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [partner, setPartner] = useState(false);
  const [toast, showToast] = useToast();

  useEffect(() => {
    if (!isGroupAdmin) return;
    setBranchId((cur) => cur ?? selectedBranch ?? branches?.[0]?.branch_id ?? null);
  }, [isGroupAdmin, selectedBranch, branches]);

  const params = useCallback(() => ({
    period, ...(period === "custom" ? { start, end } : {}), ...(isGroupAdmin && branchId ? { branch: branchId } : {}),
  }), [period, start, end, isGroupAdmin, branchId]);

  const load = useCallback(async () => {
    if (isGroupAdmin && !branchId) { setLoading(false); return; }
    if (period === "custom" && start > end) { setError("Start date must be before the end date."); return; }
    setLoading(true); setError("");
    try { setData(await getLabMoney(params())); }
    catch (e) { setData(null); setError(e?.response?.data?.error || e?.response?.data?.detail || "Could not load lab money."); }
    finally { setLoading(false); }
  }, [params, isGroupAdmin, branchId, period, start, end]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = async () => {
    try { await downloadLabMoneyCsv(params()); } catch { showToast("Could not export", false); }
  };

  const third = data?.lab_operator === "THIRD_PARTY";
  const title = !data ? "Lab Money" : third ? "Lab collections" : "Lab profit";

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14, maxWidth: 1100 }}>
      <Toast toast={toast} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 18, color: "#0F172A" }}>{title}</h1>
          <div style={{ fontSize: 13, color: "#64748B" }}>
            {data ? `${data.branch.name} · ${third ? "Third-party lab" : "Hospital-run lab"} · ${data.period.start} to ${data.period.end}` : "One lab per branch"}
          </div>
        </div>
        <button style={btn} disabled={!data} onClick={exportCsv}>⬇ CSV</button>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {isGroupAdmin && (
          <select style={inp} value={branchId ?? ""} onChange={(e) => setBranchId(Number(e.target.value) || null)}>
            <option value="">Choose a branch…</option>
            {(branches || []).map((b) => <option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}
          </select>
        )}
        {PERIODS.map(([k, l]) => (
          <button key={k} onClick={() => setPeriod(k)} style={{ ...btn, ...(period === k ? { background: ACCENT, color: "#fff", borderColor: ACCENT } : {}) }}>{l}</button>
        ))}
        {period === "custom" && (<>
          <input type="date" style={inp} value={start} max={end} onChange={(e) => setStart(e.target.value)} />
          <span style={{ color: "#94A3B8" }}>to</span>
          <input type="date" style={inp} value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </>)}
      </div>

      {isGroupAdmin && !branchId ? <div style={card}>Choose a branch: lab money is shown per branch, because each branch has one lab type.</div>
        : loading ? <div style={card}>Loading…</div>
        : error ? <div style={{ ...card, color: "#DC2626" }}>{error}</div>
        : data ? (third ? <Collections d={data} onPartner={() => setPartner(true)} /> : <Profit d={data} />) : null}

      {partner && (
        <PartnerModal branchId={isGroupAdmin ? branchId : null} showToast={showToast}
          onClose={() => setPartner(false)} onSaved={() => { setPartner(false); load(); }} />
      )}
    </div>
  );
}
