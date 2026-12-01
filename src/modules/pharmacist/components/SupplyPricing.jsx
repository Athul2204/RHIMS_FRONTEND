// src/modules/pharmacist/components/SupplyPricing.jsx
// Stage 3 — price-pending stock: set MRP and GST per batch (inline) or for many at once.
// Old stock is blocked for nurse use and billing until it is priced. Repricing never changes a bill already made.
import { useCallback, useEffect, useMemo, useState } from "react";
import { bulkBillable, bulkPrice, getBillableReview, getPricePending, priceBatch } from "../api/suppliesApi";

const G = "#7C3AED";
const BORDER = "#EEF2F7";
const input = { width: 92, padding: "7px 8px", borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 13, textAlign: "right" };
const btn = (bg, color = "#fff", extra = {}) => ({ padding: "8px 14px", borderRadius: 8, border: "none", background: bg, color, fontWeight: 700, fontSize: 13, cursor: "pointer", ...extra });

const num = (v) => (v === "" || v === undefined || v === null ? NaN : Number(v));

// Step 1 — decide which items are never billed (gloves, masks, cleaning stock…) BEFORE pricing, so the list below
// only contains what is really sold. Suggestions are pre-ticked but nothing changes until the pharmacist confirms.
function BillableReview({ showToast, onChanged }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [rows, setRows] = useState(null);
  const [ticked, setTicked] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await getBillableReview(all);
      setRows(d.results ?? []);
      setTicked(Object.fromEntries((d.results ?? []).filter((r) => r.suggest_non_billable).map((r) => [r.item_id, true])));
    } catch (e) { showToast?.(e.message, false); }
  }, [all, showToast]);
  useEffect(() => { if (open) load(); }, [open, load]);

  const chosen = (rows ?? []).filter((r) => ticked[r.item_id]);
  const confirm = async () => {
    if (!chosen.length) return;
    if (!window.confirm(`Mark ${chosen.length} item(s) as NON-billable? They will never be charged to a patient and will need no price.`)) return;
    setBusy(true);
    try {
      const res = await bulkBillable(chosen.map((r) => r.item_id), false);
      showToast?.(res.message || "Updated.");
      await load(); onChanged?.();
    } catch (e) { showToast?.(e.message, false); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ border: "1px solid #DDD6FE", borderRadius: 8, background: "#FAF5FF", marginBottom: 14 }}>
      <button onClick={() => setOpen((o) => !o)}
        style={{ width: "100%", textAlign: "left", background: "none", border: "none", padding: "12px 14px", cursor: "pointer", fontSize: 14, fontWeight: 800, color: "#5B21B6" }}>
        {open ? "▾" : "▸"} Step 1 — Which items are never billed? (gloves, masks, cleaning stock…)
      </button>
      {open && (
        <div style={{ padding: "0 14px 14px" }}>
          <p style={{ fontSize: 12.5, color: "#6D28D9", margin: "0 0 10px" }}>
            Every old item starts as “billable”. Nothing changes until you press the button. Housekeeping and PPE items are
            ticked for you as a suggestion — please check them, and untick anything that really is charged to patients.
          </p>
          <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, marginBottom: 8 }}>
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Show all billable items (not only those with unpriced stock)
          </label>
          {rows === null ? <p style={{ color: "#94A3B8" }}>Loading…</p> : rows.length === 0 ? <p style={{ color: "#16A34A", fontWeight: 700 }}>✓ Nothing to review</p> : (
            <div style={{ maxHeight: 280, overflowY: "auto", background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 6 }}>
              {rows.map((r) => (
                <label key={r.item_id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 12px", borderBottom: `1px solid ${BORDER}`, fontSize: 13, cursor: "pointer" }}>
                  <input type="checkbox" checked={!!ticked[r.item_id]} onChange={(e) => setTicked((t) => ({ ...t, [r.item_id]: e.target.checked }))} />
                  <span style={{ fontWeight: 600 }}>{r.name}</span>
                  <span style={{ color: "#94A3B8" }}>{r.category_display}</span>
                  {r.suggest_non_billable && <span style={{ fontSize: 10, background: "#EDE9FE", color: "#5B21B6", padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>SUGGESTED</span>}
                  <span style={{ marginLeft: "auto", color: "#64748B" }}>{r.pending_batches} batch{r.pending_batches === 1 ? "" : "es"} unpriced</span>
                </label>
              ))}
            </div>
          )}
          <div style={{ marginTop: 10 }}>
            <button disabled={busy || !chosen.length} onClick={confirm} style={btn("#5B21B6", "#fff", { opacity: busy || !chosen.length ? 0.5 : 1 })}>
              Mark {chosen.length} ticked item{chosen.length === 1 ? "" : "s"} as non-billable
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SupplyPricing({ showToast, onChanged }) {
  const [rows, setRows] = useState([]);
  const [edits, setEdits] = useState({});            // batch_id -> { mrp, gst_percentage, unit_cost }
  const [picked, setPicked] = useState({});
  const [search, setSearch] = useState("");
  const [showNonBillable, setShowNonBillable] = useState(false);
  const [onlyNoCost, setOnlyNoCost] = useState(false);
  const [noCostCount, setNoCostCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [bulk, setBulk] = useState({ markup: "", gst: "0" });
  const [rowErrors, setRowErrors] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await getPricePending({ search, include_non_billable: showNonBillable, no_cost: onlyNoCost });
      setRows(d.results ?? []);
      setNoCostCount(d.no_cost_count ?? 0);
    } catch (e) { showToast?.(e.message, false); }
    finally { setLoading(false); }
  }, [search, showNonBillable, onlyNoCost, showToast]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const val = (r, k, fallback = "") => edits[r.batch_id]?.[k] ?? fallback;
  const setEdit = (id, k, v) => setEdits((p) => ({ ...p, [id]: { ...p[id], [k]: v } }));
  const costOf = (r) => (r.cost_editable && edits[r.batch_id]?.unit_cost !== undefined ? num(edits[r.batch_id].unit_cost) : Number(r.unit_cost));

  const problem = (r) => {
    const mrp = num(val(r, "mrp")), gst = num(val(r, "gst_percentage", "0")), cost = costOf(r);
    if (Number.isNaN(mrp)) return "Enter the MRP";
    if (!(cost > 0)) return r.cost_editable ? "Enter the cost price" : "No cost on record";
    if (mrp <= 0) return "MRP must be above 0";
    if (mrp < cost) return `MRP is below cost (₹${cost.toFixed(2)})`;
    if (Number.isNaN(gst) || gst < 0 || gst > 100) return "GST must be 0–100";
    return "";
  };

  const saveOne = async (r) => {
    const p = problem(r);
    if (p) { setRowErrors((x) => ({ ...x, [r.batch_id]: p })); return; }
    setBusy(true);
    try {
      await priceBatch(r.batch_id, {
        mrp: val(r, "mrp"), gst_percentage: val(r, "gst_percentage", "0"),
        ...(r.cost_editable && edits[r.batch_id]?.unit_cost ? { unit_cost: edits[r.batch_id].unit_cost } : {}),
      });
      showToast?.("Batch priced.");
      setRowErrors((x) => { const n = { ...x }; delete n[r.batch_id]; return n; });
      await load(); onChanged?.();
    } catch (e) { setRowErrors((x) => ({ ...x, [r.batch_id]: e.message })); }
    finally { setBusy(false); }
  };

  const edited = useMemo(() => rows.filter((r) => edits[r.batch_id]?.mrp), [rows, edits]);
  const chosen = useMemo(() => rows.filter((r) => picked[r.batch_id]), [rows, picked]);

  const runBulk = async (payload, count) => {
    setBusy(true); setRowErrors({});
    try {
      const res = await bulkPrice(payload);
      showToast?.(res.message || `${count} priced.`);
      setEdits({}); setPicked({});
      await load(); onChanged?.();
    } catch (e) {
      const m = {};
      (e.rowErrors ?? []).forEach((x) => { m[x.batch_id] = x.error; });
      setRowErrors(m);
      showToast?.(e.message || "Nothing was saved.", false);
    } finally { setBusy(false); }
  };

  const saveEdited = () => {
    const bad = edited.filter((r) => problem(r));
    if (bad.length) { const m = {}; bad.forEach((r) => { m[r.batch_id] = problem(r); }); setRowErrors(m); return; }
    runBulk({ rows: edited.map((r) => ({
      batch_id: r.batch_id, mrp: val(r, "mrp"), gst_percentage: val(r, "gst_percentage", "0"),
      ...(r.cost_editable && edits[r.batch_id]?.unit_cost ? { unit_cost: edits[r.batch_id].unit_cost } : {}),
    })) }, edited.length);
  };
  const applyMarkup = () => {
    if (!chosen.length || bulk.markup === "" || Number(bulk.markup) < 0) return;
    runBulk({ batch_ids: chosen.map((r) => r.batch_id), markup_percent: bulk.markup, gst_percentage: bulk.gst || 0 }, chosen.length);
  };

  const allPicked = rows.length > 0 && rows.every((r) => picked[r.batch_id]);

  return (
    <div>
      <div style={{ background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 6, padding: "10px 14px", marginBottom: 14, fontSize: 13, color: "#92400E" }}>
        Stock bought before pricing was introduced has <strong>no selling price (MRP)</strong>. Until a batch is priced, nurses
        cannot use it and it cannot be billed. New stock must be priced when it is received. Prices set here apply from now on — bills already made never change.
      </div>

      <BillableReview showToast={showToast} onChanged={() => { load(); onChanged?.(); }} />

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search item or batch…"
          style={{ flex: "1 1 220px", padding: "9px 12px", borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 13 }} />
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
          <input type="checkbox" checked={showNonBillable} onChange={(e) => setShowNonBillable(e.target.checked)} /> Include non-billable items
        </label>
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, color: noCostCount ? "#B91C1C" : "inherit", fontWeight: noCostCount ? 700 : 400 }}>
          <input type="checkbox" checked={onlyNoCost} onChange={(e) => setOnlyNoCost(e.target.checked)} /> No cost recorded ({noCostCount})
        </label>
        <button disabled={busy || edited.length === 0} onClick={saveEdited} style={btn(G, "#fff", { opacity: busy || !edited.length ? 0.5 : 1 })}>
          Save {edited.length || ""} edited row{edited.length === 1 ? "" : "s"}
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: "#F5F3FF", border: "1px solid #DDD6FE", borderRadius: 6, padding: "10px 12px", marginBottom: 12 }}>
        <strong style={{ fontSize: 13, color: "#5B21B6" }}>For the {chosen.length} ticked batch{chosen.length === 1 ? "" : "es"}:</strong>
        <span style={{ fontSize: 13 }}>MRP = cost +</span>
        <input style={{ ...input, width: 70 }} inputMode="decimal" value={bulk.markup} onChange={(e) => setBulk({ ...bulk, markup: e.target.value })} placeholder="25" />
        <span style={{ fontSize: 13 }}>% · GST</span>
        <input style={{ ...input, width: 70 }} inputMode="decimal" value={bulk.gst} onChange={(e) => setBulk({ ...bulk, gst: e.target.value })} />
        <span style={{ fontSize: 13 }}>%</span>
        <button disabled={busy || !chosen.length || bulk.markup === ""} onClick={applyMarkup} style={btn("#5B21B6", "#fff", { opacity: busy || !chosen.length || bulk.markup === "" ? 0.5 : 1 })}>Apply</button>
        <span style={{ fontSize: 11, color: "#6D28D9" }}>(needs a cost on record; all-or-nothing)</span>
      </div>

      <div style={{ border: `1px solid ${BORDER}`, borderRadius: 8, background: "#fff", overflowX: "auto" }}>
        {loading ? <p style={{ padding: 30, textAlign: "center", color: "#94A3B8" }}>Loading…</p>
          : rows.length === 0 ? <p style={{ padding: 40, textAlign: "center", color: "#16A34A", fontWeight: 700 }}>✓ Nothing is waiting for a price</p>
          : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 900 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "#94A3B8", fontSize: 11, textTransform: "uppercase" }}>
                  <th style={{ padding: "10px 12px", width: 30 }}>
                    <input type="checkbox" checked={allPicked} onChange={(e) => setPicked(e.target.checked ? Object.fromEntries(rows.map((r) => [r.batch_id, true])) : {})} />
                  </th>
                  {["Item", "Batch", "Qty", "Expiry", "Cost (MOP) ₹", "MRP ₹", "GST %", ""].map((h) => <th key={h} style={{ padding: "10px 12px", textAlign: ["Qty", "Cost (MOP) ₹", "MRP ₹", "GST %"].includes(h) ? "right" : "left" }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.batch_id} style={{ borderTop: `1px solid ${BORDER}`, background: rowErrors[r.batch_id] ? "#FEF2F2" : "transparent" }}>
                    <td style={{ padding: "8px 12px" }}><input type="checkbox" checked={!!picked[r.batch_id]} onChange={(e) => setPicked((p) => ({ ...p, [r.batch_id]: e.target.checked }))} /></td>
                    <td style={{ padding: "8px 12px", fontWeight: 600 }}>
                      {r.supply_item_name}
                      {!r.is_billable && <span style={{ marginLeft: 6, fontSize: 10, background: "#E2E8F0", color: "#475569", padding: "1px 6px", borderRadius: 4 }}>NON-BILLABLE</span>}
                      {r.status === "PENDING_APPROVAL" && <span style={{ marginLeft: 6, fontSize: 10, background: "#FEF3C7", color: "#92400E", padding: "1px 6px", borderRadius: 4 }}>AWAITING APPROVAL</span>}
                    </td>
                    <td style={{ padding: "8px 12px" }}>{r.batch_number || `#${r.batch_id}`}</td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}>{r.quantity}</td>
                    <td style={{ padding: "8px 12px" }}>{r.expiry_date ?? "—"}</td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}>
                      {r.cost_locked_dealer
                        ? <span title="This batch came from a dealer purchase. Its cost cannot be changed here — ask the manager to correct the purchase record."
                            style={{ fontSize: 11, fontWeight: 700, color: "#B91C1C", background: "#FEE2E2", padding: "3px 8px", borderRadius: 6, whiteSpace: "nowrap" }}>
                            No cost · dealer-locked
                          </span>
                        : r.cost_editable
                        ? <input style={{ ...input, borderColor: "#FCA5A5" }} inputMode="decimal" placeholder="enter cost" value={val(r, "unit_cost")} onChange={(e) => setEdit(r.batch_id, "unit_cost", e.target.value)} />
                        : `₹${Number(r.unit_cost).toFixed(2)}`}
                    </td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}>
                      <input style={input} inputMode="decimal" placeholder="0.00" value={val(r, "mrp")} onChange={(e) => setEdit(r.batch_id, "mrp", e.target.value)} />
                    </td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}>
                      <input style={{ ...input, width: 64 }} inputMode="decimal" value={val(r, "gst_percentage", String(Number(r.gst_percentage ?? 0)))} onChange={(e) => setEdit(r.batch_id, "gst_percentage", e.target.value)} />
                    </td>
                    <td style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                      <button disabled={busy} onClick={() => saveOne(r)} style={btn("#16A34A", "#fff", { padding: "6px 12px" })}>Save</button>
                      {rowErrors[r.batch_id] && <div role="alert" style={{ color: "#B91C1C", fontSize: 11.5, marginTop: 4, maxWidth: 220, whiteSpace: "normal" }}>{rowErrors[r.batch_id]}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
    </div>
  );
}
