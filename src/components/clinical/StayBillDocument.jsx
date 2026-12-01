// src/components/clinical/StayBillDocument.jsx — Stage 6A: A5, English-only print of a stay / treatment / interim / discharge bill.
// DETAILED = every item; SUMMARY = one total per section + GST + grand total (D12). Layout follows docs/print_mockups.
// Every number is shown exactly as the server sent it (no client-side totals). Internal-only data never reaches this page (R15).
// "Page x of y" and the repeated header use CSS paged media (Chrome / Edge 131+); header repeats through <thead>.
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getBillDocument } from "../../api/stayBillsApi";

const fmt = (v) => Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateOnly = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const dateTime = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const timeOnly = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }) : "");
const STATUS_TEXT = { OPEN: "Open — not final", DRAFT: "Draft — not yet issued", COMPLETED: "Issued · unpaid", PAID: "Paid", CANCELLED: "CANCELLED" };

const CSS = `
.sbd{font-family:Inter,Arial,sans-serif;color:#0F172A;font-size:9pt;max-width:148mm;margin:0 auto;background:#fff;padding:14px}
.sbd table{width:100%;border-collapse:collapse}.sbd thead{display:table-header-group}.sbd tr{page-break-inside:avoid}
.sbd .hd{text-align:center;border-bottom:2px solid #E5E7EB;padding-bottom:5px;margin-bottom:5px}
.sbd .hd h1{font-size:14pt;margin:0}.sbd .hd p{margin:1px 0 0;font-size:8.5pt;color:#64748B}
.sbd .meta{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;font-size:8.5pt;margin:4px 0 6px}
.sbd .meta .l{color:#94A3B8;display:inline-block;min-width:70px}
.sbd .stamp{display:inline-block;border:1.5px solid #B45309;color:#B45309;font-weight:700;font-size:8pt;padding:1px 6px;border-radius:4px;margin-left:6px}
.sbd .stamp.red{border-color:#B91C1C;color:#B91C1C}
.sbd .sec{font-size:7.5pt;font-weight:700;color:#94A3B8;text-transform:uppercase;letter-spacing:.5px;margin:8px 0 3px}
.sbd .t th{background:#F8FAFC;font-size:7.5pt;color:#64748B;text-align:right;padding:3px 4px;border-bottom:1px solid #E5E7EB}
.sbd .t th:first-child,.sbd .t td:first-child{text-align:left}
.sbd .t td{padding:3px 4px;border-bottom:1px solid #F1F5F9;text-align:right;font-size:8.5pt;vertical-align:top}
.sbd .t td small{display:block;color:#94A3B8;font-size:7pt}.sbd .late{color:#B45309!important;font-weight:600}
.sbd .sub td{font-weight:700;background:#F8FAFC}
.sbd .tot{font-size:9pt;margin-top:8px;border-top:2px solid #E5E7EB;padding-top:5px}.sbd .tot div{display:flex;justify-content:space-between;margin-bottom:2px}
.sbd .tot .g{font-size:11pt;font-weight:700;border-top:1px solid #E5E7EB;padding-top:4px;margin-top:3px}
.sbd .pay,.sbd .tot{break-inside:avoid;page-break-inside:avoid}.sbd .pay{font-size:9pt;margin-top:7px;border:1px solid #E5E7EB;border-radius:5px;padding:5px 8px}.sbd .pay div{display:flex;justify-content:space-between;margin-bottom:2px}.sbd .pay .b{font-weight:700;font-size:10pt}
.sbd .note{font-size:7.5pt;color:#64748B;margin-top:6px}
.sbd .ft{margin-top:10px;border-top:1px dashed #E5E7EB;padding-top:5px;text-align:center;font-size:7.5pt;color:#94A3B8}
@media print{
  @page{size:A5 portrait;margin:8mm 8mm 12mm 8mm;
    @bottom-center{content:"Page " counter(page) " of " counter(pages);font:8pt Inter,Arial,sans-serif;color:#64748B}
    @bottom-left{content:"Computer-generated bill";font:7pt Inter,Arial,sans-serif;color:#94A3B8}}
  body{margin:0;background:#fff}.no-print{display:none!important}
  .sbd-page{padding:0!important;min-height:0!important;background:#fff!important}
  .sbd{max-width:100%;padding:0;box-shadow:none;border:none}
}`;

