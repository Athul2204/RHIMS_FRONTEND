// src/modules/pharmacist/components/PatientUsage.jsx — Stage 7
// "By Patient" and "By Item" views of the pharmacy Usage tab (the "Department" view is the original item-first tab).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { voidTreatmentLine } from "../../../api/clinicalApi";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";
import { Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle, toLocalInput, fromLocalInput } from "../../../components/clinical/ui";
import { addUsageItem, getUsageByItem, getUsagePatient, getUsagePatients } from "../api/usageApi";

const P = "#8B5CF6";
const money = (v) => `₹${Number(v ?? 0).toFixed(2)}`;
const FILTERS = [["all", "All"], ["today", "Today"], ["observation", "Observation"], ["ip", "IP"], ["op", "OP"], ["walkin", "Walk-in"]];
const KIND_STYLE = {
  IP: ["#DBEAFE", "#1D4ED8", "IP"], OBSERVATION: ["#FEF3C7", "#B45309", "Observation"],
  OP: ["#F1F5F9", "#475569", "OP"], WALKIN: ["#FCE7F3", "#BE185D", "Walk-in"],
};
const BILL_STYLE = { OPEN: ["#DBEAFE", "#1D4ED8"], DRAFT: ["#FEF3C7", "#B45309"], READY: ["#FEF3C7", "#B45309"], COMPLETED: ["#EDE9FE", "#6D28D9"], PAID: ["#D1FAE5", "#047857"], CANCELLED: ["#FEE2E2", "#B91C1C"], NO_BILL: ["#F1F5F9", "#64748B"] };
const SOURCE_LABEL = { NURSE: "Nurse", PHARMACIST: "Pharmacist", DEPARTMENT: "Department" };

const Pill = ({ style: [bg, fg, text], children }) => (
  <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: bg, color: fg, whiteSpace: "nowrap" }}>{text ?? children}</span>
);
const KindBadge = ({ kind }) => <Pill style={KIND_STYLE[kind] || KIND_STYLE.OP} />;
const BillBadge = ({ status }) => <Pill style={BILL_STYLE[status] || BILL_STYLE.NO_BILL}>{(status || "").replace("_", " ")}</Pill>;
const SourceBadge = ({ source }) => (
  <Pill style={source === "PHARMACIST" ? ["#EDE9FE", "#6D28D9"] : source === "DEPARTMENT" ? ["#F1F5F9", "#475569"] : ["#DCFCE7", "#15803D"]}>{SOURCE_LABEL[source] || source}</Pill>
);

