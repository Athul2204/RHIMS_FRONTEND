// src/modules/manager/pages/StockApprovalsPage.jsx
//
// Manager side of the bill-based stock workflow. The pharmacist submits a whole purchase bill (or return bill);
// the manager reviews it here as one document and approves it (stock is added / deducted and ONE entry is posted
// to the dealer ledger) or rejects it with a reason (nothing changes; the pharmacist can correct and resubmit).

import { useCallback, useEffect, useState } from "react";
import { Modal, inp } from "../../../components/shared/AdminUI";
import { Toast, useToast } from "../../../components/shared/Toast";
import {
  BillFacts, BillItemsTable, ReviewNote, StatusBadge, STATUS_KEYS, billNumber, fmtDate, fmtDateTime, money, statusLabel,
} from "../../../components/shared/StockBillParts";
import { approveBill, getBill, listBills, rejectBill } from "../../pharmacist/api/purchaseBillsApi";

const G = "#16A34A";
const btn = (kind = "ghost", disabled = false) => ({
  padding: "7px 14px", minHeight: 34, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer",
  opacity: disabled ? 0.6 : 1, border: kind === "ghost" ? "1px solid #D0D5DD" : "none",
  background: kind === "primary" ? G : kind === "danger" ? "#DC2626" : "#fff", color: kind === "ghost" ? "#344054" : "#fff",
});