function Meta({ rows }) {
  return <div className="meta">{rows.map(([a, b]) => <div key={a}><span className="l">{a}</span><b>{b}</b></div>)}</div>;
}

function DetailTable({ sec }) {
  return (
    <>
      <div className="sec">{sec.label}</div>
      <table className="t">
        <thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>GST%</th><th>Amount</th></tr></thead>
        <tbody>
          {sec.lines.map((l, i) => (
            <tr key={i}>
              <td>{l.description}
                <small>{[l.date ? dateOnly(l.date) : "", l.at ? timeOnly(l.at) : "", l.detail, l.source !== "service" ? l.source : ""].filter(Boolean).join(" · ")}</small>
                {l.late_entry && <small className="late">Late entry for {dateOnly(l.late_for_date)}</small>}
              </td>
              <td>{l.quantity}</td><td>{fmt(l.rate)}</td><td>{l.gst_percentage}</td><td>{fmt(l.amount)}</td>
            </tr>
          ))}
          <tr className="sub"><td colSpan={4}>{sec.label} total (before GST)</td><td>{fmt(sec.amount)}</td></tr>
        </tbody>
      </table>
    </>
  );
}

function SummaryTable({ rows, title = "Charges by section" }) {
  const isCat = title.toLowerCase().includes("category");
  return (
    <>
      <div className="sec">{title}</div>
      <table className="t">
        <thead><tr><th>{isCat ? "Category" : "Section"}</th><th>Amount</th><th>GST</th><th>Total</th></tr></thead>
        <tbody>{rows.map((s) => <tr key={s.key}><td>{s.label}</td><td>{fmt(s.amount)}</td><td>{fmt(s.gst)}</td><td>{fmt(s.total)}</td></tr>)}</tbody>
      </table>
    </>
  );
}

