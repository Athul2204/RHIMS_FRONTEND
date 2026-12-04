// src/modules/receptionist/pages/PrintConsultationBillPage.jsx
//
// The reference bill layout. Every other bill / receipt (pharmacy, lab, stay,
// payment / deposit receipt) is built from the same shared pieces in
// components/print/BillSheet.jsx so they all look identical on paper.
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getBillDetail } from "../api/receptionApi";
import { flattenFormError } from "../../../utils/formErrors";
import { PrintShell, BillSheet, BoxTable, TotalsBox, inr } from "../../../components/print/BillSheet";

/** The printable sheet only — exported so it can be rendered / tested on its own. */
export function ConsultationBillDocument({ bill }) {
  const formattedDate = bill.consultation_date
    ? new Date(bill.consultation_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

  const totalFee = parseFloat(bill.total_amount ?? bill.consultation_fee ?? 0);
  const regFee = parseFloat(bill.registration_fee ?? 0);
  const baseFee = parseFloat(bill.consultation_fee ?? 0);
  const discountAmt = parseFloat(bill.discount_amount ?? 0);
  const subtotalFee = baseFee + regFee;

  const ageGender = [bill.patient_age != null ? `${bill.patient_age}` : null, bill.patient_gender]
    .filter(Boolean).join(" / ") || "—";

  // Line items for the fee table
  const lineItems = [
    {
      label: "Consultation Fee",
      tag: [bill.consultation_type === "REVISIT" ? "Revisit" : null, bill.billed_department_name || null].filter(Boolean).join(" · "),
      amount: baseFee,
    },
    ...(regFee > 0 ? [{ label: "MRD Registration Fee (One-time)", amount: regFee }] : []),
    ...(discountAmt > 0 ? [{ label: "Discount", amount: -discountAmt, isDiscount: true }] : []),
  ];

  const rows = lineItems.map(item => ({
    key: item.label,
    cells: [
      <span style={{ color: item.isDiscount ? "#DC2626" : undefined }}>
        {item.label}{item.tag && <span style={{ fontSize: 10, color: "#2563EB", fontWeight: 600 }}> ({item.tag})</span>}
      </span>,
      <span style={{ color: item.isDiscount ? "#DC2626" : undefined }}>
        {item.isDiscount ? "− " : ""}{inr(Math.abs(item.amount))}
      </span>,
    ],
  }));

  return (
    <BillSheet
        orientation="landscape"
      branch={{ name: bill.branch_name, address: bill.branch_address, phone: bill.branch_phone }}
      title="Visit Bill"
      left={[
        ["MRD No.", bill.patient_mrd],
        ["Patient Name", bill.patient_name],
        ["Phone", bill.patient_phone],
        ["OP Number", bill.op_number],
      ]}
      right={[
        ["Date", formattedDate],
        ["Age / Gender", ageGender],
        ["Doctor Name", bill.doctor_name],
        ["Bill No.", bill.bill_number],
      ]}
      >
      <BoxTable
        columns={[{ label: "Description" }, { label: "Amount", align: "right" }]}
        rows={rows}
        serialLabel="SI No"
      />
      <TotalsBox lines={[
        ...(discountAmt > 0 ? [{ label: "Subtotal:", value: inr(subtotalFee) }] : []),
        { label: "Total Amount", value: inr(totalFee), bold: true },
      ]} />
    </BillSheet>
  );
}

export default function PrintConsultationBillPage() {
  const { billId } = useParams();
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getBillDetail(billId)
      .then(setBill)
      .catch(e => setError(flattenFormError(e)))
      .finally(() => setLoading(false));
  }, [billId]);

  return (
    <PrintShell loading={loading} error={error} ready={!!bill} orientation="landscape" errorTitle="Failed to load consultation bill.">
      {bill && <ConsultationBillDocument bill={bill} />}
    </PrintShell>
  );
}
