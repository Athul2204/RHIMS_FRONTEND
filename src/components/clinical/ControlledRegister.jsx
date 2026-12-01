// src/components/clinical/ControlledRegister.jsx
// Controlled-drug register report (D58) for pharmacist and manager. Entries are never deleted: undone doses are marked void.
// Layout is a working draft — the pharmacist must check the columns against the legal register format before go-live (H8).
import { useCallback, useEffect, useState } from "react";
import { downloadControlledRegisterCsv, getClinicalAlerts, getControlledRegister } from "../../api/clinicalApi";
import AlertsCard from "./AlertsCard";
import { bigBtn, fmtDateTime, inputStyle } from "./ui";

export default function ControlledRegister({ accent = "#16A34A" }) {
  const [filters, setFilters] = useState({ from: "", to: "", q: "", includeVoided: false });
  const [data, setData] = useState({ results: [], count: 0, doses_by_medicine: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const params = useCallback(() => {
    const p = {};
    if (filters.from) p.from = new Date(`${filters.from}T00:00:00`).toISOString();
    if (filters.to) p.to = new Date(`${filters.to}T23:59:59`).toISOString();
    if (filters.q.trim()) p.q = filters.q.trim();
    if (filters.includeVoided) p.include_voided = 1;
    return p;
  }, [filters]);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await getControlledRegister(params())); setError(""); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [params]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const totals = Object.entries(data.doses_by_medicine ?? {});
  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ fontSize: 18, fontWeight: 600, color: "#0F172A", margin: 0 }}>Controlled drug register</h1>
      <p style={{ fontSize: 13, color: "#94A3B8", margin: "2px 0 16px" }}>Every controlled-drug dose given at the bedside, with the nurse and her witness.</p>

      <AlertsCard fetcher={getClinicalAlerts} />

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14, alignItems: "end" }}>
        <div><label style={{ fontSize: 11, color: "#64748B" }}>From</label><input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} style={{ ...inputStyle, width: 160 }} /></div>
        <div><label style={{ fontSize: 11, color: "#64748B" }}>To</label><input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} style={{ ...inputStyle, width: 160 }} /></div>
        <div style={{ flex: "1 1 200px" }}><label style={{ fontSize: 11, color: "#64748B" }}>Patient, MRD or medicine</label><input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} style={inputStyle} /></div>
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, minHeight: 44 }}>
          <input type="checkbox" checked={filters.includeVoided} onChange={(e) => setFilters({ ...filters, includeVoided: e.target.checked })} /> Show undone entries
        </label>
        <button onClick={() => downloadControlledRegisterCsv(params()).catch((e) => setError(e.message))} style={bigBtn("#fff", accent, { border: `1.5px solid ${accent}`, minHeight: 44 })}>Download CSV</button>
      </div>

      {totals.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {totals.map(([name, n]) => (
            <span key={name} style={{ padding: "6px 12px", borderRadius: 20, background: `${accent}12`, color: accent, fontSize: 13, fontWeight: 700 }}>{name}: {n} dose{n > 1 ? "s" : ""}</span>
          ))}
        </div>
      )}

      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, overflowX: "auto" }}>
        {loading ? <p style={{ padding: 30, textAlign: "center", color: "#94A3B8" }}>Loading…</p>
          : data.results.length === 0 ? <p style={{ padding: 40, textAlign: "center", color: "#64748B", fontWeight: 600 }}>No entries</p>
          : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 900 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "#94A3B8", fontSize: 11, textTransform: "uppercase" }}>
                  {["#", "Given at", "Patient", "Medicine", "Dose", "Batch", "Given by", "Witness", "Wastage"].map((h) => <th key={h} style={{ padding: "10px 12px" }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.results.map((r) => (
                  <tr key={r.entry_id} style={{ borderTop: "1px solid #F1F5F9", opacity: r.voided ? 0.6 : 1, textDecoration: r.voided ? "line-through" : "none" }}>
                    <td style={{ padding: "9px 12px" }}>{r.entry_id}</td>
                    <td style={{ padding: "9px 12px" }}>{fmtDateTime(r.given_at)}</td>
                    <td style={{ padding: "9px 12px" }}>{r.patient_name}<div style={{ fontSize: 11, color: "#94A3B8" }}>{[r.patient_mrd && `MRD ${r.patient_mrd}`, r.stay_number].filter(Boolean).join(" · ")}</div></td>
                    <td style={{ padding: "9px 12px", fontWeight: 600 }}>{r.medicine_name}</td>
                    <td style={{ padding: "9px 12px" }}>{r.dose_quantity ?? "—"}</td>
                    <td style={{ padding: "9px 12px" }}>{r.batch_number || "—"}</td>
                    <td style={{ padding: "9px 12px" }}>{r.given_by_name}</td>
                    <td style={{ padding: "9px 12px" }}>{r.witness_name}</td>
                    <td style={{ padding: "9px 12px" }}>
                      {r.wastage_note || "—"}
                      {r.voided && <div style={{ fontSize: 11, color: "#B91C1C", textDecoration: "none" }}>UNDONE: {r.void_reason}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
      <p style={{ fontSize: 11, color: "#94A3B8", marginTop: 8 }}>The batch fills in once bedside stock deduction is switched on (a later stage).</p>
    </div>
  );
}