function Document({ doc }) {
  const b = doc.bill;
  const detailed = doc.format === "detailed";
  const stmt = doc.statement;
  const rows = [
    ["Patient", doc.patient.name],
    ["Age / Sex", [doc.patient.age, doc.patient.gender].filter(Boolean).join(" / ") || "—"],
    ...(doc.stay ? [["Stay", `${doc.stay.stay_number} (${doc.stay.stay_type})`], ["Admitted", dateOnly(doc.stay.started_at)]] : []),
    ["Bill No.", b.bill_number],
    [b.kind === "INTERIM" ? "Day" : "Date", b.kind === "INTERIM" && b.period_start ? dateOnly(b.period_start) : dateOnly(b.date)],
    ...(b.issued_at ? [["Issued", dateTime(b.issued_at)]] : []),
    ["Status", STATUS_TEXT[b.status] || b.status],
  ];
  return (
    <div className="sbd" id="bill-print">
      <table>
        <thead><tr><td>
          <div className="hd">
            <h1>RHIMS Hospital</h1>
            <p>{b.title}{detailed ? "" : " · Summary"}
              {b.cancelled && <span className="stamp red">CANCELLED</span>}
              {b.waiver && <span className="stamp red">CANCELLED BY MANAGER · ₹{fmt(b.waiver.amount)}</span>}
              {b.draft && <span className="stamp">DRAFT</span>}
              {b.revised && <span className="stamp">REVISED</span>}</p>
          </div>
        </td></tr></thead>
        <tbody><tr><td>
          <Meta rows={rows} />
          {b.kind === "FINAL" && !detailed ? null : detailed
            ? doc.sections.map((s) => <DetailTable key={s.key} sec={s} />)
            : <SummaryTable rows={doc.sections} />}
          {doc.categories && doc.categories.length > 0 && (
            <SummaryTable rows={doc.categories.filter((c) => Number(c.total) > 0 || c.count > 0)} title="Charges by category" />
          )}
          {doc.late_entry_count > 0 && !detailed && <p className="note">{doc.late_entry_count} late entr{doc.late_entry_count > 1 ? "ies are" : "y is"} included.</p>}

          {b.kind !== "FINAL" && (
            <div className="tot">
              <div><span>Subtotal</span><span>₹{fmt(doc.totals.subtotal)}</span></div>
              <div><span>GST</span><span>₹{fmt(doc.totals.gst)}</span></div>
              {Number(doc.totals.discount) > 0 && <div><span>Discount</span><span>− ₹{fmt(doc.totals.discount)}</span></div>}
              <div className="g"><span>Grand total</span><span>₹{fmt(doc.totals.grand_total)}</span></div>
            </div>
          )}

          {stmt && (
            <>
              <SummaryTable rows={stmt.sections} title="Whole-stay statement" />
              <div className="tot">
                <div><span>Whole-stay subtotal</span><span>₹{fmt(stmt.subtotal)}</span></div>
                <div><span>GST</span><span>₹{fmt(stmt.gst)}</span></div>
                {Number(stmt.discount) > 0 && <div><span>Discount</span><span>− ₹{fmt(stmt.discount)}</span></div>}
                <div className="g"><span>Whole-stay total</span><span>₹{fmt(stmt.whole_stay_total)}</span></div>
                <div><span>Already billed on daily bills</span><span>− ₹{fmt(stmt.billed_on_earlier_bills)}</span></div>
                <div><span><b>This bill (visits + nursing{stmt.sections.some((s) => s.key === "LAB") ? " + lab" : ""})</b></span><span><b>₹{fmt(stmt.this_bill)}</b></span></div>
              </div>
              {stmt.earlier_bills.length > 0 && (
                <>
                  <div className="sec">Earlier bills</div>
                  <table className="t">
                    <thead><tr><th>Bill</th><th>Total</th><th>Paid</th><th>Balance</th></tr></thead>
                    <tbody>{stmt.earlier_bills.map((e) => (
                      <tr key={e.bill_number}><td>{e.bill_number}<small>{dateOnly(e.date)}{e.status === "CANCELLED" ? " · cancelled" : ""}</small></td><td>{fmt(e.total)}</td><td>{fmt(e.paid)}</td><td>{fmt(e.balance)}</td></tr>
                    ))}</tbody>
                  </table>
                </>
              )}
            </>
          )}

          <div className="pay">
            <div><span>Total</span><span>₹{fmt(stmt ? stmt.whole_stay_total : doc.payment.total)}</span></div>
            <div><span>Paid so far</span><span>₹{fmt(stmt ? stmt.paid_so_far : doc.payment.paid)}</span></div>
            <div className="b"><span>Balance</span><span>₹{fmt(stmt ? stmt.balance : doc.payment.balance)}</span></div>
          </div>
          {stmt && detailed === false && <p className="note">Medicines, procedures and surgicals are itemised on the daily bills listed above.</p>}
          <div className="ft">Thank you for choosing RHIMS Hospital</div>
        </td></tr></tbody>
      </table>
    </div>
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

  const pill = (on) => ({ padding: "7px 14px", border: "1.5px solid #CBD5E1", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600,
    background: on ? "#0F172A" : "#fff", color: on ? "#fff" : "#475569" });
  return (
    <div className="sbd-page" style={{ padding: 16, background: "#F1F5F9", minHeight: "100vh" }}>
      <style>{CSS}</style>
      <div className="no-print" style={{ maxWidth: "148mm", margin: "0 auto 12px", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={() => (backTo ? navigate(backTo) : navigate(-1))} style={pill(false)}>Back</button>
        <button onClick={() => setParams({ layout: "summary" })} style={pill(layout === "summary")}>Summary</button>
        <button onClick={() => setParams({ layout: "detailed" })} style={pill(layout === "detailed")}>Detailed</button>
        <button onClick={() => window.print()} disabled={!doc} style={{ ...pill(false), marginLeft: "auto", background: "#16A34A", color: "#fff", borderColor: "#16A34A" }}>Print A5</button>
      </div>
      {error && <p style={{ color: "#B91C1C", textAlign: "center" }}>{error}</p>}
      {!doc && !error && <p style={{ textAlign: "center", color: "#64748B" }}>Loading…</p>}
      {doc && <Document doc={doc} />}
    </div>
  );
}
