// src/modules/pharmacist/pages/StockBillsPage.jsx
//
// Bill-based stock entry for the pharmacist. Replaces "add one batch at a time":
//   1. New bill  -> bill no, agent name, provider (+ date / settlement)
//   2. Add every medicine line INTO that bill
//   3. Submit    -> the manager reviews the whole bill; stock only changes when they approve
// The "Returns to provider" tab works the same way (return bill -> add batches -> submit).

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Field, Modal, inp } from "../../../components/shared/AdminUI";
import { Toast, useToast } from "../../../components/shared/Toast";
import {
  BillFacts, BillItemsTable, ITEM_TYPE_LABEL, ReviewNote, StatusBadge, STATUS_KEYS, TypeTag, billNumber, fmtDate, money, statusLabel,
} from "../../../components/shared/StockBillParts";
import { getMedicines, getDealers, getGeneralItems } from "../api/pharmacistApi";
import { getSupplyItems } from "../api/suppliesApi";
import {
  addItem, createBill, deleteBill, getBill, getEligibleReturnBatches, listBills, removeItem, reopenBill,
  submitBill, updateBill, withdrawBill,
} from "../api/purchaseBillsApi";
import { localDateStr } from "../../../utils/dates";

const G = "#16A34A";
const todayISO = () => localDateStr();

const btn = (kind = "ghost", disabled = false) => ({
  padding: "7px 14px", minHeight: 34, borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer",
  opacity: disabled ? 0.6 : 1, border: kind === "ghost" ? "1px solid #D0D5DD" : "none",
  background: kind === "primary" ? G : kind === "danger" ? "#DC2626" : kind === "warn" ? "#D97706" : "#fff",
  color: kind === "ghost" ? "#344054" : "#fff",
});

const REASONS = [["EXPIRED", "Expired"], ["DAMAGED", "Damaged"], ["DEFECTIVE", "Defective"], ["RECALL", "Recall"], ["EXCESS", "Excess / over-ordered"], ["OTHER", "Other"]];

