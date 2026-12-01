// src/modules/pharmacist/pages/TreatmentBillsPage.jsx — Stage 4
// Charges the nurses recorded at the bedside (medicines given, procedures, surgicals used), one TREATMENT bill per
// patient visit. The pharmacist can see who recorded each entry and void any of them (mandatory reason; stock either
// goes back to the exact batch or is written off). Paid bills are locked.
import { useCallback, useEffect, useState } from "react";
import { getStockReconciliation, getTreatmentBill, getTreatmentBills, voidTreatmentLine } from "../../../api/clinicalApi";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";
import { Chip, Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";

const G = "#16A34A";
const money = (v) => `₹${Number(v ?? 0).toFixed(2)}`;
const STATUS_CHIP = { OPEN: "DUE", COMPLETED: "UPCOMING", PAID: "DONE", CANCELLED: "CANCELLED", DRAFT: "PENDING", READY: "UPCOMING" };

function VoidModal({ kind, line, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [action, setAction] = useState("RETURN_TO_STOCK");
  const needsAction = kind !== "procedure";
  const submit = useSafeSubmit((p) => voidTreatmentLine(kind, line.line_id, p.reason, needsAction ? p.action : ""));
  const save = async () => { const r = await submit.run({ reason: reason.trim(), action }); if (r) onDone(r); };
  return (
    <Modal title={`Void: ${line.name}`} onClose={() => !submit.busy && onClose()} width={440}>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 4px" }}>The entry stays on record, marked as voided, and the bill total is recalculated.</p>
      <label style={labelStyle}>Reason *</label>
      <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} style={inputStyle} autoFocus />
      {needsAction && (
        <>
          <label style={labelStyle}>What happens to the stock? *</label>
          {[["RETURN_TO_STOCK", "Return to stock", "The item is unused and goes back into the same batch."],
            ["WRITE_OFF", "Write off", "The item was used / spoiled and does not go back."]].map(([v, t, d]) => (
            <label key={v} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 10px", marginBottom: 6, borderRadius: 8, cursor: "pointer",
              border: `1.5px solid ${action === v ? G : "#E2E8F0"}`, background: action === v ? `${G}10` : "#fff" }}>
              <input type="radio" name="void-action" checked={action === v} onChange={() => setAction(v)} style={{ marginTop: 3 }} />
              <span><b style={{ fontSize: 13 }}>{t}</b><br /><span style={{ fontSize: 12, color: "#64748B" }}>{d}</span></span>
            </label>
          ))}
        </>
      )}
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Keep it</button>
        <button disabled={!reason.trim() || submit.busy} onClick={save} style={bigBtn("#DC2626", "#fff", { opacity: reason.trim() ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Void entry"}</button>
      </div>
    </Modal>
  );
}

function LineTable({ title, kind, rows, cols, canVoid, onVoid }) {
  if (!rows?.length) return null;
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: "#94A3B8", marginBottom: 6 }}>{title}</div>
      <div style={{ overflowX: "auto", border: "1px solid #E2E8F0", borderRadius: 6 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 640 }}>
          <thead><tr style={{ textAlign: "left", color: "#94A3B8", fontSize: 11, textTransform: "uppercase" }}>
            {cols.map(([h]) => <th key={h} style={{ padding: "8px 10px" }}>{h}</th>)}<th style={{ padding: "8px 10px" }} />
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.line_id} style={{ borderTop: "1px solid #F1F5F9", opacity: r.voided ? 0.55 : 1 }}>
                {cols.map(([h, f]) => <td key={h} style={{ padding: "8px 10px", textDecoration: r.voided && h === "Item" ? "line-through" : "none" }}>{f(r)}</td>)}
                <td style={{ padding: "8px 10px", textAlign: "right", whiteSpace: "nowrap" }}>
                  {r.voided
                    ? <span title={r.void_reason} style={{ fontSize: 11, color: "#B91C1C", fontWeight: 700 }}>VOIDED{r.void_action ? ` · ${r.void_action === "WRITE_OFF" ? "written off" : "returned"}` : ""}<br /><span style={{ fontWeight: 400, color: "#94A3B8" }}>{r.voided_by} · {r.void_reason}</span></span>
                    : canVoid && <button onClick={() => onVoid(kind, r)} style={bigBtn("#fff", "#DC2626", { minHeight: 32, padding: "2px 10px", fontSize: 12, border: "1px solid #FCA5A5" })}>Void</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BillDetail({ id, onClose, onChanged }) {
  const [bill, setBill] = useState(null);
  const [error, setError] = useState("");
  const [voiding, setVoiding] = useState(null);
  const load = useCallback(async () => { try { setBill(await getTreatmentBill(id)); setError(""); } catch (e) { setError(e.message); } }, [id]);
  useEffect(() => { load(); }, [load]);

  const canVoid = bill && ["OPEN", "COMPLETED"].includes(bill.bill_status);
  const when = (iso) => fmtDateTime(iso);
  return (
    <Modal title={bill ? `Treatment bill ${bill.bill_number}` : "Treatment bill"} onClose={onClose} width={860}>
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!bill && !error && <p style={{ color: "#94A3B8", textAlign: "center" }}>Loading…</p>}
      {bill && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <b style={{ fontSize: 15 }}>{bill.patient_name}</b>
            <Chip state={STATUS_CHIP[bill.bill_status] ?? "PENDING"}>{bill.bill_status}</Chip>
            {bill.topup_of && <Chip state="HELD">Top-up bill</Chip>}
            <span style={{ fontSize: 12, color: "#64748B" }}>{bill.bill_date}</span>
          </div>
          {!canVoid && <p style={{ fontSize: 12, color: "#92400E", margin: "8px 0 0" }}>This bill is {bill.bill_status.toLowerCase()}, so its entries are locked. A paid bill can only be reversed through the refund process.</p>}

          <LineTable title="MEDICINES GIVEN" kind="administered" rows={bill.medicines} canVoid={canVoid} onVoid={(k, r) => setVoiding({ k, r })}
            cols={[["Item", (r) => <>{r.name}{r.container_id ? <span style={{ color: "#64748B" }}> (bottle/tube)</span> : null}</>], ["Batch", (r) => r.batch_number], ["Qty", (r) => r.quantity],
              ["MRP", (r) => money(r.unit_mrp)], ["GST %", (r) => r.gst_percentage], ["Amount", (r) => money(r.item_total)], ["Given by", (r) => `${r.given_by ?? "—"} · ${when(r.given_at)}`]]} />
          <LineTable title="PROCEDURES" kind="procedure" rows={bill.procedures} canVoid={canVoid} onVoid={(k, r) => setVoiding({ k, r })}
            cols={[["Item", (r) => r.name], ["Qty", (r) => r.quantity], ["Charge", (r) => money(r.unit_charge)], ["GST %", (r) => r.gst_percentage],
              ["Amount", (r) => money(r.item_total)], ["Done by", (r) => `${r.done_by ?? "—"} · ${when(r.given_at)}`]]} />
          <LineTable title="SURGICALS / SUPPLIES USED" kind="supply" rows={bill.surgicals} canVoid={canVoid} onVoid={(k, r) => setVoiding({ k, r })}
            cols={[["Item", (r) => r.name], ["Qty", (r) => r.quantity], ["MRP", (r) => money(r.unit_mrp)], ["GST %", (r) => r.gst_percentage],
              ["Amount", (r) => money(r.item_total)], ["Used by", (r) => `${r.used_by ?? "—"} · ${when(r.used_at)}`]]} />
          {!bill.medicines.length && !bill.procedures.length && !bill.surgicals.length && <p style={{ color: "#94A3B8", textAlign: "center" }}>No entries yet.</p>}

          <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
            <table style={{ fontSize: 13 }}><tbody>
              <tr><td style={{ padding: "2px 14px", color: "#64748B" }}>Subtotal</td><td style={{ textAlign: "right" }}>{money(bill.subtotal)}</td></tr>
              <tr><td style={{ padding: "2px 14px", color: "#64748B" }}>GST</td><td style={{ textAlign: "right" }}>{money(bill.gst_amount)}</td></tr>
              {Number(bill.discount_amount) > 0 && <tr><td style={{ padding: "2px 14px", color: "#64748B" }}>Discount</td><td style={{ textAlign: "right" }}>−{money(bill.discount_amount)}</td></tr>}
              <tr><td style={{ padding: "4px 14px", fontWeight: 700 }}>Total</td><td style={{ textAlign: "right", fontWeight: 700 }}>{money(bill.total_amount)}</td></tr>
            </tbody></table>
          </div>
        </>
      )}
      {voiding && <VoidModal kind={voiding.k} line={voiding.r} onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); load(); onChanged?.(); }} />}
    </Modal>
  );
}

