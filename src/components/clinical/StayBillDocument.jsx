// src/components/clinical/StayBillDocument.jsx — Stage 6A: English-only print of a stay / treatment / interim / discharge bill.
// DETAILED = every item; SUMMARY = one total per section + GST + grand total (D12).
// Laid out like the consultation bill (components/print/BillSheet): same masthead, info grid, boxed tables and totals.
// Every number is shown exactly as the server sent it (no client-side totals). Internal-only data never reaches this page (R15).
// "Page x of y" and the repeated header use CSS paged media (Chrome / Edge 131+); the masthead repeats through <thead>.
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getBillDocument } from "../../api/stayBillsApi";
import { PrintShell, BillSheet, BoxTable, TotalsBox, Stamp, SectionLabel, Small as SmallBase } from "../print/BillSheet";

const fmt = (v) => Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateOnly = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const dateTime = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const timeOnly = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }) : "");
const STATUS_TEXT = { OPEN: "Open — not final", DRAFT: "Draft — not yet issued", COMPLETED: "Issued · unpaid", PAID: "Paid", CANCELLED: "CANCELLED" };
const rs = (v) => `₹${fmt(v)}`;
const Small = (props) => <SmallBase size={9} {...props} />;

function DetailTable({ sec }) {
  const rows = sec.lines.map((l, i) => ({
    key: i,
    cells: [
      <>
        {l.description}
        <Small>{[l.date ? dateOnly(l.date) : "", l.at ? timeOnly(l.at) : "", l.detail, l.source !== "service" ? l.source : ""].filter(Boolean).join(" · ")}</Small>
        {l.late_entry && <Small color="#B45309">Late entry for {dateOnly(l.late_for_date)}</Small>}
      </>,
      l.quantity, fmt(l.rate), l.gst_percentage, fmt(l.amount),
    ],
  }));
  rows.push({ key: "sub", kind: "sub", cells: [`${sec.label} total (before GST)`, "", "", "", fmt(sec.amount)] });
  return (
    <>
      <SectionLabel>{sec.label}</SectionLabel>
      <BoxTable
        columns={[
          { label: "Item" },
          { label: "Qty", align: "right", width: 36 },
          { label: "Rate", align: "right", width: 60 },
          { label: "GST%", align: "right", width: 38 },
          { label: "Amount", align: "right", width: 70 },
        ]}
        rows={rows}
      />
    </>
  );
}

function SummaryTable({ rows, title = "Charges by section" }) {
  const isCat = title.toLowerCase().includes("category");
  return (
    <>
      <SectionLabel>{title}</SectionLabel>
      <BoxTable
        columns={[
          { label: isCat ? "Category" : "Section" },
          { label: "Amount", align: "right", width: 72 },
          { label: "GST", align: "right", width: 62 },
          { label: "Total", align: "right", width: 72 },
        ]}
        rows={rows.map((s) => ({ key: s.key, cells: [s.label, fmt(s.amount), fmt(s.gst), fmt(s.total)] }))}
      />
    </>
  );
}