// ─────────────────────────── searchable picker ───────────────────────────
function Picker({ items, labelOf, subOf, onPick, placeholder, selectedLabel }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? items.filter((i) => `${labelOf(i)} ${subOf?.(i) || ""}`.toLowerCase().includes(s)) : items).slice(0, 12);
  }, [items, q, labelOf, subOf]);
  return (
    <div style={{ position: "relative" }}>
      <input
        style={inp}
        placeholder={placeholder}
        value={open ? q : selectedLabel || q}
        onFocus={() => { setOpen(true); setQ(""); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && (
        <div style={{ position: "absolute", zIndex: 20, left: 0, right: 0, top: 38, background: "#fff", border: "1px solid #D0D5DD", borderRadius: 8, boxShadow: "0 8px 24px rgba(16,24,40,.12)", maxHeight: 260, overflowY: "auto" }}>
          {shown.length === 0 ? (
            <div style={{ padding: 12, fontSize: 13, color: "#667085" }}>Nothing found</div>
          ) : shown.map((it, i) => (
            <div key={i} onMouseDown={() => { onPick(it); setOpen(false); setQ(""); }}
              style={{ padding: "8px 12px", cursor: "pointer", borderBottom: "1px solid #F2F4F7" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#F9FAFB")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#101828" }}>{labelOf(it)}</div>
              {subOf && <div style={{ fontSize: 12, color: "#667085" }}>{subOf(it)}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── step 1: bill header ───────────────────────────
function NewBillModal({ kind, dealers, onClose, onCreated, showToast }) {
  const isP = kind === "purchase";
  const [f, setF] = useState({
    bill_number: "", dealer: "", agent_name: "", agent_phone: "", credit_note_number: "",
    date: todayISO(), settlement_method: "CREDIT", notes: "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const dealer = dealers.find((d) => String(d.dealer_id) === String(f.dealer));

  const save = async () => {
    if (isP && !f.bill_number.trim()) return showToast("Enter the provider's bill number.", false);
    if (!f.dealer) return showToast("Choose the provider.", false);
    if (!f.agent_name.trim()) return showToast("Enter the agent's name.", false);
    setBusy(true);
    try {
      const payload = isP
        ? { bill_number: f.bill_number.trim(), dealer: f.dealer, agent_name: f.agent_name.trim(), agent_phone: f.agent_phone.trim(), bill_date: f.date, settlement_method: f.settlement_method, notes: f.notes }
        : { dealer: f.dealer, agent_name: f.agent_name.trim(), agent_phone: f.agent_phone.trim(), credit_note_number: f.credit_note_number.trim(), return_date: f.date, settlement_method: f.settlement_method, notes: f.notes };
      const res = await createBill(kind, payload);
      showToast(res.message || "Bill created — now add the items.");
      onCreated(res.bill);
    } catch (e) {
      showToast(e.message, false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={isP ? "New purchase bill" : "New return bill"} subtitle="Step 1 of 2 — enter the bill details, then add the items." onClose={onClose} maxWidth="640px">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {isP && (
          <Field label="Provider's bill no." required>
            <input style={inp} value={f.bill_number} onChange={set("bill_number")} placeholder="e.g. INV-2041" autoFocus />
          </Field>
        )}
        <Field label="Provider / dealer" required>
          <select style={inp} value={f.dealer} onChange={set("dealer")}>
            <option value="">Select provider…</option>
            {dealers.map((d) => <option key={d.dealer_id} value={d.dealer_id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Agent name" required hint={isP ? "Person who delivered the stock" : "Person collecting the returned stock"}>
          <input style={inp} value={f.agent_name} onChange={set("agent_name")} placeholder="Agent name" />
        </Field>
        <Field label="Agent phone">
          <input style={inp} value={f.agent_phone} onChange={set("agent_phone")} placeholder="Optional" />
        </Field>
        {!isP && (
          <Field label="Provider's credit note / RMA no.">
            <input style={inp} value={f.credit_note_number} onChange={set("credit_note_number")} placeholder="Optional" />
          </Field>
        )}
        <Field label={isP ? "Bill date" : "Return date"}>
          <input type="date" style={inp} value={f.date} onChange={set("date")} />
        </Field>
        <Field label="Settlement" hint={isP ? "How this purchase will be paid" : "How the provider will settle this return"}>
          <select style={inp} value={f.settlement_method} onChange={set("settlement_method")}>
            {isP ? (
              <>
                <option value="CREDIT">Credit — pay later</option>
                <option value="PAID">Paid in full on receipt</option>
              </>
            ) : (
              <>
                <option value="CREDIT">Credit — carry forward</option>
                <option value="REFUND">Cash refund</option>
                <option value="EXCHANGE">Exchange for other products</option>
              </>
            )}
          </select>
        </Field>
        <div style={{ gridColumn: "1 / -1" }}>
          <Field label="Notes">
            <textarea style={{ ...inp, minHeight: 56, resize: "vertical" }} value={f.notes} onChange={set("notes")} />
          </Field>
        </div>
      </div>
      {dealer && dealer.is_active === false && <p style={{ color: "#B45309", fontSize: 12 }}>This provider is marked inactive.</p>}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
        <button style={btn()} onClick={onClose} disabled={busy}>Cancel</button>
        <button style={btn("primary", busy)} onClick={save} disabled={busy}>{busy ? "Creating…" : "Create bill & add items →"}</button>
      </div>
    </Modal>
  );
}

// ─────────────────────────── step 2: add items ───────────────────────────
const ITEM_FIELD = { MEDICINE: "medicine", SUPPLY: "supply_item", GENERAL: "general_item" };
const itemId = (type, it) => (type === "MEDICINE" ? it.medicine_id : it.item_id);
const itemLabel = (it) => `${it.name}${it.strength ? " " + it.strength : ""}`;

function TypeSwitch({ value, onChange, allowAll = false }) {
  const opts = [...(allowAll ? [["", "All"]] : []), ["MEDICINE", "Medicines"], ["SUPPLY", "Supply items"], ["GENERAL", "General items"]];
  return (
    <div style={{ display: "inline-flex", border: "1px solid #D0D5DD", borderRadius: 6, overflow: "hidden" }}>
      {opts.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} style={{
          padding: "5px 12px", fontSize: 12, fontWeight: 600, border: "none", cursor: "pointer",
          background: value === v ? G : "#fff", color: value === v ? "#fff" : "#344054",
        }}>{l}</button>
      ))}
    </div>
  );
}

function AddPurchaseLine({ billId, catalogue, onAdded, showToast }) {
  const blank = { item: null, batch_number: "", pack_size: "1", quantity: "", free_quantity: "0", cost_price: "", mrp: "", gst_percentage: "0", expiry_date: "", low_stock_threshold: "10" };
  const [type, setType] = useState("MEDICINE");
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const billableSupply = type === "SUPPLY" && f.item?.is_billable !== false;
  const mrpRequired = type !== "SUPPLY" || billableSupply;
  const expiryRequired = type !== "GENERAL";
  const showThreshold = type !== "SUPPLY";

  // Invoice figures are per STRIP / PACK; stock, cost and MRP are converted to single units (tablets, pieces...).
  const tabletLike = type === "MEDICINE" && /tab|cap/i.test(f.item?.medicine_type || "");
  const packWord = tabletLike ? "strip" : "pack";
  const unitWord = tabletLike ? (/cap/i.test(f.item?.medicine_type || "") ? "capsule" : "tablet") : "unit";
  const pack = Math.max(1, Math.floor(Number(f.pack_size)) || 1);
  const paid = Number(f.quantity) || 0;
  const free = Number(f.free_quantity) || 0;
  const totalUnits = (paid + free) * pack;
  const perUnitCost = totalUnits > 0 && f.cost_price !== "" ? (paid * Number(f.cost_price)) / totalUnits : null;
  const perUnitMrp = f.mrp !== "" ? Number(f.mrp) / pack : null;
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  const changeType = (t) => { setType(t); setF({ ...blank, gst_percentage: f.gst_percentage }); };

  const add = async () => {
    if (!f.item) return showToast(`Choose the ${ITEM_TYPE_LABEL[type].toLowerCase()}.`, false);
    if (!f.batch_number.trim()) return showToast("Enter the batch / lot number.", false);
    if (!(Number(f.quantity) > 0)) return showToast("Enter a quantity.", false);
    if (f.cost_price === "") return showToast("Enter the cost price.", false);
    if (mrpRequired && !(Number(f.mrp) > 0)) return showToast("Enter the MRP.", false);
    if (expiryRequired && !f.expiry_date) return showToast("Enter the expiry date.", false);
    setBusy(true);
    try {
      const payload = {
        item_type: type, [ITEM_FIELD[type]]: itemId(type, f.item), batch_number: f.batch_number.trim(),
        pack_size: pack, quantity: Number(f.quantity), free_quantity: Number(f.free_quantity) || 0, cost_price: f.cost_price,
        mrp: f.mrp === "" ? null : f.mrp, gst_percentage: f.gst_percentage || 0, expiry_date: f.expiry_date || null,
      };
      if (showThreshold) payload.low_stock_threshold = f.low_stock_threshold || 10;
      const res = await addItem("purchase", billId, payload);
      onAdded(res.bill);
      setF({ ...blank, gst_percentage: f.gst_percentage }); // ready for the next line
    } catch (e) {
      showToast(e.message, false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ border: "1px solid #D0D5DD", borderRadius: 8, padding: 12, background: "#FCFCFD" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 600 }}>Add an item to this bill</div>
        <TypeSwitch value={type} onChange={changeType} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, alignItems: "end" }}>
        <div style={{ gridColumn: "span 2" }}>
          <Field label={ITEM_TYPE_LABEL[type]} required>
            <Picker key={type} items={catalogue[type]} labelOf={itemLabel}
              subOf={(m) => (type === "MEDICINE" ? [m.medicine_type, m.generic_name] : type === "SUPPLY" ? [m.category, m.is_billable === false ? "not billed to patients" : "billable"] : [m.category, m.unit]).filter(Boolean).join(" · ")}
              onPick={(m) => setF((p) => ({ ...p, item: m }))} placeholder={`Search ${ITEM_TYPE_LABEL[type].toLowerCase()}…`}
              selectedLabel={f.item ? itemLabel(f.item) : ""} />
          </Field>
        </div>
        <Field label="Batch / lot no." required><input style={inp} value={f.batch_number} onChange={set("batch_number")} /></Field>
        <Field label={`${tabletLike ? (unitWord === "capsule" ? "Capsules" : "Tablets") : "Units"} per ${packWord}`} required
          hint={pack === 1 ? `1 = count single ${unitWord}s` : `1 ${packWord} = ${plural(pack, unitWord)}`}>
          <input style={inp} type="number" min="1" step="1" value={f.pack_size} onChange={set("pack_size")} />
        </Field>
        <Field label={`No. of ${packWord}s (paid)`} required><input style={inp} type="number" min="1" value={f.quantity} onChange={set("quantity")} /></Field>
        <Field label={`Free ${packWord}s`} hint={`Scheme, e.g. the +1 in 10+1`}>
          <input style={inp} type="number" min="0" value={f.free_quantity} onChange={set("free_quantity")} />
        </Field>
        <Field label={`Cost per ${packWord} (₹)`} required hint="As on the invoice, before GST">
          <input style={inp} type="number" min="0" step="0.01" value={f.cost_price} onChange={set("cost_price")} />
        </Field>
        <Field label={mrpRequired ? `MRP per ${packWord} (₹)` : `MRP per ${packWord} (₹) — optional`} required={mrpRequired}
          hint={type === "SUPPLY" && !mrpRequired ? "Not billed to patients" : "As printed on the pack"}>
          <input style={inp} type="number" min="0" step="0.01" value={f.mrp} onChange={set("mrp")} />
        </Field>
        <Field label="GST %"><input style={inp} type="number" min="0" max="100" step="0.01" value={f.gst_percentage} onChange={set("gst_percentage")} /></Field>
        <Field label={expiryRequired ? "Expiry date" : "Expiry — optional"} required={expiryRequired}>
          <input style={inp} type="date" value={f.expiry_date} onChange={set("expiry_date")} />
        </Field>
        {showThreshold && <Field label="Low-stock alert at" hint={`in ${unitWord}s`}><input style={inp} type="number" min="0" value={f.low_stock_threshold} onChange={set("low_stock_threshold")} /></Field>}
      </div>

      {paid > 0 && (
        <div style={{ marginTop: 10, padding: "8px 12px", background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 6, fontSize: 13, color: "#166534", lineHeight: 1.55 }}>
          <b>Goes into stock: {plural(totalUnits, unitWord)}</b>
          {pack > 1 || free > 0 ? (
            <span> ({plural(paid, packWord)}{free > 0 ? ` + ${plural(free, packWord)} free` : ""}{pack > 1 ? ` × ${pack}` : ""})</span>
          ) : null}
          {perUnitCost != null && <span> · cost ≈ <b>{money(perUnitCost)}</b> per {unitWord}</span>}
          {perUnitMrp != null && <span> · MRP <b>{money(perUnitMrp)}</b> per {unitWord}</span>}
        </div>
      )}
      <div style={{ marginTop: 10 }}>
        <button style={btn("primary", busy)} onClick={add} disabled={busy}>{busy ? "Adding…" : "+ Add to bill"}</button>
      </div>
    </div>
  );
}

function AddReturnLine({ bill, onAdded, showToast }) {
  const [typeFilter, setTypeFilter] = useState("");
  const [batches, setBatches] = useState([]);
  const [f, setF] = useState({ batch: null, quantity: "", reason: "EXPIRED", reason_details: "" });
  // optional: count the return in strips / packs instead of single units
  const [byPack, setByPack] = useState(false);
  const [packSize, setPackSize] = useState("1");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getEligibleReturnBatches({ dealer: bill.dealer, ...(typeFilter ? { item_type: typeFilter } : {}) });
      const taken = new Set((bill.items || []).map((i) => `${i.item_type}:${i.batch_id}`));
      setBatches((res.results || []).filter((b) => !taken.has(`${b.item_type}:${b.batch_id}`)));
    } catch (e) {
      showToast(e.message, false);
    }
  }, [bill.dealer, bill.items, typeFilter, showToast]);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!f.batch) return showToast("Choose the batch to return.", false);
    if (!(Number(f.quantity) > 0)) return showToast("Enter the quantity to return.", false);
    if (!(units > 0) || !Number.isInteger(units)) return showToast("The quantity must be a whole number of units.", false);
    if (units > f.batch.available_quantity) return showToast(`Only ${f.batch.available_quantity} available in this batch.`, false);
    setBusy(true);
    try {
      const res = await addItem("return", bill.return_id, { item_type: f.batch.item_type, batch_id: f.batch.batch_id, quantity: units, reason: f.reason, reason_details: f.reason_details });
      onAdded(res.bill);
      setF({ batch: null, quantity: "", reason: f.reason, reason_details: "" });
      setByPack(false);
    } catch (e) {
      showToast(e.message, false);
    } finally {
      setBusy(false);
    }
  };

  const per = Math.max(1, Math.floor(Number(packSize)) || 1);
  const units = byPack ? (Number(f.quantity) || 0) * per : Number(f.quantity) || 0;
  const pickBatch = (b) => {
    setF((p) => ({ ...p, batch: b, quantity: "" }));
    setPackSize(String(b.pack_size || 1));
    setByPack((b.pack_size || 1) > 1);       // bought in strips -> default to counting strips
  };
  const batchLabel = (b) => `${b.item_name}${b.strength ? " " + b.strength : ""} — batch ${b.batch_number}`;
  return (
    <div style={{ border: "1px solid #D0D5DD", borderRadius: 8, padding: 12, background: "#FCFCFD" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 600 }}>Add a batch to return</div>
        <TypeSwitch allowAll value={typeFilter} onChange={(v) => { setTypeFilter(v); setF((p) => ({ ...p, batch: null })); }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 10, alignItems: "end" }}>
        <div style={{ gridColumn: "span 2" }}>
          <Field label="Item / batch" required hint={`Showing stock bought from ${bill.dealer_name}`}>
            <Picker key={typeFilter} items={batches} labelOf={batchLabel}
              subOf={(b) => `${ITEM_TYPE_LABEL[b.item_type]} · ${b.expiry_date ? "Exp " + fmtDate(b.expiry_date) + " · " : ""}${b.available_quantity} available${b.pack_size > 1 ? ` (${Math.floor(b.available_quantity / b.pack_size)} × ${b.pack_size}${b.available_quantity % b.pack_size ? ` + ${b.available_quantity % b.pack_size}` : ""})` : ""} · cost ${money(b.cost_price)}${b.status === "EXPIRED" ? " · EXPIRED" : ""}`}
              onPick={pickBatch} placeholder="Search item or batch…"
              selectedLabel={f.batch ? batchLabel(f.batch) : ""} />
          </Field>
        </div>
        <Field label={byPack ? "No. of strips / packs" : "Quantity (units)"} required
          hint={f.batch ? (byPack ? `= ${units} unit${units === 1 ? "" : "s"} · max ${f.batch.available_quantity}` : `Max ${f.batch.available_quantity} units`) : ""}>
          <input style={inp} type="number" min="1" value={f.quantity} onChange={(e) => setF((p) => ({ ...p, quantity: e.target.value }))} />
        </Field>
        {f.batch && (
          <Field label="Count in" hint={byPack ? "Units per strip / pack:" : "Switch to strips if easier"}>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <select style={{ ...inp, flex: 1 }} value={byPack ? "pack" : "unit"} onChange={(e) => setByPack(e.target.value === "pack")}>
                <option value="unit">Single units</option>
                <option value="pack">Strips / packs</option>
              </select>
              {byPack && <input style={{ ...inp, width: 70 }} type="number" min="1" title="Units per strip / pack" value={packSize} onChange={(e) => setPackSize(e.target.value)} />}
            </div>
          </Field>
        )}
        <Field label="Reason" required>
          <select style={inp} value={f.reason} onChange={(e) => setF((p) => ({ ...p, reason: e.target.value }))}>
            {REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <div style={{ gridColumn: "span 2" }}>
          <Field label="Details">
            <input style={inp} value={f.reason_details} onChange={(e) => setF((p) => ({ ...p, reason_details: e.target.value }))} placeholder="Optional" />
          </Field>
        </div>
        <button style={btn("primary", busy)} onClick={add} disabled={busy}>{busy ? "Adding…" : "+ Add to return"}</button>
      </div>
    </div>
  );
}

// ─────────────────────────── edit bill details (draft only) ───────────────────────────
function EditHeaderForm({ kind, bill, dealers, onSaved, onCancel, showToast }) {
  const isP = kind === "purchase";
  const idKey = isP ? "purchase_id" : "return_id";
  const [f, setF] = useState({
    bill_number: bill.bill_number || "", dealer: String(bill.dealer), agent_name: bill.agent_name || "", agent_phone: bill.agent_phone || "",
    credit_note_number: bill.credit_note_number || "", date: (isP ? bill.bill_date : bill.return_date) || todayISO(),
    settlement_method: bill.settlement_method, notes: bill.notes || "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    if (isP && !f.bill_number.trim()) return showToast("Enter the provider's bill number.", false);
    if (!f.agent_name.trim()) return showToast("Enter the agent's name.", false);
    setBusy(true);
    try {
      const payload = isP
        ? { bill_number: f.bill_number.trim(), dealer: f.dealer, agent_name: f.agent_name.trim(), agent_phone: f.agent_phone.trim(), bill_date: f.date, settlement_method: f.settlement_method, notes: f.notes }
        : { dealer: f.dealer, agent_name: f.agent_name.trim(), agent_phone: f.agent_phone.trim(), credit_note_number: f.credit_note_number.trim(), return_date: f.date, settlement_method: f.settlement_method, notes: f.notes };
      const res = await updateBill(kind, bill[idKey], payload);
      showToast(res.message || "Bill details updated.");
      onSaved(res.bill);
    } catch (e) {
      showToast(e.message, false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ border: "1px solid #D0D5DD", borderRadius: 8, padding: 12, background: "#FCFCFD" }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Edit bill details</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 10 }}>
        {isP && <Field label="Provider's bill no." required><input style={inp} value={f.bill_number} onChange={set("bill_number")} /></Field>}
        <Field label="Provider / dealer" required>
          <select style={inp} value={f.dealer} onChange={set("dealer")}>
            {dealers.map((d) => <option key={d.dealer_id} value={d.dealer_id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Agent name" required><input style={inp} value={f.agent_name} onChange={set("agent_name")} /></Field>
        <Field label="Agent phone"><input style={inp} value={f.agent_phone} onChange={set("agent_phone")} /></Field>
        {!isP && <Field label="Credit note / RMA no."><input style={inp} value={f.credit_note_number} onChange={set("credit_note_number")} /></Field>}
        <Field label={isP ? "Bill date" : "Return date"}><input type="date" style={inp} value={f.date} onChange={set("date")} /></Field>
        <Field label="Settlement">
          <select style={inp} value={f.settlement_method} onChange={set("settlement_method")}>
            {isP ? (<><option value="CREDIT">Credit — pay later</option><option value="PAID">Paid in full on receipt</option></>)
              : (<><option value="CREDIT">Credit — carry forward</option><option value="REFUND">Cash refund</option><option value="EXCHANGE">Exchange</option></>)}
          </select>
        </Field>
        <div style={{ gridColumn: "1 / -1" }}>
          <Field label="Notes"><textarea style={{ ...inp, minHeight: 50, resize: "vertical" }} value={f.notes} onChange={set("notes")} /></Field>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 10 }}>
        <button style={btn()} onClick={onCancel} disabled={busy}>Cancel</button>
        <button style={btn("primary", busy)} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save details"}</button>
      </div>
    </div>
  );
}

// ─────────────────────────── bill editor / viewer ───────────────────────────
function BillEditor({ kind, billId, catalogue, dealers, onClose, onChanged, showToast }) {
  const [bill, setBill] = useState(null);
  const [editingHeader, setEditingHeader] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isP = kind === "purchase";
  const idKey = isP ? "purchase_id" : "return_id";

  useEffect(() => {
    getBill(kind, billId).then(setBill).catch((e) => { showToast(e.message, false); onClose(); });
  }, [kind, billId]); // eslint-disable-line react-hooks/exhaustive-deps

  const updated = (b) => { setBill(b); onChanged(); };
  const run = (fn, okMsg) => async () => {
    setBusy(true);
    try {
      const res = await fn();
      if (res?.bill) updated(res.bill);
      showToast(res?.message || okMsg);
      return res;
    } catch (e) {
      showToast(e.message, false);
    } finally {
      setBusy(false);
    }
  };

  if (!bill) {
    return <Modal title="Loading bill…" onClose={onClose} maxWidth="900px"><div style={{ padding: 30, textAlign: "center", color: "#667085" }}>Loading…</div></Modal>;
  }
  const editable = bill.is_editable;
  const id = bill[idKey];

  return (
    <Modal
      title={<span>{isP ? "Purchase bill" : "Return bill"} {billNumber(kind, bill)} <span style={{ marginLeft: 8 }}><StatusBadge status={bill.status} /></span></span>}
      subtitle={editable ? "Step 2 of 2 — add the items, then submit for manager approval." : undefined}
      onClose={onClose} maxWidth="1000px">
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <ReviewNote bill={bill} />
        {editable && editingHeader ? (
          <EditHeaderForm kind={kind} bill={bill} dealers={dealers} showToast={showToast}
            onCancel={() => setEditingHeader(false)} onSaved={(b) => { updated(b); setEditingHeader(false); }} />
        ) : (
          <div>
            <BillFacts kind={kind} bill={bill} />
            {editable && (
              <button style={{ ...btn(), padding: "3px 10px", minHeight: 26, marginTop: 8 }} onClick={() => setEditingHeader(true)}>
                ✎ Edit bill details
              </button>
            )}
          </div>
        )}

        {editable && (isP
          ? <AddPurchaseLine billId={id} catalogue={catalogue} onAdded={updated} showToast={showToast} />
          : <AddReturnLine bill={bill} onAdded={updated} showToast={showToast} />)}

        <BillItemsTable kind={kind} bill={bill} renderActions={editable ? (it) => (
          <button style={{ ...btn("ghost"), padding: "3px 9px", minHeight: 26, color: "#B91C1C", borderColor: "#FECACA" }}
            disabled={busy} onClick={run(() => removeItem(kind, id, it.item_id), "Item removed.")}>Remove</button>
        ) : undefined} />

        {bill.status === "SUBMITTED" && (
          <div style={{ fontSize: 13, color: "#92400E", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, padding: "9px 12px" }}>
            {isP
              ? "Waiting for the manager. These items are NOT in stock yet — they become available once the bill is approved."
              : "Waiting for the manager. The quantities are on hold (cannot be sold) until the return is approved or rejected."}
          </div>
        )}
        {bill.status === "APPROVED" && (
          <div style={{ fontSize: 13, color: "#166534" }}>
            {isP ? "Approved — every item on this bill is now in stock." : "Approved — the returned quantities have been deducted from stock."}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div>
            {editable && (confirmDelete ? (
              <span style={{ fontSize: 13 }}>Delete this draft?{" "}
                <button style={btn("danger", busy)} disabled={busy} onClick={async () => {
                  setBusy(true);
                  try { await deleteBill(kind, id); showToast("Draft deleted."); onChanged(); onClose(); }
                  catch (e) { showToast(e.message, false); setBusy(false); }
                }}>Yes, delete</button>{" "}
                <button style={btn()} onClick={() => setConfirmDelete(false)}>No</button>
              </span>
            ) : <button style={btn()} onClick={() => setConfirmDelete(true)} disabled={busy}>Delete draft</button>)}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={btn()} onClick={onClose}>Close</button>
            {bill.status === "DRAFT" && (
              <button style={btn("primary", busy || !bill.items.length)} disabled={busy || !bill.items.length}
                onClick={run(() => submitBill(kind, id), "Submitted for manager approval.")}>
                Submit for approval ({bill.items.length} item{bill.items.length === 1 ? "" : "s"})
              </button>
            )}
            {bill.status === "SUBMITTED" && (
              <button style={btn("warn", busy)} disabled={busy} onClick={run(() => withdrawBill(kind, id), "Withdrawn — back to draft.")}>Withdraw to edit</button>
            )}
            {bill.status === "REJECTED" && (
              <button style={btn("primary", busy)} disabled={busy} onClick={run(() => reopenBill(kind, id), "Reopened — correct it and submit again.")}>Reopen to correct</button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ─────────────────────────── page ───────────────────────────
export default function StockBillsPage() {
  const [params, setParams] = useSearchParams();
  const kind = params.get("tab") === "return" ? "return" : "purchase";
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState({ results: [], counts: {} });
  const [loading, setLoading] = useState(false);
  const [dealers, setDealers] = useState([]);
  const [catalogue, setCatalogue] = useState({ MEDICINE: [], SUPPLY: [], GENERAL: [] });
  const [creating, setCreating] = useState(params.get("new") === "1");
  const [openId, setOpenId] = useState(null);
  const [toast, showToast] = useToast();

  const idKey = kind === "purchase" ? "purchase_id" : "return_id";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listBills(kind, { status, search }));
    } catch (e) {
      showToast(e.message, false);
    } finally {
      setLoading(false);
    }
  }, [kind, status, search, showToast]);

  useEffect(() => { const t = setTimeout(load, search ? 250 : 0); return () => clearTimeout(t); }, [load, search]);

  useEffect(() => {
    getDealers()
      .then((d) => setDealers(d.filter((x) => x.is_active !== false && (x.deals_in === "BOTH" || (x.deals_in || "").includes("MEDICINE")))))
      .catch((e) => showToast(e.message, false));
    const active = (l) => (l || []).filter((x) => x.is_active !== false);
    Promise.all([getMedicines().catch(() => []), getSupplyItems({ is_active: true }).catch(() => []), getGeneralItems().catch(() => [])])
      .then(([m, su, g]) => setCatalogue({ MEDICINE: active(m), SUPPLY: active(su), GENERAL: active(g) }));
  }, [showToast]);

  // the ?new=1 hint (used by the Stock page shortcuts) should only fire once
  useEffect(() => {
    if (params.get("new")) { const p = new URLSearchParams(params); p.delete("new"); setParams(p, { replace: true }); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setTab = (t) => { setParams(t === "return" ? { tab: "return" } : {}, { replace: true }); setStatus(""); };
  const counts = data.counts || {};

  const tabBtn = (t, label) => (
    <button onClick={() => setTab(t)} style={{
      padding: "9px 16px", border: "none", background: "transparent", cursor: "pointer", fontSize: 14, fontWeight: 600,
      color: kind === t ? G : "#667085", borderBottom: `2px solid ${kind === t ? G : "transparent"}`,
    }}>{label}</button>
  );

  return (
    <div style={{ padding: 20, maxWidth: 1200, margin: "0 auto" }}>
      <Toast toast={toast} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, color: "#101828" }}>Stock Bills</h1>
          <p style={{ margin: "2px 0 0", fontSize: 13, color: "#667085" }}>
            Enter a provider's bill, add everything on it (medicines, supplies, general items), and send it to the manager. Stock updates only after approval.
          </p>
        </div>
        <button style={btn("primary")} onClick={() => setCreating(true)}>
          + {kind === "purchase" ? "New purchase bill" : "New return bill"}
        </button>
      </div>

      <div style={{ display: "flex", borderBottom: "1px solid #EAECF0", margin: "14px 0 12px" }}>
        {tabBtn("purchase", "Purchase bills (stock in)")}
        {tabBtn("return", "Returns to provider")}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
        <button onClick={() => setStatus("")} style={{ ...btn(status === "" ? "primary" : "ghost"), padding: "5px 12px", minHeight: 30 }}>All</button>
        {STATUS_KEYS.map((s) => (
          <button key={s} onClick={() => setStatus(s)} style={{ ...btn(status === s ? "primary" : "ghost"), padding: "5px 12px", minHeight: 30 }}>
            {statusLabel(s)} ({counts[s] || 0})
          </button>
        ))}
        <input style={{ ...inp, maxWidth: 260, marginLeft: "auto" }} placeholder="Search bill no., provider, agent, item…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div style={{ border: "1px solid #EAECF0", borderRadius: 8, overflowX: "auto", background: "#fff" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {[kind === "purchase" ? "Bill no." : "Return no.", "Provider", "Agent", "Date", "Items", kind === "purchase" ? "Invoice total" : "Credit", "Status"].map((h) => (
                <th key={h} style={{ textAlign: "left", padding: "9px 12px", fontSize: 12, color: "#475467", background: "#F9FAFB", borderBottom: "1px solid #EAECF0" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.results.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: 30, textAlign: "center", color: "#667085", fontSize: 13 }}>
                {loading ? "Loading…" : "No bills yet. Click “New " + (kind === "purchase" ? "purchase" : "return") + " bill” to start."}
              </td></tr>
            ) : data.results.map((b) => (
              <tr key={b[idKey]} onClick={() => setOpenId(b[idKey])} style={{ cursor: "pointer" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#F9FAFB")} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 600 }}>{billNumber(kind, b)}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{b.dealer_name}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{b.agent_name}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{fmtDate(kind === "purchase" ? b.bill_date : b.return_date)}</td>
                <td style={{ padding: "10px 12px", fontSize: 13 }}>{b.item_count}</td>
                <td style={{ padding: "10px 12px", fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{money(b.ledger_amount)}</td>
                <td style={{ padding: "10px 12px" }}><StatusBadge status={b.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating && (
        <NewBillModal kind={kind} dealers={dealers} showToast={showToast} onClose={() => setCreating(false)}
          onCreated={(b) => { setCreating(false); load(); setOpenId(b[idKey]); }} />
      )}
      {openId && (
        <BillEditor key={`${kind}-${openId}`} kind={kind} billId={openId} catalogue={catalogue} dealers={dealers} showToast={showToast}
          onClose={() => setOpenId(null)} onChanged={load} />
      )}
    </div>
  );
}
