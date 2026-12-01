// src/modules/doctor/components/AssociatedItemsEditor.jsx
// Doctor specifies medicines and supplies associated with a PROCEDURE order (max 30, qty 1-1000).
import { useEffect, useRef, useState } from "react";
import { checkAllergy, getClinicalMedicines, getClinicalSupplies } from "../../../api/clinicalApi";
import { OutOfStockBadge, bigBtn, inputStyle, labelStyle } from "../../../components/clinical/ui";

const MAX_ITEMS = 30;

export default function AssociatedItemsEditor({ consultationId, items = [], onChange }) {
  const [tab, setTab] = useState("MEDICINE");
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const debounce = useRef();

  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setResults([]);
      return undefined;
    }
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      if (tab === "MEDICINE") {
        getClinicalMedicines(query, consultationId)
          .then((d) => setResults(d?.results ?? []))
          .catch(() => setResults([]));
      } else {
        getClinicalSupplies(query)
          .then((d) => setResults(d?.results ?? []))
          .catch(() => setResults([]));
      }
    }, 220);
    return () => clearTimeout(debounce.current);
  }, [q, tab, consultationId]);

  const addMedicine = async (m) => {
    if (m.is_controlled || items.length >= MAX_ITEMS) return;
    if (items.some((x) => x.kind === "MEDICINE" && x.medicine === m.medicine_id)) return;
    let allergy_matches = [];
    try {
      const res = await checkAllergy(consultationId, m.medicine_id);
      allergy_matches = res?.matches ?? [];
    } catch {
      allergy_matches = [];
    }
    onChange([
      ...items,
      {
        kind: "MEDICINE",
        medicine: m.medicine_id,
        medicine_name: m.name,
        medicine_strength: m.strength || "",
        ordered_quantity: 1,
        instructions: "",
        out_of_stock: !!m.out_of_stock,
        allergy_matches,
        allergy_override_reason: "",
      },
    ]);
    setQ("");
    setResults([]);
  };

  const addSupply = (s) => {
    if (items.length >= MAX_ITEMS) return;
    if (items.some((x) => x.kind === "SUPPLY" && x.supply_item === s.item_id)) return;
    onChange([
      ...items,
      {
        kind: "SUPPLY",
        supply_item: s.item_id,
        supply_item_name: s.name,
        ordered_quantity: 1,
        instructions: "",
        out_of_stock: !!s.out_of_stock,
      },
    ]);
    setQ("");
    setResults([]);
  };

  const updateItem = (idx, patch) => {
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const removeItem = (idx) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div style={{ marginTop: 10, padding: 12, background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#334155", textTransform: "uppercase" }}>
          Associated Medicines &amp; Supplies ({items.length}/{MAX_ITEMS})
        </span>
        <div style={{ display: "flex", gap: 6 }}>
          {[["MEDICINE", "+ Medicine"], ["SUPPLY", "+ Supply"]].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => { setTab(k); setQ(""); setResults([]); }}
              style={{
                padding: "4px 10px", borderRadius: 14, fontSize: 12, fontWeight: 600, cursor: "pointer",
                border: `1px solid ${tab === k ? "#16A34A" : "#CBD5E1"}`,
                background: tab === k ? "#DCFCE7" : "#fff",
                color: tab === k ? "#15803D" : "#475569",
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {items.length < MAX_ITEMS && (
        <div style={{ position: "relative" }}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tab === "MEDICINE" ? "Search medicine to attach (non-controlled)…" : "Search supply (syringe, cannula, swab…)…"}
            style={{ ...inputStyle, marginTop: 0 }}
          />
          {results.length > 0 && (
            <div style={{ border: "1px solid #E2E8F0", borderRadius: 8, marginTop: 4, maxHeight: 180, overflowY: "auto", background: "#fff" }}>
              {tab === "MEDICINE" ? results.map((m) => {
                const dup = items.some((x) => x.kind === "MEDICINE" && x.medicine === m.medicine_id);
                const disabled = m.is_controlled || dup;
                return (
                  <button
                    key={m.medicine_id}
                    type="button"
                    disabled={disabled}
                    onClick={() => addMedicine(m)}
                    style={{
                      display: "flex", gap: 8, alignItems: "center", width: "100%", textAlign: "left",
                      padding: "8px 10px", border: "none", borderBottom: "1px solid #F1F5F9",
                      background: disabled ? "#F8FAFC" : "#fff", cursor: disabled ? "not-allowed" : "pointer", fontSize: 13,
                      opacity: disabled ? 0.6 : 1,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{m.name}</span>
                    <span style={{ color: "#94A3B8" }}>{m.strength}</span>
                    {m.is_controlled && <span style={{ marginLeft: "auto", fontSize: 11, color: "#7C3AED" }}>Controlled — order separately</span>}
                    {!m.is_controlled && dup && <span style={{ marginLeft: "auto", fontSize: 11, color: "#64748B" }}>Added</span>}
                    {!m.is_controlled && !dup && m.out_of_stock && <span style={{ marginLeft: "auto" }}><OutOfStockBadge /></span>}
                  </button>
                );
              }) : results.map((s) => {
                const dup = items.some((x) => x.kind === "SUPPLY" && x.supply_item === s.item_id);
                return (
                  <button
                    key={s.item_id}
                    type="button"
                    disabled={dup}
                    onClick={() => addSupply(s)}
                    style={{
                      display: "flex", gap: 8, alignItems: "center", width: "100%", textAlign: "left",
                      padding: "8px 10px", border: "none", borderBottom: "1px solid #F1F5F9",
                      background: dup ? "#F8FAFC" : "#fff", cursor: dup ? "not-allowed" : "pointer", fontSize: 13,
                      opacity: dup ? 0.6 : 1,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{s.name}</span>
                    <span style={{ color: "#94A3B8" }}>{s.unit_display || s.unit}</span>
                    {dup && <span style={{ marginLeft: "auto", fontSize: 11, color: "#64748B" }}>Added</span>}
                    {!dup && s.out_of_stock && <span style={{ marginLeft: "auto" }}><OutOfStockBadge /></span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
          {items.map((it, idx) => (
            <div key={`${it.kind}-${it.medicine ?? it.supply_item}`} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 6, padding: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 4,
                  background: it.kind === "MEDICINE" ? "#DBEAFE" : "#E0F2FE",
                  color: it.kind === "MEDICINE" ? "#1D4ED8" : "#0369A1",
                }}>
                  {it.kind === "MEDICINE" ? "MED" : "SUPPLY"}
                </span>
                <strong style={{ fontSize: 13, flex: 1 }}>
                  {it.kind === "MEDICINE" ? `${it.medicine_name}${it.medicine_strength ? ` ${it.medicine_strength}` : ""}` : it.supply_item_name}
                </strong>
                {it.out_of_stock && <OutOfStockBadge />}
                <label style={{ fontSize: 12, color: "#64748B" }}>Qty</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  value={it.ordered_quantity}
                  onChange={(e) => updateItem(idx, { ordered_quantity: Math.max(1, Math.min(1000, parseInt(e.target.value || "1", 10))) })}
                  style={{ ...inputStyle, width: 70, marginTop: 0, padding: "4px 6px" }}
                />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  style={bigBtn("#fff", "#DC2626", { minHeight: 30, padding: "2px 8px", fontSize: 12, border: "1px solid #FCA5A5" })}
                >
                  Remove
                </button>
              </div>
              <input
                value={it.instructions || ""}
                onChange={(e) => updateItem(idx, { instructions: e.target.value })}
                placeholder="Instructions (optional)"
                maxLength={300}
                style={{ ...inputStyle, marginTop: 6, padding: "5px 8px", fontSize: 12 }}
              />
              {it.kind === "MEDICINE" && (it.allergy_matches?.length > 0) && (
                <div style={{ marginTop: 6, padding: 8, background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#991B1B" }}>
                    Allergy match: {it.allergy_matches.map((m) => m.substance).join(", ")}
                  </div>
                  <label style={{ ...labelStyle, marginTop: 4, color: "#7F1D1D", fontSize: 11 }}>Override reason *</label>
                  <input
                    value={it.allergy_override_reason || ""}
                    onChange={(e) => updateItem(idx, { allergy_override_reason: e.target.value })}
                    placeholder="Reason for ordering despite allergy…"
                    style={{ ...inputStyle, marginTop: 2, padding: "5px 8px", fontSize: 12 }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
