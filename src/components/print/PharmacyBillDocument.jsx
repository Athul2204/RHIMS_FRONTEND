// src/components/print/PharmacyBillDocument.jsx
//
// Pharmacy bill print — one component for BOTH the pharmacist and the
// receptionist print pages, laid out like the consultation bill
// (see BillSheet.jsx).
import { useEffect, useState } from "react";
import { flattenFormError } from "../../utils/formErrors";
import { PrintShell, BillSheet, BoxTable, TotalsBox, Stamp, SectionLabel, Small, inr, useSize } from "./BillSheet";

// "1 dose · Twice Daily · After Meals · 5 days" from the prescription context
// the backend attaches to each medicine line. null for walk-in sales.
function formatDosage(item) {
  if (item.dose_quantity == null && !item.frequency_display && !item.duration_days) return null;
  const parts = [];
  if (item.dose_quantity != null) parts.push(`${parseFloat(item.dose_quantity)} dose`);
  if (item.frequency_display) parts.push(item.frequency_display);
  if (item.meal_timing_display && item.meal_timing) parts.push(item.meal_timing_display);
  if (item.duration_days) parts.push(`${item.duration_days} day${item.duration_days > 1 ? "s" : ""}`);
  return parts.join(" · ");
}

const dateOnly = (v) => (v ? new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const dateTime = (v) => (v ? new Date(v).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

const Dispensed = () => {
  const { fs } = useSize();
  return <span style={{ marginLeft: 6, fontSize: fs(9), color: "#15803D", fontWeight: 700 }}>✓ dispensed</span>;
};

export function PharmacyBillDocument({ bill }) {
  const medicines = bill.medicine_items || [];
  const general = bill.general_items || [];
  const given = bill.administered_items || [];
  const supplies = bill.supply_items || [];

  // Merge duplicate procedure rows (same procedure, or same manual description
  // + rate) into one line with a combined quantity.
  const procMap = new Map();
  (bill.procedure_items || []).forEach((p) => {
    const key = p.procedure ? `p-${p.procedure}` : `m-${(p.procedure_name || "").trim().toLowerCase()}-${p.unit_charge}`;
    const ex = procMap.get(key);
    if (ex) {
      ex.quantity += p.quantity;
      ex.item_total = parseFloat(ex.item_total || 0) + parseFloat(p.item_total || 0);
    } else {
      procMap.set(key, { ...p });
    }
  });
  const procedures = Array.from(procMap.values());

  const info = bill.patient_info || {};
  const patientName = (info.name || bill.patient_name || "—") + (info.type === "walk-in" ? " (Walk-in)" : "");
  const ageGender = [info.age != null ? `${info.age}` : null, info.gender].filter(Boolean).join(" / ");
  const isPaid = bill.bill_status === "PAID";
  const isCancelled = bill.bill_status === "CANCELLED";

  const left = [
    ["Bill No.", bill.bill_number],
    ...(info.mrd ? [["MRD No.", info.mrd]] : []),
    ["Patient Name", patientName],
    ...(info.phone ? [["Phone", info.phone]] : []),
  ];
  const right = [
    ["Date", dateOnly(bill.bill_date || bill.created_at)],
    ...(ageGender ? [["Age / Gender", ageGender]] : []),
    ["Payment", (bill.payment_method || "—") + (bill.upi_reference ? ` · ${bill.upi_reference}` : "")],
    ["Paid at", isPaid ? dateTime(bill.updated_at) : "—"],
  ];

  // One boxed table; each group is a band followed by its numbered rows.
  const rows = [];
  const section = (key, label, list, render) => {
    if (!list.length) return;
    rows.push({ key: `sec-${key}`, kind: "section", content: label });
    list.forEach((it, i) => render(it, i));
  };

  section("med", "Medicines", medicines, (m, i) => {
    rows.push({
      key: `m-${m.item_id ?? i}`,
      cells: [<>{m.medicine_name}{m.is_dispensed && <Dispensed />}</>, m.quantity, inr(m.unit_mrp), inr(m.item_total)],
    });
    const dosage = formatDosage(m);
    if (dosage || m.instructions) {
      rows.push({
        key: `m-${m.item_id ?? i}-n`, kind: "note",
        content: (
          <>
            {dosage && <Small size={10} bold color="#15803D">{dosage}</Small>}
            {m.instructions && <Small size={10} italic>{m.instructions}</Small>}
          </>
        ),
      });
    }
  });

  section("proc", "Procedures", procedures, (p, i) => {
    rows.push({ key: `p-${p.item_id ?? i}`, cells: [p.procedure_name, p.quantity, inr(p.unit_charge), inr(p.item_total)] });
  });

  section("gen", "Other Items", general, (g, i) => {
    rows.push({
      key: `g-${g.item_id ?? i}`,
      cells: [<>{g.item_name || g.description}{g.is_dispensed && <Dispensed />}</>, g.quantity, inr(g.unit_mrp), inr(g.item_total)],
    });
  });

  section("given", "Treatment Orders — Medicines Given", given, (m, i) => {
    rows.push({
      key: `a-${m.item_id ?? i}`,
      cells: [
        <>
          {m.medicine_name}{m.medicine_strength ? ` ${m.medicine_strength}` : ""}
          {m.given_by_name && <Small>given by {m.given_by_name}</Small>}
        </>,
        m.quantity, inr(m.unit_mrp), inr(m.item_total),
      ],
    });
  });

  section("sup", "Supplies & Equipment", supplies, (m, i) => {
    rows.push({ key: `s-${m.item_id ?? i}`, cells: [m.supply_item_name, m.quantity, inr(m.unit_mrp), inr(m.item_total)] });
  });

  const adjustment = parseFloat(bill.margin_adjustment || 0);
  const discount = parseFloat(bill.discount_amount || 0);
  const totals = [
    { label: "Subtotal", value: inr(bill.subtotal) },
    { label: "GST", value: inr(bill.gst_amount) },
    ...(adjustment !== 0 ? [{ label: "Adjustment", value: inr(adjustment) }] : []),
    ...(discount > 0 ? [{ label: "Discount", value: `− ${inr(discount)}`, color: "#DC2626" }] : []),
    { label: "Total Amount", value: inr(bill.total_amount), bold: true },
  ];

  const sections = bill.sections || [];

  return (
    <BillSheet
      orientation="portrait"
      branch={{ name: bill.branch_name, address: bill.branch_address, phone: bill.branch_phone }}
      title="Pharmacy Bill"
      stamps={
        isCancelled ? <Stamp color="#B91C1C">CANCELLED</Stamp>
          : isPaid ? <Stamp color="#15803D">PAID</Stamp>
          : bill.bill_status ? <Stamp>{bill.bill_status}</Stamp> : null
      }
      left={left}
      right={right}
      note={isPaid ? "Paid — medicines dispensed. This is a computer-generated bill; no signature required."
                   : "This is a computer-generated bill; no signature required."}
    >
      <BoxTable
        columns={[
          { label: "Description" },
          { label: "Qty", align: "right", width: 44 },
          { label: "Rate", align: "right", width: 70 },
          { label: "Amount", align: "right", width: 80 },
        ]}
        rows={rows}
      />

      {sections.length > 0 && (
        <>
          <SectionLabel>Summary by Heading</SectionLabel>
          <BoxTable
            serial={false}
            columns={[
              { label: "Heading" },
              { label: "Amount", align: "right", width: 80 },
              { label: "GST", align: "right", width: 70 },
              { label: "Total", align: "right", width: 80 },
            ]}
            rows={sections.map((s) => ({
              key: s.key,
              cells: [<>{s.title} <span style={{ color: "#64748B" }}>({s.count})</span></>, inr(s.amount), inr(s.gst), inr(s.total)],
            }))}
          />
        </>
      )}

      <TotalsBox lines={totals} />
    </BillSheet>
  );
}

/**
 * Page container: loads the bill with `loadBill(billId)` and prints it.
 * The pharmacist and receptionist pages only differ in which API they call.
 */
export default function PharmacyBillPrintPage({ billId, loadBill, accent, backTo }) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    loadBill(billId)
      .then(setBill)
      .catch((e) => setError(flattenFormError(e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billId]);

  return (
    <PrintShell loading={loading} error={error} ready={!!bill} accent={accent} backTo={backTo} sizes={["A5", "A4"]} sizeKey="pharmacy-bill" errorTitle="Failed to load pharmacy bill.">
      {bill && <PharmacyBillDocument bill={bill} />}
    </PrintShell>
  );
}