/** The printable sheet only — exported so it can be rendered / tested on its own. */
export function StayBillSheet({ doc }) {
  const b = doc.bill;
  const detailed = doc.format === "detailed";
  const stmt = doc.statement;

  const left = [
    ["Patient Name", doc.patient.name],
    ["Age / Sex", [doc.patient.age, doc.patient.gender].filter(Boolean).join(" / ") || "—"],
    ...(doc.stay ? [["Stay", `${doc.stay.stay_number} (${doc.stay.stay_type})`], ["Admitted", dateOnly(doc.stay.started_at)]] : []),
  ];
  const right = [
    ["Bill No.", b.bill_number],
    [b.kind === "INTERIM" ? "Day" : "Date", b.kind === "INTERIM" && b.period_start ? dateOnly(b.period_start) : dateOnly(b.date)],
    ...(b.issued_at ? [["Issued", dateTime(b.issued_at)]] : []),
    ["Status", STATUS_TEXT[b.status] || b.status],
  ];

  const stamps = (
    <>
      {b.cancelled && <Stamp color="#B91C1C">CANCELLED</Stamp>}
      {b.waiver && <Stamp color="#B91C1C">CANCELLED BY MANAGER · ₹{fmt(b.waiver.amount)}</Stamp>}
      {b.draft && <Stamp>DRAFT</Stamp>}
      {b.revised && <Stamp>REVISED</Stamp>}
    </>
  );

  return (
    <BillSheet
      orientation="portrait"
      repeatHeader
      branch={doc.branch}
      title={`${b.title}${detailed ? "" : " · Summary"}`}
      stamps={stamps}
      left={left}
      right={right}
      note={stmt && !detailed ? "Medicines, procedures and surgicals are itemised on the daily bills listed above." : null}
    >
      {b.kind === "FINAL" && !detailed ? null : detailed
        ? doc.sections.map((s) => <DetailTable key={s.key} sec={s} />)
        : <SummaryTable rows={doc.sections} />}
      {doc.categories && doc.categories.length > 0 && (
        <SummaryTable rows={doc.categories.filter((c) => Number(c.total) > 0 || c.count > 0)} title="Charges by category" />
      )}
      {doc.late_entry_count > 0 && !detailed && (
        <SmallBase style={{ margin: "6px 0 0" }}>
          {doc.late_entry_count} late entr{doc.late_entry_count > 1 ? "ies are" : "y is"} included.
        </SmallBase>
      )}

      {b.kind !== "FINAL" && (
        <TotalsBox width={240} lines={[
          { label: "Subtotal", value: rs(doc.totals.subtotal) },
          { label: "GST", value: rs(doc.totals.gst) },
          ...(Number(doc.totals.discount) > 0 ? [{ label: "Discount", value: `− ${rs(doc.totals.discount)}`, color: "#DC2626" }] : []),
          { label: "Grand Total", value: rs(doc.totals.grand_total), bold: true },
        ]} />
      )}

      {stmt && (
        <>
          <SummaryTable rows={stmt.sections} title="Whole-stay statement" />
          <TotalsBox width={280} lines={[
            { label: "Whole-stay subtotal", value: rs(stmt.subtotal) },
            { label: "GST", value: rs(stmt.gst) },
            ...(Number(stmt.discount) > 0 ? [{ label: "Discount", value: `− ${rs(stmt.discount)}`, color: "#DC2626" }] : []),
            { label: "Whole-stay total", value: rs(stmt.whole_stay_total), strong: true, rule: true },
            { label: "Already billed on daily bills", value: `− ${rs(stmt.billed_on_earlier_bills)}` },
            { label: `This bill (visits + nursing${stmt.sections.some((s) => s.key === "LAB") ? " + lab" : ""})`, value: rs(stmt.this_bill), bold: true },
          ]} />
          {stmt.earlier_bills.length > 0 && (
            <>
              <SectionLabel>Earlier bills</SectionLabel>
              <BoxTable
                columns={[
                  { label: "Bill" },
                  { label: "Total", align: "right", width: 70 },
                  { label: "Paid", align: "right", width: 70 },
                  { label: "Balance", align: "right", width: 70 },
                ]}
                rows={stmt.earlier_bills.map((e) => ({
                  key: e.bill_number,
                  cells: [
                    <>{e.bill_number}<Small>{dateOnly(e.date)}{e.status === "CANCELLED" ? " · cancelled" : ""}</Small></>,
                    fmt(e.total), fmt(e.paid), fmt(e.balance),
                  ],
                }))}
              />
            </>
          )}
        </>
      )}

      <TotalsBox width={240} lines={[
        { label: "Total", value: rs(stmt ? stmt.whole_stay_total : doc.payment.total) },
        { label: "Paid so far", value: rs(stmt ? stmt.paid_so_far : doc.payment.paid) },
        { label: "Balance", value: rs(stmt ? stmt.balance : doc.payment.balance), bold: true },
      ]} />
    </BillSheet>
  );
}

export default function StayBillDocument({ role = "pharmacist", backTo }) {
  const { billId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const layout = params.get("layout") === "detailed" ? "detailed" : "summary";   // Summary is the default handout (H12)
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setDoc(null); setError("");
    getBillDocument(billId, layout, role).then(setDoc).catch((e) => setError(e.message));
  }, [billId, layout, role]);

  const pill = (on) => ({
    padding: "7px 14px", border: "1.5px solid #CBD5E1", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600,
    background: on ? "#0F172A" : "#fff", color: on ? "#fff" : "#475569",
  });
  const toggle = (
    <div style={{ display: "flex", gap: 8 }}>
      <button onClick={() => setParams({ layout: "summary" })} style={pill(layout === "summary")}>Summary</button>
      <button onClick={() => setParams({ layout: "detailed" })} style={pill(layout === "detailed")}>Detailed</button>
    </div>
  );

  return (
    <PrintShell
      loading={!doc && !error} error={error} ready={!!doc}
      orientation="portrait" pageNumbers toolbarExtra={toggle} sizes={["A5", "A4"]} sizeKey="stay-bill"
      onBack={() => (backTo ? navigate(backTo) : navigate(-1))}
      errorTitle="Failed to load bill."
    >
      {doc && <StayBillSheet doc={doc} />}
    </PrintShell>
  );
}