function ReconcileModal({ onClose }) {
  const [res, setRes] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getStockReconciliation().then(setRes).catch((e) => setError(e.message)); }, []);
  return (
    <Modal title="Stock consistency check" onClose={onClose} width={620}>
      <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 8px" }}>Compares stock movements, bedside bill lines and nurse records. Anything listed here needs a look.</p>
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      {!res && !error && <p style={{ color: "#94A3B8", textAlign: "center" }}>Checking…</p>}
      {res?.ok && <p style={{ color: G, fontWeight: 700, textAlign: "center", padding: 16 }}>✓ Everything agrees</p>}
      {res && !res.ok && (
        <div style={{ maxHeight: 340, overflowY: "auto" }}>
          <p style={{ color: "#B91C1C", fontWeight: 700, fontSize: 13 }}>{res.count} mismatch{res.count === 1 ? "" : "es"} found</p>
          {res.problems.map((p, i) => <div key={i} style={{ padding: "8px 10px", marginBottom: 6, background: "#FEF2F2", borderRadius: 8, fontSize: 13 }}><b style={{ fontSize: 11, color: "#B91C1C" }}>{p.code}</b><br />{p.message}</div>)}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}><button onClick={onClose} style={bigBtn(G)}>Close</button></div>
    </Modal>
  );
}

