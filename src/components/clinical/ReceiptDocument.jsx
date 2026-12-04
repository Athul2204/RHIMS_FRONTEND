// src/components/clinical/ReceiptDocument.jsx — Stage 6B: English-only print of a payment receipt (REC), deposit receipt (DEP)
// or refund note (RFD). Laid out like the consultation bill (components/print/BillSheet).
// Every number is shown exactly as the server sent it. Internal-only data never reaches this page (R15).
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getReceipt } from "../../api/paymentsApi";
import { PrintShell, BillSheet, BoxTable, TotalsBox, Stamp } from "../print/BillSheet";

const fmt = (v) => Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dt = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const METHOD = { CASH: "Cash", CARD: "Card", UPI: "UPI" };

/** The printable sheet only — exported so it can be rendered / tested on its own. */
export function ReceiptSheet({ doc }) {
  const refund = doc.kind === "REFUND";
  const amountLabel = refund ? "Amount refunded" : doc.kind === "ADVANCE_DEPOSIT" ? "Deposit received" : "Amount received";

  const left = [
    ["Receipt No.", doc.receipt_number],
    ["Patient Name", doc.patient?.name],
    ...(doc.patient?.phone ? [["Phone", doc.patient.phone]] : []),
    ...(doc.bill ? [["Against Bill", `${doc.bill.bill_number}${doc.bill.cancelled ? " (cancelled)" : ""}`]] : []),
  ];
  const right = [
    ["Date", dt(doc.date)],
    ["Method", `${METHOD[doc.method] || doc.method}${doc.upi_reference ? ` · Ref ${doc.upi_reference}` : ""}`],
    ["Received by", doc.collected_by],
    ...(doc.reason ? [["Reason", doc.reason]] : []),
  ];

  const showBill = doc.bill && !doc.bill.cancelled;

  return (
    <BillSheet
      orientation="landscape"
      branch={{ name: doc.branch?.name, address: doc.branch?.address, phone: doc.branch?.phone }}
      title={doc.title}
      stamps={refund ? <Stamp color="#B91C1C">REFUND</Stamp> : null}
      left={left}
      right={right}
      signatures={[`Received by: ${doc.collected_by ?? ""}`, refund ? "Patient signature" : "Authorised signatory"]}
      note={`Computer-generated ${refund ? "refund note" : "receipt"}.`}
    >
      <BoxTable
        columns={[{ label: "Description" }, { label: "Amount", align: "right", width: 110 }]}
        rows={[{
          key: "amt",
          cells: [amountLabel, <span style={{ color: refund ? "#B91C1C" : undefined }}>₹{fmt(doc.amount)}</span>],
        }]}
      />
      {showBill ? (
        <TotalsBox lines={[
          { label: "Bill total", value: `₹${fmt(doc.bill.total)}` },
          { label: "Paid so far", value: `₹${fmt(doc.bill.paid_after)}` },
          { label: "Balance", value: `₹${fmt(doc.bill.balance)}`, bold: true },
        ]} />
      ) : (
        <TotalsBox lines={[{ label: amountLabel, value: `₹${fmt(doc.amount)}`, bold: true }]} />
      )}
    </BillSheet>
  );
}

export default function ReceiptDocument({ role = "pharmacist", backTo }) {
  const { paymentId } = useParams();
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getReceipt(paymentId, role).then(setDoc).catch((e) => setError(e.message)); }, [paymentId, role]);

  return (
    <PrintShell loading={!doc && !error} error={error} ready={!!doc} orientation="landscape" backTo={backTo} errorTitle="Failed to load receipt.">
      {doc && <ReceiptSheet doc={doc} />}
    </PrintShell>
  );
}