const th = { padding: "8px 10px", fontSize: 11, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", textAlign: "left", whiteSpace: "nowrap" };
const td = { padding: "8px 10px", fontSize: 12.5, color: "#334155", verticalAlign: "top" };
const card = { border: "1px solid #EEF2F7", borderRadius: 8, background: "#fff" };

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

// ───────────────────────── void ─────────────────────────
function VoidModal({ line, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [action, setAction] = useState("RETURN_TO_STOCK");
  const needsAction = line.kind !== "procedure";
  const submit = useSafeSubmit((p) => voidTreatmentLine(line.kind, line.line_id, p.reason, needsAction ? p.action : ""));
  const save = async () => { const r = await submit.run({ reason: reason.trim(), action }); if (r) onDone(); };
  return (
    <Modal title={`Void: ${line.name}`} onClose={() => !submit.busy && onClose()} width={440}>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 4px" }}>
        The entry stays on record, struck through with your name and reason, and the bill total is recalculated.
        {line.source === "NURSE" && line.recorded_by ? ` This entry was recorded by ${line.recorded_by}.` : ""}
      </p>
      <label style={labelStyle}>Reason *</label>
      <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} style={inputStyle} autoFocus />
      {needsAction && (
        <>
          <label style={labelStyle}>What happens to the stock? *</label>
          {[["RETURN_TO_STOCK", "Return to stock", "Unused — goes back into the same batch."],
            ["WRITE_OFF", "Write off", "Used or spoiled — does not go back."]].map(([v, t, d]) => (
            <label key={v} style={{ display: "flex", gap: 8, padding: "8px 10px", marginBottom: 6, borderRadius: 8, cursor: "pointer",
              border: `1.5px solid ${action === v ? P : "#E2E8F0"}`, background: action === v ? "#F5F3FF" : "#fff" }}>
              <input type="radio" name="usage-void-action" checked={action === v} onChange={() => setAction(v)} style={{ marginTop: 3 }} />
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

// ───────────────────────── add item ─────────────────────────
function AddItemModal({ consultationId, patientName, items, onClose, onDone }) {
  const [search, setSearch] = useState("");
  const [itemId, setItemId] = useState(null);
  const [qty, setQty] = useState("1");
  const [usedAt, setUsedAt] = useState(toLocalInput());
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const submit = useSafeSubmit((p) => addUsageItem(consultationId, p));
  const choices = useMemo(() => {
    const t = search.trim().toLowerCase();
    return items.filter((i) => i.is_active !== false && i.is_billable !== false && (!t || i.name.toLowerCase().includes(t))).slice(0, 40);
  }, [items, search]);
  const chosen = items.find((i) => i.item_id === itemId);
  const old = usedAt && (Date.now() - new Date(usedAt).getTime()) > 12 * 3600 * 1000;     // server enforces the real limit
  const valid = itemId && Number(qty) >= 1 && Number.isInteger(Number(qty));
  const save = async () => {
    const r = await submit.run({ item_id: itemId, quantity: Number(qty), used_at: fromLocalInput(usedAt), note: note.trim(), reason: reason.trim() });
    if (r) onDone(r);
  };
  return (
    <Modal title={`Add item for ${patientName}`} onClose={() => !submit.busy && onClose()} width={480}>
      <label style={labelStyle}>Item *</label>
      <input placeholder="Search supply items…" value={search} onChange={(e) => setSearch(e.target.value)} style={inputStyle} autoFocus />
      <div style={{ maxHeight: 170, overflowY: "auto", border: "1px solid #E2E8F0", borderRadius: 8, marginTop: 6 }}>
        {choices.length === 0 && <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 12, padding: 12, margin: 0 }}>No billable items found.</p>}
        {choices.map((i) => {
          const out = !i.total_stock;
          return (
            <button key={i.item_id} onClick={() => setItemId(i.item_id)} disabled={out}
              style={{ display: "flex", justifyContent: "space-between", width: "100%", textAlign: "left", padding: "8px 10px", border: "none",
                borderBottom: "1px solid #F1F5F9", background: itemId === i.item_id ? "#F5F3FF" : "#fff", cursor: out ? "not-allowed" : "pointer", opacity: out ? 0.55 : 1 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{i.name}</span>
              <span style={{ fontSize: 11.5, color: out ? "#B91C1C" : "#64748B", fontWeight: out ? 700 : 400 }}>{out ? "Out of stock" : `${i.total_stock} in stock`}</span>
            </button>
          );
        })}
      </div>
      {chosen && <p style={{ fontSize: 12, color: "#64748B", margin: "6px 0 0" }}>Selected: <b>{chosen.name}</b>. Stock is taken oldest-expiry first; items without a price cannot be added.</p>}
      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: "0 0 110px" }}>
          <label style={labelStyle}>Quantity *</label>
          <input type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} style={inputStyle} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Used at</label>
          <input type="datetime-local" value={usedAt} max={toLocalInput()} onChange={(e) => setUsedAt(e.target.value)} style={inputStyle} />
        </div>
      </div>
      {old && (
        <>
          <label style={labelStyle}>Reason for the earlier time *</label>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} style={inputStyle} />
        </>
      )}
      <label style={labelStyle}>Note</label>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} style={inputStyle} />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!valid || (old && !reason.trim()) || submit.busy} onClick={save}
          style={bigBtn(P, "#fff", { opacity: valid && (!old || reason.trim()) ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Add item"}</button>
      </div>
    </Modal>
  );
}

// ───────────────────────── right panel ─────────────────────────
function PatientPanel({ row, items, showToast, onChanged }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [voiding, setVoiding] = useState(null);
  const [adding, setAdding] = useState(false);
  const cid = row.consultation_id;

  const load = useCallback(async () => {
    try { setData(await getUsagePatient(cid)); setError(""); } catch (e) { setError(e.message); }
  }, [cid]);
  useEffect(() => { setData(null); load(); }, [load]);

  if (error) return <div style={{ ...card, padding: 24, color: "#B91C1C", fontSize: 13 }}>{error}</div>;
  if (!data) return <div style={{ ...card, padding: 40, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>Loading…</div>;
  const { header: h, lines } = data;
  const openBill = () => navigate(`/pharmacy/settlement/${h.settlement_consultation_id}`);
  const stat = (label, value, color) => (
    <div style={{ flex: 1, minWidth: 110, background: "#F8FAFC", borderRadius: 6, padding: "8px 12px" }}>
      <div style={{ fontSize: 10.5, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 800, color }}>{money(value)}</div>
    </div>
  );
  return (
    <div style={{ ...card, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#0F172A" }}>{h.name}</h3>
            <KindBadge kind={h.visit_type} /> <BillBadge status={h.bill_status} />
          </div>
          <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
            {[h.mrd_number && `MRD ${h.mrd_number}`, h.op_number && `OP ${h.op_number}`, h.stay_number && `${h.visit_type === "OBSERVATION" ? "OBS" : "IP"} ${h.stay_number}`,
              h.age != null && `${h.age} y`, h.gender].filter(Boolean).join("  ·  ")}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
          <button onClick={() => setAdding(true)} disabled={!h.can_add} title={h.can_add ? "" : "This visit is closed"}
            style={bigBtn(P, "#fff", { minHeight: 38, padding: "6px 14px", opacity: h.can_add ? 1 : 0.5 })}>+ Add item</button>
          <button onClick={openBill} style={bigBtn("#fff", P, { minHeight: 38, padding: "6px 14px", border: `1.5px solid ${P}` })}>Open full bill</button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, margin: "14px 0", flexWrap: "wrap" }}>
        {stat("Total", h.total, "#0F172A")}{stat("Paid so far", h.paid, "#047857")}{stat("Balance", h.balance, Number(h.balance) > 0 ? "#B91C1C" : "#047857")}
        {h.held_charges != null && Number(h.held_charges) > 0 && stat("Held, not yet billed", h.held_charges, "#B45309")}
      </div>

      {lines.length === 0 ? (
        <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 13, padding: 24 }}>No usage recorded for this patient yet.</p>
      ) : (
        <div style={{ overflowX: "auto", border: "1px solid #E2E8F0", borderRadius: 6 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
            <thead><tr>{["When", "Item", "Source", "Batch", "Qty", "MRP", "GST", "Amount", "Bill", ""].map((c) => <th key={c} style={th}>{c}</th>)}</tr></thead>
            <tbody>
              {lines.map((l) => (
                <tr key={`${l.kind}-${l.line_id}`} style={{ borderTop: "1px solid #F1F5F9", opacity: l.voided ? 0.6 : 1 }}>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDateTime(l.at)}{l.is_late_entry && <div style={{ fontSize: 10.5, color: "#B45309" }}>late entry for {l.late_for_date}</div>}</td>
                  <td style={{ ...td, textDecoration: l.voided ? "line-through" : "none" }}><b>{l.name}</b><div style={{ fontSize: 11, color: "#94A3B8" }}>{l.type}{l.note ? ` · ${l.note}` : ""}</div></td>
                  <td style={td}><SourceBadge source={l.source} /><div style={{ fontSize: 11, color: "#94A3B8", marginTop: 2 }}>{l.recorded_by || "—"}</div></td>
                  <td style={td}>{l.batch_number || "—"}</td>
                  <td style={td}>{l.quantity}</td>
                  <td style={td}>{money(l.unit_mrp)}</td>
                  <td style={td}>{Number(l.gst_percentage)}%</td>
                  <td style={{ ...td, fontWeight: 700, textDecoration: l.voided ? "line-through" : "none" }}>{money(l.amount)}</td>
                  <td style={td}>{l.bill_number}<div><BillBadge status={l.bill_status} /></div></td>
                  <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                    {l.voided ? (
                      <span style={{ fontSize: 11, color: "#B91C1C", fontWeight: 700 }}>
                        VOIDED{l.void_action ? ` · ${l.void_action === "WRITE_OFF" ? "written off" : "returned to stock"}` : ""}
                        <div style={{ fontWeight: 400, color: "#94A3B8" }}>{l.voided_by} · {fmtDateTime(l.voided_at)}<br />{l.void_reason}</div>
                      </span>
                    ) : l.can_void ? (
                      <button onClick={() => setVoiding(l)} style={bigBtn("#fff", "#DC2626", { minHeight: 30, padding: "2px 10px", fontSize: 12, border: "1px solid #FCA5A5" })}>Void / Return</button>
                    ) : (
                      <button onClick={openBill} title="This bill has received money, so it is locked. Cancel and refund it from the bill."
                        style={bigBtn("#fff", "#B45309", { minHeight: 30, padding: "2px 10px", fontSize: 12, border: "1px solid #FCD34D" })}>Cancel &amp; refund</button>
                    )}
                  </td>
                </tr>
              ))}
              <tr style={{ borderTop: "2px solid #E2E8F0", background: "#F8FAFC" }}>
                <td colSpan={7} style={{ ...td, textAlign: "right", fontWeight: 700 }}>Subtotal of live entries (incl. GST)</td>
                <td colSpan={3} style={{ ...td, fontWeight: 800, color: "#0F172A" }}>{money(h.lines_subtotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {voiding && <VoidModal line={voiding} onClose={() => setVoiding(null)} onDone={() => { setVoiding(null); showToast("Entry voided."); load(); onChanged(); }} />}
      {adding && <AddItemModal consultationId={cid} patientName={h.name} items={items} onClose={() => setAdding(false)}
        onDone={() => { setAdding(false); showToast("Item added to the patient's bill."); load(); onChanged(); }} />}
    </div>
  );
}

function WalkinPanel({ row }) {
  const navigate = useNavigate();
  return (
    <div style={{ ...card, padding: 18 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}><h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{row.name}</h3><KindBadge kind="WALKIN" /> <BillBadge status={row.bill_status} /></div>
      <p style={{ fontSize: 12.5, color: "#64748B", margin: "6px 0 14px" }}>Counter sale {row.bill_number}. Walk-in bills are read-only here; open the bill to work on it.</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
        {[["Total", row.running_total, "#0F172A"], ["Paid so far", row.paid, "#047857"], ["Balance", row.balance, Number(row.balance) > 0 ? "#B91C1C" : "#047857"]].map(([l, v, c]) => (
          <div key={l} style={{ flex: 1, minWidth: 110, background: "#F8FAFC", borderRadius: 6, padding: "8px 12px" }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase" }}>{l}</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: c }}>{money(v)}</div>
          </div>
        ))}
      </div>
      <button onClick={() => navigate(`/pharmacy/bills/print/${row.bill_id}`)} style={bigBtn(P, "#fff", { minHeight: 38, padding: "6px 14px" })}>Open full bill</button>
    </div>
  );
}

// ───────────────────────── By Patient ─────────────────────────
export function ByPatientView({ items, showToast }) {
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedKey, setSelectedKey] = useState(null);
  const lastSelected = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await getUsagePatients({ filter, ...(dq.trim() ? { q: dq.trim() } : {}) });
      setRows(d.results || []); setError("");
    } catch (e) { setError(e.message); setRows([]); } finally { setLoading(false); }
  }, [filter, dq]);
  useEffect(() => { load(); }, [load]);

  const selected = rows.find((r) => r.key === selectedKey) || (selectedKey === lastSelected.current?.key ? lastSelected.current : null);
  const pick = (r) => { lastSelected.current = r; setSelectedKey(r.key); };
  const listed = rows.filter((r) => r.in_list);
  const addable = rows.filter((r) => !r.in_list);

  const Row = ({ r }) => {
    const active = selectedKey === r.key;
    return (
      <button onClick={() => pick(r)} style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 12px", border: "none", borderBottom: "1px solid #F1F5F9",
        background: active ? "#F5F3FF" : "#fff", cursor: "pointer" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: active ? P : "#0F172A" }}>{r.name}</span>
          <KindBadge kind={r.kind} />
        </div>
        <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 2 }}>
          {[r.stay_number, r.op_number && `OP ${r.op_number}`, r.mrd_number && `MRD ${r.mrd_number}`, r.bill_number].filter(Boolean).join(" · ") || "—"}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, fontSize: 12 }}>
          {r.in_list ? (<>
            <span style={{ color: "#475569" }}>Total <b>{money(r.running_total)}</b></span>
            <span style={{ color: Number(r.balance) > 0 ? "#B91C1C" : "#047857", fontWeight: 700 }}>{Number(r.balance) > 0 ? `Due ${money(r.balance)}` : "Settled"}</span>
          </>) : <span style={{ color: P, fontWeight: 700 }}>+ Add usage for this patient</span>}
        </div>
      </button>
    );
  };

  return (
    <div style={{ display: "flex", gap: 18, alignItems: "flex-start", flexWrap: "wrap" }}>
      <div style={{ ...card, flex: "0 0 320px", maxWidth: "100%", overflow: "hidden" }}>
        <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6" }}>
          <input placeholder="Search name, MRD, OP or IP number…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inputStyle, padding: "8px 10px", fontSize: 12.5 }} />
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 8 }}>
            {FILTERS.map(([k, label]) => (
              <button key={k} onClick={() => setFilter(k)} style={{ fontSize: 11.5, fontWeight: 600, padding: "4px 10px", borderRadius: 999, cursor: "pointer",
                border: `1px solid ${filter === k ? P : "#E2E8F0"}`, background: filter === k ? "#F5F3FF" : "#fff", color: filter === k ? P : "#64748B" }}>{label}</button>
            ))}
          </div>
        </div>
        <div style={{ maxHeight: 600, overflowY: "auto" }}>
          {loading ? <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 12, padding: 20 }}>Loading…</p>
            : error ? <p style={{ textAlign: "center", color: "#B91C1C", fontSize: 12, padding: 20 }}>{error}</p>
            : (<>
              {listed.length === 0 && addable.length === 0 && <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 12, padding: 20 }}>No patients need billing attention. Search to add one.</p>}
              {listed.map((r) => <Row key={r.key} r={r} />)}
              {addable.length > 0 && <div style={{ padding: "6px 12px", fontSize: 10.5, fontWeight: 700, color: "#94A3B8", background: "#F8FAFC", textTransform: "uppercase" }}>Other open visits</div>}
              {addable.map((r) => <Row key={r.key} r={r} />)}
            </>)}
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 300 }}>
        {!selected ? (
          <div style={{ border: "1px dashed #D1D5DB", borderRadius: 8, padding: 60, textAlign: "center", color: "#9CA3AF", fontSize: 13 }}>
            Select a patient on the left to see everything used for them, or search to add one.
          </div>
        ) : selected.kind === "WALKIN" ? <WalkinPanel row={selected} />
          : <PatientPanel key={selected.key} row={selected} items={items} showToast={showToast} onChanged={load} />}
      </div>
    </div>
  );
}

