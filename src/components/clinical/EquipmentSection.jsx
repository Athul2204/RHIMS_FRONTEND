// src/components/clinical/EquipmentSection.jsx — replaces procedure kits.
// There is no preset list. The doctor orders the injection medicine (or the procedure) and, when the nurse completes it,
// she records here what she used: the BATCH of the medicine (blank = oldest expiry first) and any EQUIPMENT — syringe,
// cannula, gloves, swabs. Billable items are billed to the patient, non-billable ones are only deducted from stock;
// the nurse is never shown which is which, and never sees a price (R7).
import { useEffect, useMemo, useState } from "react";
import { getMedicineBatches, getNurseSupplies, raiseShortage } from "../../api/clinicalApi";
import { OutOfStockBadge, bigBtn, inputStyle } from "./ui";

const fmtDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });

export default function EquipmentSection({ task, reloadKey = 0, onState }) {
  const drugId = task.kind === "MEDICINE" ? task.medicine_id : task.procedure_medicine_id;   // the medicine itself, or the drug a procedure gives
  const isMed = !!drugId;

  const assocSupplies = useMemo(
    () => (task.associated_items || []).filter((a) => a.kind === "SUPPLY" && a.supply_item_id),
    [task.associated_items]
  );
  const assocMedicines = useMemo(
    () => (task.associated_items || []).filter((a) => a.kind === "MEDICINE" && a.medicine_id),
    [task.associated_items]
  );

  const [supplies, setSupplies] = useState(undefined);      // undefined = loading
  const [batches, setBatches] = useState(isMed ? undefined : []);
  const [medBatchesMap, setMedBatchesMap] = useState({});
  const [error, setError] = useState("");
  const [batchId, setBatchId] = useState("");
  const [rows, setRows] = useState(() =>
    assocSupplies.map((s) => ({
      item_id: s.supply_item_id,
      qty: String(s.ordered_quantity),
      isAssoc: true,
      orderedQty: s.ordered_quantity,
    }))
  );
  const [medRows, setMedRows] = useState(() =>
    assocMedicines.map((m) => ({
      medicine_id: m.medicine_id,
      name: m.medicine_name,
      strength: m.medicine_strength,
      ordered_quantity: m.ordered_quantity,
      consumedQty: String(m.ordered_quantity),
      batchId: "",
      overReason: "",
      allergy_overridden: m.allergy_overridden,
    }))
  );
  const [pick, setPick] = useState("");
  const [filter, setFilter] = useState("");
  const [told, setTold] = useState({});

  useEffect(() => {
    let live = true;
    getNurseSupplies()
      .then((d) => live && (setSupplies(d.results ?? []), setError("")))
      .catch((e) => live && setError(e.message));
    if (isMed) {
      getMedicineBatches(drugId)
        .then((d) => live && setBatches(d.batches ?? []))
        .catch((e) => live && setError(e.message));
    }
    assocMedicines.forEach((m) => {
      getMedicineBatches(m.medicine_id)
        .then((d) => live && setMedBatchesMap((prev) => ({ ...prev, [m.medicine_id]: d.batches ?? [] })))
        .catch(() => {});
    });
    return () => { live = false; };
  }, [drugId, isMed, reloadKey, assocMedicines]);

  const byId = useMemo(() => Object.fromEntries((supplies ?? []).map((s) => [s.item_id, s])), [supplies]);
  const view = rows.map((r) => {
    const s = byId[r.item_id];
    const n = Number(r.qty);
    const qtyOk = Number.isInteger(n) && n >= 1 && n <= 1000;
    return { ...r, s, n, qtyOk, tooMany: !!s && qtyOk && n > s.available_quantity };
  });
  const batchGone = isMed && batchId && Array.isArray(batches) && !batches.some((b) => String(b.batch_id) === String(batchId));
  const equipOk = !error && supplies !== undefined && !batchGone && view.every((r) => r.s && !r.s.out_of_stock && r.qtyOk && !r.tooMany);

  const medView = medRows.map((m) => {
    const n = Number(m.consumedQty);
    const qtyOk = Number.isInteger(n) && n >= 0 && n <= 1000;
    const over = n > m.ordered_quantity;
    const overOk = !over || !!m.overReason.trim();
    return { ...m, n, qtyOk, over, overOk };
  });
  const medsOk = medView.every((m) => m.qtyOk && m.overOk);

  const ok = equipOk && medsOk;

  useEffect(() => {
    onState?.({
      ok,
      equipment: view.filter((r) => r.s).map((r) => ({ item_id: r.item_id, quantity: r.n })),
      batchId: isMed && batchId ? Number(batchId) : null,
      consumedMedicines: medView
        .filter((m) => m.n > 0)
        .map((m) => ({
          medicine: m.medicine_id,
          quantity: m.n,
          batch_id: m.batchId ? Number(m.batchId) : undefined,
          over_quantity_reason: m.over ? m.overReason.trim() : undefined,
        })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok, JSON.stringify(rows), JSON.stringify(medRows), batchId, supplies]);

  const add = () => {
    const id = Number(pick);
    if (!id || rows.some((r) => r.item_id === id)) return;
    setRows((p) => [...p, { item_id: id, qty: "1" }]);
    setPick(""); setFilter("");
  };
  const setQty = (id, qty) => setRows((p) => p.map((r) => (r.item_id === id ? { ...r, qty } : r)));
  const remove = (id) => setRows((p) => p.filter((r) => r.item_id !== id));
  const tell = async (s) => {
    try { await raiseShortage("SUPPLY", s.item_id, "Needed while giving a dose / doing a procedure"); setTold((t) => ({ ...t, [s.item_id]: true })); }
    catch (e) { setError(e.message); }
  };

  const setMedQty = (medId, consumedQty) => setMedRows((p) => p.map((m) => (m.medicine_id === medId ? { ...m, consumedQty } : m)));
  const setMedBatch = (medId, batchId) => setMedRows((p) => p.map((m) => (m.medicine_id === medId ? { ...m, batchId } : m)));
  const setMedOverReason = (medId, overReason) => setMedRows((p) => p.map((m) => (m.medicine_id === medId ? { ...m, overReason } : m)));

  if (error) return <p role="alert" style={{ color: "#B91C1C", fontSize: 12, margin: "8px 0 0" }}>Could not load stock: {error}</p>;
  if (supplies === undefined || batches === undefined) return <p style={{ color: "#94A3B8", fontSize: 12, margin: "8px 0 0" }}>Loading stock…</p>;

  const q = filter.trim().toLowerCase();
  const options = supplies.filter((s) => !rows.some((r) => r.item_id === s.item_id) && (!q || s.name.toLowerCase().includes(q)));

  return (
    <div style={{ marginTop: 10, padding: 12, background: "#F0F9FF", border: "1px solid #BAE6FD", borderRadius: 6 }}>
      {isMed && (
        <>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#0369A1", marginBottom: 6 }}>
            MEDICINE BATCH{task.procedure_medicine_name ? ` — ${task.procedure_medicine_name} × ${task.procedure_medicine_quantity}` : ""}
          </div>
          {batches.length === 0
            ? <p style={{ fontSize: 12, color: "#B91C1C", margin: "0 0 8px" }}>No usable stock of this medicine in the pharmacy.</p>
            : (
              <select aria-label="Medicine batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} style={{ ...inputStyle, marginTop: 0, marginBottom: 10 }}>
                <option value="">Automatic — oldest expiry first</option>
                {batches.map((b) => (
                  <option key={b.batch_id} value={b.batch_id}>
                    {b.batch_number}{b.expiry_date ? ` · exp ${fmtDay(b.expiry_date)}` : ""} · {b.available_quantity} available
                  </option>
                ))}
              </select>
            )}
          {batchGone && <p role="alert" style={{ color: "#B91C1C", fontSize: 12, margin: "-4px 0 8px" }}>That batch is no longer available. Choose another.</p>}
        </>
      )}

      {assocMedicines.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#0369A1", marginBottom: 6 }}>
            ASSOCIATED MEDICINES (ordered by doctor)
          </div>
          {medView.map((m) => {
            const bList = medBatchesMap[m.medicine_id] || [];
            return (
              <div key={m.medicine_id} style={{ padding: "8px 0", borderTop: "1px solid #E0F2FE" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: 13, color: "#0F172A" }}>
                    {m.name} {m.strength}
                  </span>
                  <span style={{ fontSize: 12, color: "#64748B" }}>
                    Doctor ordered: <b>{m.ordered_quantity}</b>
                  </span>
                </div>
                {m.allergy_overridden && (
                  <div style={{ fontSize: 11, color: "#B45309", marginBottom: 4 }}>
                    ⚠ Allergy override on file by doctor
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <label style={{ fontSize: 12, color: "#475569" }}>Actually used:</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    step={1}
                    value={m.consumedQty}
                    onChange={(e) => setMedQty(m.medicine_id, e.target.value)}
                    style={{ ...inputStyle, width: 70, marginTop: 0 }}
                  />
                  {bList.length > 0 && (
                    <select
                      value={m.batchId}
                      onChange={(e) => setMedBatch(m.medicine_id, e.target.value)}
                      style={{ ...inputStyle, width: "auto", flex: 1, minWidth: 140, marginTop: 0 }}
                    >
                      <option value="">Auto batch (oldest expiry)</option>
                      {bList.map((b) => (
                        <option key={b.batch_id} value={b.batch_id}>
                          {b.batch_number}{b.expiry_date ? ` · exp ${fmtDay(b.expiry_date)}` : ""} ({b.available_quantity} avail)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {m.over && (
                  <div style={{ marginTop: 6 }}>
                    <label style={{ fontSize: 11, color: "#B45309", display: "block", marginBottom: 2 }}>
                      Quantity exceeds ordered ({m.ordered_quantity}). Reason required *:
                    </label>
                    <input
                      placeholder="Reason for using more than ordered…"
                      value={m.overReason}
                      onChange={(e) => setMedOverReason(m.medicine_id, e.target.value)}
                      style={{ ...inputStyle, marginTop: 0, borderColor: !m.overReason.trim() ? "#F87171" : "#CBD5E1" }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ fontSize: 12, fontWeight: 700, color: "#0369A1", marginBottom: 6 }}>EQUIPMENT USED (syringe, cannula, gloves …)</div>
      {view.map((r) => (
        <div key={r.item_id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderTop: "1px solid #E0F2FE", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 120 }}>
            <div style={{ fontWeight: 600, fontSize: 14, color: "#0F172A" }}>
              {r.s?.name ?? "Item"}
              {r.isAssoc && <span style={{ fontSize: 11, color: "#0369A1", marginLeft: 6 }}>(Doctor ordered: {r.orderedQty})</span>}
            </div>
            {r.s && <div style={{ fontSize: 12, color: "#64748B" }}>{r.s.unit_display}{!r.s.out_of_stock ? ` · ${r.s.available_quantity} available` : ""}</div>}
          </div>
          {r.s?.out_of_stock ? (
            <>
              <OutOfStockBadge />
              {!told[r.item_id]
                ? <button onClick={() => tell(r.s)} style={bigBtn("#fff", "#B91C1C", { minHeight: 32, padding: "2px 10px", fontSize: 12, border: "1px solid #FCA5A5" })}>Tell the pharmacy</button>
                : <span style={{ fontSize: 12, color: "#0369A1" }}>Pharmacy told</span>}
            </>
          ) : (
            <input type="number" min={1} max={r.s ? Math.min(1000, r.s.available_quantity) : 1000} step={1} value={r.qty}
              aria-label={`Quantity of ${r.s?.name ?? "item"}`} onChange={(e) => setQty(r.item_id, e.target.value)}
              style={{ ...inputStyle, width: 76, marginTop: 0 }} />
          )}
          <button aria-label={`Remove ${r.s?.name ?? "item"}`} onClick={() => remove(r.item_id)}
            style={bigBtn("#fff", "#64748B", { minHeight: 32, padding: "2px 10px", fontSize: 12, border: "1px solid #CBD5E1" })}>Remove</button>
          {r.s?.out_of_stock && <div role="alert" style={{ flexBasis: "100%", color: "#B91C1C", fontSize: 12 }}>Out of stock — remove it to continue.</div>}
          {!r.s?.out_of_stock && !r.qtyOk && <div role="alert" style={{ flexBasis: "100%", color: "#B91C1C", fontSize: 12 }}>Enter a whole number from 1 to 1000.</div>}
          {r.tooMany && <div role="alert" style={{ flexBasis: "100%", color: "#B91C1C", fontSize: 12 }}>Only {r.s.available_quantity} available.</div>}
        </div>
      ))}

      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        <input aria-label="Search equipment" placeholder="Search equipment…" value={filter} onChange={(e) => setFilter(e.target.value)}
          style={{ ...inputStyle, marginTop: 0, flex: "1 1 120px" }} />
        <select aria-label="Equipment item" value={pick} onChange={(e) => setPick(e.target.value)} style={{ ...inputStyle, marginTop: 0, flex: "2 1 160px" }}>
          <option value="">Choose an item…</option>
          {options.map((s) => (
            <option key={s.item_id} value={s.item_id} disabled={s.out_of_stock}>
              {s.name}{s.out_of_stock ? " — out of stock" : ` — ${s.available_quantity} available`}
            </option>
          ))}
        </select>
        <button disabled={!pick} onClick={add} style={bigBtn("#0369A1", "#fff", { minHeight: 40, opacity: pick ? 1 : 0.6 })}>+ Add</button>
      </div>
      <p style={{ fontSize: 11, color: "#64748B", margin: "8px 0 0" }}>
        Add everything you used. Nothing is taken from stock until you save, and if any item is short nothing is recorded.
      </p>
    </div>
  );
}