function ReviewModal({ kind, billId, onClose, onDone, showToast }) {
  const isP = kind === "purchase";
  const [bill, setBill] = useState(null);
  const [mode, setMode] = useState(null); // null | "approve" | "reject"
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getBill(kind, billId).then(setBill).catch((e) => { showToast(e.message, false); onClose(); });
  }, [kind, billId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!bill) return <Modal title="Loading bill…" onClose={onClose} maxWidth="1000px"><div style={{ padding: 30, textAlign: "center", color: "#667085" }}>Loading…</div></Modal>;

  const decide = async (approve) => {
    if (!approve && !notes.trim()) return showToast("Give the pharmacist a reason for rejecting.", false);
    setBusy(true);
    try {
      const res = approve ? await approveBill(kind, billId, notes) : await rejectBill(kind, billId, notes);
      showToast(res.message || (approve ? "Approved." : "Rejected."));
      onDone();
      onClose();
    } catch (e) {
      showToast(e.message, false);
      setBusy(false);
    }
  };

  const pending = bill.status === "SUBMITTED";
  return (
    <Modal
      title={<span>{isP ? "Purchase bill" : "Return bill"} {billNumber(kind, bill)} <span style={{ marginLeft: 8 }}><StatusBadge status={bill.status} /></span></span>}
      subtitle={`Submitted ${fmtDateTime(bill.submitted_at)} by ${bill.created_by_name || "pharmacist"}`}
      onClose={onClose} maxWidth="1000px">
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <ReviewNote bill={bill} />
        <BillFacts kind={kind} bill={bill} />
        <BillItemsTable kind={kind} bill={bill} />

        {pending && (
          <div style={{ fontSize: 13, color: "#344054", background: "#F9FAFB", border: "1px solid #EAECF0", borderRadius: 8, padding: "10px 12px" }}>
            {isP ? (
              <>Approving adds <b>{bill.item_count}</b> item batch{bill.item_count === 1 ? "" : "es"} to stock (sellable immediately) and posts <b>{money(bill.ledger_amount)}</b>{Number(bill.gst_total) > 0 && Number(bill.ledger_amount) !== Number(bill.total_amount) ? <> (incl. {money(bill.gst_total)} GST)</> : null} to <b>{bill.dealer_name}</b>'s ledger as {bill.settlement_method === "PAID" ? "a purchase with a matching payment" : "a purchase owed on credit"}.</>
            ) : (
              <>Approving removes these quantities from stock and posts a <b>{money(bill.ledger_amount)}</b> credit note{Number(bill.gst_total) > 0 && Number(bill.ledger_amount) !== Number(bill.total_amount) ? <> (incl. {money(bill.gst_total)} GST)</> : null} to <b>{bill.dealer_name}</b>'s ledger ({bill.settlement_method === "REFUND" ? "cash refund" : bill.settlement_method === "EXCHANGE" ? "exchange" : "carried forward as credit"}).</>
            )}
          </div>
        )}

        {pending && mode && (
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "#344054" }}>
              {mode === "reject" ? "Reason for rejecting (shown to the pharmacist)" : "Note (optional)"}
              {mode === "reject" && <span style={{ color: "#EF4444" }}> *</span>}
            </label>
            <textarea autoFocus style={{ ...inp, minHeight: 64, marginTop: 4, resize: "vertical" }} value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder={mode === "reject" ? "e.g. Quantity of Paracetamol doesn't match the invoice" : "e.g. Checked against the physical stock"} />
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
          <button style={btn()} onClick={onClose} disabled={busy}>Close</button>
          {pending && !mode && (
            <>
              <button style={{ ...btn("ghost"), color: "#B91C1C", borderColor: "#FECACA" }} onClick={() => setMode("reject")}>Reject…</button>
              <button style={btn("primary")} onClick={() => setMode("approve")}>{isP ? "Approve & add to stock…" : "Approve return…"}</button>
            </>
          )}
          {pending && mode && (
            <>
              <button style={btn()} onClick={() => { setMode(null); setNotes(""); }} disabled={busy}>Back</button>
              {mode === "reject"
                ? <button style={btn("danger", busy)} disabled={busy} onClick={() => decide(false)}>{busy ? "Rejecting…" : "Confirm reject"}</button>
                : <button style={btn("primary", busy)} disabled={busy} onClick={() => decide(true)}>{busy ? "Approving…" : isP ? "Confirm — add to stock" : "Confirm — deduct stock"}</button>}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function StockApprovalsPage() {
  const [kind, setKind] = useState("purchase");
  const [status, setStatus] = useState("SUBMITTED");
  const [search, setSearch] = useState("");
  const [data, setData] = useState({ results: [], counts: {} });
  const [pendingOther, setPendingOther] = useState(0);
  const [loading, setLoading] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [toast, showToast] = useToast();
  const idKey = kind === "purchase" ? "purchase_id" : "return_id";
  const other = kind === "purchase" ? "return" : "purchase";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listBills(kind, { status, search }));
      const o = await listBills(other, { status: "SUBMITTED" });
      setPendingOther(o.count || 0);
    } catch (e) {
      showToast(e.message, false);
    } finally {
      setLoading(false);
    }
  }, [kind, other, status, search, showToast]);

  useEffect(() => { const t = setTimeout(load, search ? 250 : 0); return () => clearTimeout(t); }, [load, search]);

  const counts = data.counts || {};
  const tab = (k, label, n) => (
    <button onClick={() => { setKind(k); setStatus("SUBMITTED"); }} style={{
      padding: "9px 16px", border: "none", background: "transparent", cursor: "pointer", fontSize: 14, fontWeight: 600,
      color: kind === k ? G : "#667085", borderBottom: `2px solid ${kind === k ? G : "transparent"}`,
    }}>
      {label}{n ? <span style={{ marginLeft: 6, background: "#F59E0B", color: "#fff", borderRadius: 999, fontSize: 11, padding: "1px 7px" }}>{n}</span> : null}
    </button>
  );

  return (
    <div style={{ padding: 20, maxWidth: 1200, margin: "0 auto" }}>
      <Toast toast={toast} />
      <h1 style={{ margin: 0, fontSize: 20, color: "#101828" }}>Stock Approvals</h1>
      <p style={{ margin: "2px 0 0", fontSize: 13, color: "#667085" }}>
        Review the pharmacy's purchase bills and returns to providers. Stock changes only when you approve.
      </p>

      <div style={{ display: "flex", borderBottom: "1px solid #EAECF0", margin: "14px 0 12px" }}>
        {tab("purchase", "Purchase bills", kind === "purchase" ? counts.SUBMITTED : pendingOther)}
        {tab("return", "Returns to provider", kind === "return" ? counts.SUBMITTED : pendingOther)}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
        {STATUS_KEYS.filter((s) => s !== "DRAFT").map((s) => (
          <button key={s} onClick={() => setStatus(s)} style={{ ...btn(status === s ? "primary" : "ghost"), padding: "5px 12px", minHeight: 30 }}>
            {statusLabel(s)} ({counts[s] || 0})
          </button>
        ))}
        <button onClick={() => setStatus("")} style={{ ...btn(status === "" ? "primary" : "ghost"), padding: "5px 12px", minHeight: 30 }}>All</button>
        <input style={{ ...inp, maxWidth: 260, marginLeft: "auto" }} placeholder="Search bill no., provider, agent, medicine…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div style={{ border: "1px solid #EAECF0", borderRadius: 8, overflowX: "auto", background: "#fff" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {[kind === "purchase" ? "Bill no." : "Return no.", "Provider", "Agent", "Submitted", "Items", kind === "purchase" ? "Invoice total" : "Credit", "Status", ""].map((h, i) => (
                <th key={i} style={{ textAlign: "left", padding: "9px 12px", fontSize: 12, color: "#475467", background: "#F9FAFB", borderBottom: "1px solid #EAECF0" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.results.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: 30, textAlign: "center", color: "#667085", fontSize: 13 }}>
                {loading ? "Loading…" : status === "SUBMITTED" ? "Nothing waiting for your approval." : "No bills found."}
              </td></tr>
            ) : data.results.map((b) => (
              <tr key={b[idKey]} onClick={() => setOpenId(b[idKey])} style={{ cursor: "pointer" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#F9FAFB")} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 600 }}>{billNumber(kind, b)}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{b.dealer_name}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{b.agent_name}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{b.submitted_at ? fmtDateTime(b.submitted_at) : fmtDate(b.created_at)}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{b.item_count}</td>
                <td style={{ padding: "10px 12px", fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{money(b.ledger_amount)}</td>
                <td style={{ padding: "10px 12px" }}><StatusBadge status={b.status} /></td>
                <td style={{ padding: "10px 12px", fontSize: 13, color: G, fontWeight: 600 }}>{b.status === "SUBMITTED" ? "Review →" : "View"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {openId && <ReviewModal key={`${kind}-${openId}`} kind={kind} billId={openId} showToast={showToast} onClose={() => setOpenId(null)} onDone={load} />}
    </div>
  );
}
