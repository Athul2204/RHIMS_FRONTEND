// src/components/clinical/UseItemModal.jsx — Stage 4: the nurse records a surgical / supply item used on THIS patient.
// Shows availability only, never a price (R7). One idempotency key is kept until the save succeeds (useSafeSubmit),
// so a dropped connection + Retry can never use the item twice.
import { useEffect, useMemo, useState } from "react";
import { getNurseSupplies, raiseShortage, recordSupplyUse } from "../../api/clinicalApi";
import useSafeSubmit from "./useSafeSubmit";
import { Modal, OutOfStockBadge, SaveStatus, bigBtn, fromLocalInput, inputStyle, labelStyle, toLocalInput } from "./ui";

const B = "#0EA5E9";

export default function UseItemModal({ consultationId, procedureOrders = [], onClose, onDone }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [loadErr, setLoadErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState(null);
  const [qty, setQty] = useState("1");
  const [usedAt, setUsedAt] = useState(toLocalInput());
  const [orderId, setOrderId] = useState("");
  const [note, setNote] = useState("");
  const [told, setTold] = useState("");
  const submit = useSafeSubmit((p) => recordSupplyUse(p));

  useEffect(() => {
    let live = true;
    setLoading(true);
    const t = setTimeout(() => {
      getNurseSupplies(q.trim())
        .then((d) => { if (live) { setItems(d.results ?? []); setLoadErr(""); } })
        .catch((e) => live && setLoadErr(e.message))
        .finally(() => live && setLoading(false));
    }, q ? 250 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const n = Number(qty);
  const max = picked?.available_quantity ?? 0;
  const qtyOk = Number.isInteger(n) && n >= 1 && n <= Math.max(max, 0);
  const canSave = !!picked && qtyOk && !submit.busy;

  const save = async () => {
    if (!canSave) return;
    const r = await submit.run({
      consultation: consultationId, item_id: picked.item_id, quantity: n,
      used_at: fromLocalInput(usedAt), order_id: orderId ? Number(orderId) : undefined, note: note.trim(),
    });
    if (r) onDone?.(r);
  };

  const tellPharmacy = async (item) => {
    setTold("");
    try { await raiseShortage("SUPPLY", item.item_id, "Requested from the patient chart"); setTold(`The pharmacy has been told about ${item.name}.`); }
    catch (e) { setTold(e.message); }
  };

  const shown = useMemo(() => items.slice(0, 60), [items]);

  return (
    <Modal title="Use an item on this patient" onClose={() => !submit.busy && onClose()} width={500}>
      <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 6px" }}>
        Records surgicals and supplies (cannula, dressing, catheter …) used for this patient. Stock is taken from the pharmacy store and the item is charged to the patient's treatment bill.
      </p>

      {!picked ? (
        <>
          <label style={labelStyle}>Search item</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name…" style={inputStyle} autoFocus />
          {loadErr && <p role="alert" style={{ color: "#B91C1C", fontSize: 12 }}>{loadErr}</p>}
          <div style={{ maxHeight: 260, overflowY: "auto", border: "1px solid #E2E8F0", borderRadius: 6, marginTop: 8 }}>
            {loading ? <p style={{ padding: 16, textAlign: "center", color: "#94A3B8", margin: 0 }}>Loading…</p>
              : shown.length === 0 ? <p style={{ padding: 16, textAlign: "center", color: "#94A3B8", margin: 0 }}>No items found</p>
              : shown.map((it) => (
                <div key={it.item_id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderBottom: "1px solid #F1F5F9" }}>
                  <button disabled={!it.selectable} onClick={() => { setPicked(it); setQty("1"); }}
                    style={{ flex: 1, textAlign: "left", background: "none", border: "none", padding: 0, cursor: it.selectable ? "pointer" : "not-allowed", opacity: it.selectable ? 1 : 0.55 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "#0F172A" }}>{it.name}</div>
                    <div style={{ fontSize: 12, color: "#64748B" }}>{it.category_display} · {it.unit_display}{it.selectable ? ` · ${it.available_quantity} available` : ""}</div>
                  </button>
                  {it.out_of_stock && (
                    <>
                      <OutOfStockBadge />
                      <button onClick={() => tellPharmacy(it)} style={bigBtn("#fff", "#B91C1C", { minHeight: 32, padding: "2px 10px", fontSize: 12, border: "1px solid #FCA5A5" })}>Tell the pharmacy</button>
                    </>
                  )}
                </div>
              ))}
          </div>
          {told && <p role="status" style={{ fontSize: 12, color: "#0369A1", margin: "8px 0 0" }}>{told}</p>}
        </>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, padding: "10px 12px", background: "#F0F9FF", borderRadius: 6 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{picked.name}</div>
              <div style={{ fontSize: 12, color: "#64748B" }}>{picked.available_quantity} available · {picked.unit_display}</div>
            </div>
            <button onClick={() => { setPicked(null); submit.reset(); }} disabled={submit.busy} style={bigBtn("#fff", B, { minHeight: 34, padding: "2px 12px", border: `1px solid ${B}` })}>Change</button>
          </div>

          <label style={labelStyle}>Quantity *</label>
          <input type="number" min={1} max={max} step={1} value={qty} onChange={(e) => setQty(e.target.value)} style={inputStyle} />
          {!qtyOk && qty !== "" && <p role="alert" style={{ color: "#B91C1C", fontSize: 12, margin: "4px 0 0" }}>Enter a whole number from 1 to {max}.</p>}

          <label style={labelStyle}>Time it was actually used</label>
          <input type="datetime-local" value={usedAt} max={toLocalInput()} onChange={(e) => setUsedAt(e.target.value)} style={inputStyle} />

          {procedureOrders.length > 0 && (
            <>
              <label style={labelStyle}>For which procedure? (optional)</label>
              <select value={orderId} onChange={(e) => setOrderId(e.target.value)} style={inputStyle}>
                <option value="">— not linked to a procedure —</option>
                {procedureOrders.map((o) => <option key={o.order_id} value={o.order_id}>{o.title}</option>)}
              </select>
            </>
          )}

          <label style={labelStyle}>Note (optional)</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} style={inputStyle} />
        </>
      )}

      <SaveStatus {...submit} onRetry={save} />
      {submit.code === "out_of_stock" && picked && (
        <p role="status" style={{ fontSize: 12, color: "#0369A1", margin: "6px 0 0" }}>The pharmacy has been told this item is short. Nothing was used.</p>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!canSave} onClick={save} style={bigBtn(B, "#fff", { opacity: canSave ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Use item"}</button>
      </div>
    </Modal>
  );
}