// ───────────────────────── By Item ─────────────────────────
export function ByItemView({ items, showToast }) {
  const [search, setSearch] = useState("");
  const [itemId, setItemId] = useState(null);
  const [rows, setRows] = useState(null);
  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    return items.filter((i) => i.is_active !== false && (!t || i.name.toLowerCase().includes(t)));
  }, [items, search]);
  const item = items.find((i) => i.item_id === itemId);
  const toastRef = useRef(showToast);
  toastRef.current = showToast;                                  // keeps the fetch effect from re-running on every render

  useEffect(() => {
    if (!itemId) { setRows(null); return; }
    let live = true;
    setRows(null);
    getUsageByItem(itemId).then((d) => live && setRows(d.results || [])).catch((e) => { toastRef.current(e.message, false); live && setRows([]); });
    return () => { live = false; };
  }, [itemId]);

  return (
    <div style={{ display: "flex", gap: 18, alignItems: "flex-start", flexWrap: "wrap" }}>
      <div style={{ ...card, flex: "0 0 280px", maxWidth: "100%", overflow: "hidden" }}>
        <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6" }}>
          <input placeholder="Search items…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...inputStyle, padding: "8px 10px", fontSize: 12.5 }} />
        </div>
        <div style={{ maxHeight: 560, overflowY: "auto" }}>
          {filtered.length === 0 ? <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 12, padding: 20 }}>No items found.</p> : filtered.map((i) => (
            <button key={i.item_id} onClick={() => setItemId(i.item_id)} style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 12px", border: "none", borderBottom: "1px solid #F1F5F9",
              background: itemId === i.item_id ? "#F5F3FF" : "#fff", cursor: "pointer" }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: itemId === i.item_id ? P : "#111827" }}>{i.name}</div>
              <div style={{ fontSize: 11, color: "#6B7280" }}>{i.total_stock} in stock</div>
            </button>
          ))}
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 300 }}>
        {!item ? (
          <div style={{ border: "1px dashed #D1D5DB", borderRadius: 8, padding: 60, textAlign: "center", color: "#9CA3AF", fontSize: 13 }}>Select an item to see who it was used for.</div>
        ) : (
          <div style={{ ...card, padding: 18 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{item.name}</h3>
            <p style={{ margin: "4px 0 12px", fontSize: 12.5, color: "#6B7280" }}>Current stock: <b>{item.total_stock}</b></p>
            {rows === null ? <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 12.5, padding: 20 }}>Loading…</p>
              : rows.length === 0 ? <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 12.5, padding: 20 }}>No usage recorded for this item yet.</p> : (
              <div style={{ overflowX: "auto", border: "1px solid #E2E8F0", borderRadius: 6 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
                  <thead><tr>{["When", "Patient", "Stay", "Qty", "Source", "By", "Batch", "Bill"].map((c) => <th key={c} style={th}>{c}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.log_id} style={{ borderTop: "1px solid #F1F5F9", opacity: r.voided ? 0.6 : 1 }}>
                        <td style={{ ...td, whiteSpace: "nowrap" }}>{fmtDateTime(r.at)}</td>
                        <td style={{ ...td, textDecoration: r.voided ? "line-through" : "none" }}>{r.patient || <span style={{ color: "#94A3B8" }}>{r.department ? `Dept: ${r.department}` : "—"}</span>}</td>
                        <td style={td}>{r.stay_number || "—"}</td>
                        <td style={{ ...td, fontWeight: 700 }}>{r.quantity}</td>
                        <td style={td}><SourceBadge source={r.source} /></td>
                        <td style={td}>{r.used_by || "—"}</td>
                        <td style={td}>{r.batch_number || "—"}</td>
                        <td style={td}>
                          {r.bill_number ? <>{r.bill_number}<div><BillBadge status={r.bill_status} /></div></> : "—"}
                          {r.voided && <div style={{ fontSize: 11, color: "#B91C1C", fontWeight: 700 }}>VOIDED · {r.voided_by}<div style={{ fontWeight: 400, color: "#94A3B8" }}>{fmtDateTime(r.voided_at)} · {r.void_reason}</div></div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
