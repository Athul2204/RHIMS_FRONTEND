// src/components/clinical/ReceiptDocument.jsx — Stage 6B: A5, English-only print of a payment receipt (REC), deposit receipt (DEP)
// or refund note (RFD). Every number is shown exactly as the server sent it. Internal-only data never reaches this page (R15).
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getReceipt } from "../../api/paymentsApi";

const fmt = (v) => Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dt = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const METHOD = { CASH: "Cash", CARD: "Card", UPI: "UPI" };

const CSS = `
.rcp{font-family:Inter,Arial,sans-serif;color:#0F172A;font-size:9.5pt;max-width:148mm;margin:0 auto;background:#fff;padding:14px}
.rcp .hd{text-align:center;border-bottom:2px solid #E5E7EB;padding-bottom:6px;margin-bottom:8px}.rcp .hd h1{font-size:14pt;margin:0}.rcp .hd p{margin:1px 0 0;font-size:8.5pt;color:#64748B}
.rcp h2{text-align:center;font-size:12pt;margin:6px 0 8px;letter-spacing:.5px}.rcp h2.rfd{color:#B91C1C}
.rcp .row{display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid #F1F5F9}.rcp .row span:first-child{color:#64748B}
.rcp .amt{margin:10px 0;border:1.5px solid #0F172A;border-radius:6px;padding:8px 10px;display:flex;justify-content:space-between;font-size:13pt;font-weight:700;break-inside:avoid}
.rcp .box{border:1px solid #E5E7EB;border-radius:5px;padding:5px 8px;margin-top:6px;break-inside:avoid}.rcp .box .row:last-child{border-bottom:0;font-weight:700}
.rcp .sign{margin-top:26px;display:flex;justify-content:space-between;font-size:8pt;color:#64748B}.rcp .sign div{border-top:1px solid #94A3B8;padding-top:3px;min-width:42mm;text-align:center}
.rcp .ft{margin-top:10px;border-top:1px dashed #E5E7EB;padding-top:5px;text-align:center;font-size:7.5pt;color:#94A3B8}
@media print{@page{size:A5 portrait;margin:8mm}body{margin:0;background:#fff}.no-print{display:none!important}.rcp-page{padding:0!important;background:#fff!important}.rcp{padding:0}}
`;

export default function ReceiptDocument({ role = "pharmacist", backTo }) {
  const { paymentId } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getReceipt(paymentId, role).then(setDoc).catch((e) => setError(e.message)); }, [paymentId, role]);

  return (
    <div className="rcp-page" style={{ padding: 16, background: "#F1F5F9", minHeight: "100vh" }}>
      <style>{CSS}</style>
      <div className="no-print" style={{ maxWidth: "148mm", margin: "0 auto 12px", display: "flex", gap: 8 }}>
        <button onClick={() => navigate(backTo || -1)} style={{ padding: "7px 14px", border: "1px solid #CBD5E1", borderRadius: 8, background: "#fff", cursor: "pointer" }}>← Back</button>
        <button onClick={() => window.print()} disabled={!doc} style={{ marginLeft: "auto", padding: "7px 14px", border: "1px solid #16A34A", borderRadius: 8, background: "#16A34A", color: "#fff", cursor: "pointer" }}>Print A5</button>
      </div>
      {error && <p style={{ color: "#B91C1C" }}>{error}</p>}
      {!doc && !error && <p>Loading…</p>}
      {doc && (
        <div className="rcp">
          <div className="hd"><h1>{doc.branch.name}</h1><p>{doc.branch.code}</p></div>
          <h2 className={doc.kind === "REFUND" ? "rfd" : ""}>{doc.title.toUpperCase()}</h2>
          <div className="row"><span>Receipt no.</span><b>{doc.receipt_number}</b></div>
          <div className="row"><span>Date</span><span>{dt(doc.date)}</span></div>
          <div className="row"><span>Patient</span><span>{doc.patient.name}</span></div>
          {doc.patient.phone && <div className="row"><span>Phone</span><span>{doc.patient.phone}</span></div>}
          {doc.bill && <div className="row"><span>Against bill</span><span>{doc.bill.bill_number}{doc.bill.cancelled ? " (cancelled)" : ""}</span></div>}
          <div className="row"><span>Method</span><span>{METHOD[doc.method] || doc.method}{doc.upi_reference ? ` · Ref ${doc.upi_reference}` : ""}</span></div>
          {doc.reason && <div className="row"><span>Reason</span><span>{doc.reason}</span></div>}
          <div className="amt"><span>{doc.kind === "REFUND" ? "Amount refunded" : doc.kind === "ADVANCE_DEPOSIT" ? "Deposit received" : "Amount received"}</span><span>₹{fmt(doc.amount)}</span></div>
          {doc.bill && !doc.bill.cancelled && (
            <div className="box">
              <div className="row"><span>Bill total</span><span>₹{fmt(doc.bill.total)}</span></div>
              <div className="row"><span>Paid so far</span><span>₹{fmt(doc.bill.paid_after)}</span></div>
              <div className="row"><span>Balance</span><span>₹{fmt(doc.bill.balance)}</span></div>
            </div>
          )}
          <div className="sign"><div>Received by: {doc.collected_by}</div><div>{doc.kind === "REFUND" ? "Patient signature" : "Authorised signatory"}</div></div>
          <div className="ft">Computer-generated {doc.kind === "REFUND" ? "refund note" : "receipt"}</div>
        </div>
      )}
    </div>
  );
}