export default function TreatmentBillsPage() {
  const [status, setStatus] = useState("OPEN");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows((await getTreatmentBills(status === "ALL" ? {} : { status })).results ?? []); setError(""); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [status]);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ fontSize: 18, fontWeight: 600, color: "#0F172A", margin: 0 }}>Treatment bills</h1>
      <p style={{ fontSize: 13, color: "#94A3B8", margin: "2px 0 16px" }}>
        Medicines given, procedures done and surgicals used at the bedside. Stock was already taken when the nurse recorded each entry, so paying the bill never takes stock again.
      </p>
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        {[["OPEN", "Open"], ["COMPLETED", "Completed"], ["PAID", "Paid"], ["ALL", "All"]].map(([k, label]) => (
          <button key={k} onClick={() => setStatus(k)}
            style={{ padding: "9px 16px", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer",
              border: `1.5px solid ${status === k ? G : "#E2E8F0"}`, background: status === k ? `${G}12` : "#fff", color: status === k ? G : "#475569" }}>{label}</button>
        ))}
        <button onClick={() => setChecking(true)} style={bigBtn("#fff", G, { minHeight: 40, border: `1px solid ${G}55`, marginLeft: "auto" })}>Check stock consistency</button>
        <button onClick={load} style={bigBtn("#fff", G, { minHeight: 40, border: `1px solid ${G}55` })}>Refresh</button>
      </div>
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, overflowX: "auto" }}>
        {loading ? <p style={{ padding: 30, textAlign: "center", color: "#94A3B8" }}>Loading…</p>
          : rows.length === 0 ? <p style={{ padding: 40, textAlign: "center", color: "#94A3B8", fontWeight: 600 }}>No treatment bills here</p>
          : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 640 }}>
              <thead><tr style={{ textAlign: "left", color: "#94A3B8", fontSize: 11, textTransform: "uppercase" }}>
                {["Bill", "Patient", "Date", "Status", "Total", ""].map((h) => <th key={h} style={{ padding: "10px 12px" }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.bill_id} style={{ borderTop: "1px solid #F1F5F9", cursor: "pointer" }} onClick={() => setOpenId(b.bill_id)}>
                    <td style={{ padding: "10px 12px", fontWeight: 600 }}>{b.bill_number}{b.topup_of ? <span style={{ color: "#B45309", fontSize: 11 }}> · top-up</span> : null}</td>
                    <td style={{ padding: "10px 12px" }}>{b.patient_name}</td>
                    <td style={{ padding: "10px 12px" }}>{b.bill_date}</td>
                    <td style={{ padding: "10px 12px" }}><Chip state={STATUS_CHIP[b.bill_status] ?? "PENDING"}>{b.bill_status}</Chip></td>
                    <td style={{ padding: "10px 12px", fontWeight: 600 }}>{money(b.total_amount)}</td>
                    <td style={{ padding: "10px 12px", color: G, fontWeight: 600 }}>Open →</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
      {openId && <BillDetail id={openId} onClose={() => setOpenId(null)} onChanged={load} />}
      {checking && <ReconcileModal onClose={() => setChecking(false)} />}
    </div>
  );
}
