// src/modules/admin/pages/NursingTariffsPage.jsx
// Stage 5B (D54) — per-branch tariffs for doctor visits, daily nursing care and extra nursing services.
// Each has a GST % (default 0, snapshotted on every line). Confirm GST rates with the accountant before go-live.
import { useCallback, useEffect, useState } from "react";
import {
  deleteNursingService, deleteNursingTariff, deleteVisitTariff, getTariffDoctors, listNursingServices, listNursingTariffs,
  listVisitCharging, listVisitTariffs, saveNursingService, setVisitCharging, saveNursingTariff, saveVisitTariff,
} from "../../../api/serviceChargesApi";
import useBranchScope from "../hooks/useBranchScope";

const G = "#16A34A";
const inp = { width: "100%", padding: "9px 12px", borderRadius: 6, border: "1px solid #E2E8F0", fontSize: 14, boxSizing: "border-box" };
const btn = (bg, color = "#fff", extra = {}) => ({ background: bg, color, border: "none", borderRadius: 6, padding: "8px 14px", fontWeight: 600, cursor: "pointer", fontSize: 13, ...extra });
const th = { textAlign: "left", fontSize: 12, color: "#64748B", padding: "8px 10px", borderBottom: "1px solid #E2E8F0" };
const td = { fontSize: 14, padding: "9px 10px", borderBottom: "1px solid #F1F5F9" };
const rs = (v) => `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

function Form({ title, fields, initial, onSave, onClose }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setErr("");
    try { await onSave(v); onClose(true); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 1000 }}>
      <div style={{ background: "#fff", borderRadius: 8, width: "100%", maxWidth: 440, padding: 24 }}>
        <h3 style={{ margin: "0 0 14px" }}>{title}</h3>
        {fields.map((f) => (
          <div key={f.key} style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 13, color: "#475569", fontWeight: 500 }}>{f.label}</label>
            {f.options ? (
              <select value={v[f.key] ?? ""} disabled={f.disabled} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} style={inp}>
                {f.options.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
              </select>
            ) : (
              <input type={f.type || "text"} step={f.type === "number" ? "0.01" : undefined} min={f.type === "number" ? "0" : undefined} value={v[f.key] ?? ""} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} style={inp} />
            )}
          </div>
        ))}
        <label style={{ fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={v.is_active !== false} onChange={(e) => setV({ ...v, is_active: e.target.checked })} /> Active
        </label>
        {err && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{err}</p>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
          <button onClick={() => onClose(false)} style={btn("#F1F5F9", "#475569")}>Cancel</button>
          <button disabled={busy} onClick={save} style={btn(G)}>{busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, hint, head, rows, onAdd, onEdit, onDelete, addLabel, canAdd = true }) {
  return (
    <section style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 18, marginBottom: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div><h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3><div style={{ fontSize: 12, color: "#64748B" }}>{hint}</div></div>
        {canAdd && <button onClick={onAdd} style={btn(G)}>+ {addLabel}</button>}
      </div>
      <div style={{ overflowX: "auto", marginTop: 10 }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{head.map((h) => <th key={h} style={th}>{h}</th>)}<th style={th} /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td style={td} colSpan={head.length + 1}>Nothing set up yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.key} style={{ opacity: r.active ? 1 : 0.5 }}>
                {r.cells.map((c, i) => <td key={i} style={td}>{c}</td>)}
                <td style={{ ...td, whiteSpace: "nowrap", textAlign: "right" }}>
                  <button onClick={() => onEdit(r.item)} style={btn("#F1F5F9", "#334155", { marginRight: 6 })}>Edit</button>
                  <button onClick={() => onDelete(r.item)} style={btn("#FEE2E2", "#B91C1C")}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// CR-1 (D54a): visit charging is OPTIONAL and OFF by default. Visits are always recorded; a charge is created only for
// doctors switched ON here, decided when the nurse logs the visit (later changes never alter visits already logged).
function VisitChargingCard({ rows, busyKey, onToggle, disabled }) {
  return (
    <section style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 18, marginBottom: 18 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>Doctor-visit charging</h3>
      <div style={{ fontSize: 12, color: "#64748B", marginBottom: 6 }}>
        Visits are always recorded. A visit is charged on the discharge bill only for doctors switched ON. The fee is the doctor's own fee, else the branch default.
        Changing a switch affects visits logged afterwards — never visits already logged or bills already issued.
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={th}>Doctor</th><th style={th}>Fee that applies when ON</th><th style={th}>Charge visits</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td style={td} colSpan={3}>No doctors found for this branch.</td></tr>}
            {rows.map((r) => {
              const key = `${r.type}-${r.id}`;
              return (
                <tr key={key}>
                  <td style={td}>{r.name}{r.type === "guest" && <span style={{ marginLeft: 6, fontSize: 11, color: "#64748B" }}>(guest)</span>}</td>
                  <td style={td}>{r.fee ? `${rs(r.fee)} ${r.fee_source === "BRANCH_DEFAULT" ? "(branch default)" : ""}` : <span style={{ color: "#B45309" }}>No fee set</span>}</td>
                  <td style={td}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: disabled ? "default" : "pointer", fontWeight: 600, fontSize: 13 }}>
                      <input type="checkbox" checked={r.visit_charge_enabled} disabled={disabled || busyKey === key}
                        onChange={(e) => onToggle(r, e.target.checked)} style={{ width: 18, height: 18 }} />
                      {r.visit_charge_enabled ? "ON — charged" : "OFF — not charged"}
                    </label>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function NursingTariffsPage() {
  const { isGroupAdmin, selectedBranch, listParams } = useBranchScope();
  const [visits, setVisits] = useState([]);
  const [nursing, setNursing] = useState([]);
  const [services, setServices] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [charging, setCharging] = useState([]);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const needBranch = isGroupAdmin && !selectedBranch;
  const bodyBranch = isGroupAdmin && selectedBranch ? { branch: selectedBranch } : {};

  const load = useCallback(async () => {
    try {
      const [a, b, c, d, e] = await Promise.all([listVisitTariffs(listParams), listNursingTariffs(listParams), listNursingServices(listParams), getTariffDoctors(listParams), listVisitCharging(listParams)]);
      setVisits(a.results); setNursing(b.results); setServices(c.results); setDoctors(d.results); setCharging(e.results); setError("");
    } catch (e) { setError(e.message); }
  }, [listParams]);
  useEffect(() => { load(); }, [load]);

  const del = async (fn, id, what) => {
    if (!window.confirm(`Delete this ${what}? Entries already recorded keep their price.`)) return;
    try { await fn(id); load(); } catch (e) { setError(e.message); }
  };
  const close = (saved) => { setForm(null); if (saved) load(); };
  const toggleCharging = async (r, enabled) => {
    const key = `${r.type}-${r.id}`;
    setBusyKey(key);
    try { await setVisitCharging({ [r.type === "guest" ? "guest_doctor" : "doctor"]: r.id, enabled, ...bodyBranch }); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusyKey(""); }
  };
  const gst = { key: "gst_percentage", label: "GST % (0 = none)", type: "number" };

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <h2 style={{ margin: "0 0 4px" }}>Doctor-visit & nursing tariffs</h2>
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "#64748B" }}>
        These charges are held on the patient's account and appear only on the discharge bill. Nurses never see these amounts.
      </p>
      {needBranch && <p style={{ color: "#B45309", fontSize: 13 }}>Choose a branch in the header switcher before adding tariffs.</p>}
      {error && <p role="alert" style={{ color: "#B91C1C" }}>{error}</p>}

      <VisitChargingCard rows={charging} busyKey={busyKey} onToggle={toggleCharging} disabled={needBranch} />
      <Section title="Doctor-visit fee" hint="A doctor's own fee, else the branch default." addLabel="Add fee" canAdd={!needBranch}
        head={["Doctor", "Fee", "GST %", "Status"]}
        rows={visits.map((t) => ({ key: t.tariff_id, item: t, active: t.is_active, cells: [t.doctor_name, rs(t.fee), t.gst_percentage, t.is_active ? "Active" : "Inactive"] }))}
        onAdd={() => setForm({ type: "visit", initial: { doctor: "", fee: "", gst_percentage: "0", is_active: true } })}
        onEdit={(t) => setForm({ type: "visit", id: t.tariff_id, initial: { fee: t.fee, gst_percentage: t.gst_percentage, is_active: t.is_active }, edit: true })}
        onDelete={(t) => del(deleteVisitTariff, t.tariff_id, "fee")} />

      <Section title="Daily nursing care" hint="Charged once per day per stay; Observation has its own rate." addLabel="Add rate" canAdd={!needBranch}
        head={["Stay type", "Per day", "GST %", "Status"]}
        rows={nursing.map((t) => ({ key: t.tariff_id, item: t, active: t.is_active, cells: [t.stay_type_display, rs(t.daily_charge), t.gst_percentage, t.is_active ? "Active" : "Inactive"] }))}
        onAdd={() => setForm({ type: "nursing", initial: { stay_type: "IP", daily_charge: "", gst_percentage: "0", is_active: true } })}
        onEdit={(t) => setForm({ type: "nursing", id: t.tariff_id, initial: { daily_charge: t.daily_charge, gst_percentage: t.gst_percentage, is_active: t.is_active }, edit: true })}
        onDelete={(t) => del(deleteNursingTariff, t.tariff_id, "rate")} />

      <Section title="Extra nursing services" hint="Optional services a nurse can add (e.g. catheter care)." addLabel="Add service" canAdd={!needBranch}
        head={["Service", "Price", "GST %", "Status"]}
        rows={services.map((s) => ({ key: s.service_id, item: s, active: s.is_active, cells: [s.name, rs(s.price), s.gst_percentage, s.is_active ? "Active" : "Inactive"] }))}
        onAdd={() => setForm({ type: "service", initial: { name: "", price: "", gst_percentage: "0", is_active: true } })}
        onEdit={(s) => setForm({ type: "service", id: s.service_id, initial: { name: s.name, price: s.price, gst_percentage: s.gst_percentage, is_active: s.is_active }, edit: true })}
        onDelete={(s) => del(deleteNursingService, s.service_id, "service")} />

      {form?.type === "visit" && (
        <Form title={form.edit ? "Edit doctor-visit fee" : "Add doctor-visit fee"} initial={form.initial} onClose={close}
          fields={[...(form.edit ? [] : [{ key: "doctor", label: "Doctor", options: [["", "Branch default"], ...doctors.map((d) => [d.doctor_id, d.name])] }]), { key: "fee", label: "Fee per visit (₹)", type: "number" }, gst]}
          onSave={(v) => saveVisitTariff(form.id, { ...v, ...bodyBranch })} />
      )}
      {form?.type === "nursing" && (
        <Form title={form.edit ? "Edit nursing rate" : "Add nursing rate"} initial={form.initial} onClose={close}
          fields={[...(form.edit ? [] : [{ key: "stay_type", label: "Stay type", options: [["IP", "In-Patient"], ["OBSERVATION", "Observation"]] }]), { key: "daily_charge", label: "Charge per day (₹)", type: "number" }, gst]}
          onSave={(v) => saveNursingTariff(form.id, { ...v, ...bodyBranch })} />
      )}
      {form?.type === "service" && (
        <Form title={form.edit ? "Edit nursing service" : "Add nursing service"} initial={form.initial} onClose={close}
          fields={[{ key: "name", label: "Service name" }, { key: "price", label: "Price (₹)", type: "number" }, gst]}
          onSave={(v) => saveNursingService(form.id, { ...v, ...bodyBranch })} />
      )}
    </div>
  );
}
