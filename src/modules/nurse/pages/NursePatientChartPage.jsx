// src/modules/nurse/pages/NursePatientChartPage.jsx
// Patient chart for the nurse: tasks, vitals entry, notes, orders (read-only), "Add procedure", PRN doses.
// No prices anywhere (R7).
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addNurseProcedure, getChart, getProcedureCatalog, givePrn,
} from "../../../api/clinicalApi";
import TaskCard from "../../../components/clinical/TaskCard";
import VitalsPanel from "../../../components/clinical/VitalsPanel";
import NotesPanel from "../../../components/clinical/NotesPanel";
import NursingInstructionsPanel from "../../../components/clinical/NursingInstructionsPanel";
import AllergyPanel from "../../../components/clinical/AllergyPanel";
import DoctorOrdersGuide from "../../../components/clinical/DoctorOrdersGuide";
import UseItemModal from "../../../components/clinical/UseItemModal";
import ContainersCard from "../../../components/clinical/ContainersCard";
import ServiceChargesPanel from "../components/ServiceChargesPanel";
import SafetyFields, { emptySafety, safetyNeeds, safetyPayload, safetyValid } from "../../../components/clinical/SafetyFields";
import EquipmentSection from "../../../components/clinical/EquipmentSection";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";
import { Chip, Modal, OutOfStockBadge, SaveStatus, Tabs, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";

const B = "#0369A1";
const TABS = [["tasks", "Tasks"], ["orders", "Doctor's orders"], ["vitals", "Vitals"], ["instructions", "Instructions"], ["notes", "Notes"]];
// Stage 5B: doctor visits and nursing care are recorded for Observation / In-Patient stays only (not OP in clinic).
const CHARGES_TAB = ["charges", "Visits & nursing"];

function AddProcedureModal({ consultationId, onClose, onDone }) {
  const [list, setList] = useState([]);
  const [proc, setProc] = useState("");
  const [details, setDetails] = useState("");
  const [loadErr, setLoadErr] = useState("");
  const submit = useSafeSubmit((p) => addNurseProcedure(p));
  useEffect(() => { getProcedureCatalog().then((d) => setList(d.results ?? [])).catch((e) => setLoadErr(e.message)); }, []);
  const save = async () => { const r = await submit.run({ consultation: consultationId, procedure: Number(proc), details }); if (r) onDone(); };
  return (
    <Modal title="Add a procedure" onClose={() => !submit.busy && onClose()}>
      <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 4px" }}>For something the doctor did not order (e.g. an emergency dressing). The doctor will be asked to acknowledge it.</p>
      <label style={labelStyle}>Procedure *</label>
      <select value={proc} onChange={(e) => setProc(e.target.value)} style={inputStyle}>
        <option value="">— choose —</option>
        {list.map((p) => <option key={p.procedure_id} value={p.procedure_id}>{p.name}{p.out_of_stock ? " — medicine out of stock" : ""}</option>)}
      </select>
      {list.find((p) => String(p.procedure_id) === String(proc))?.out_of_stock && (
        <p role="status" style={{ fontSize: 12, color: "#B45309", margin: "6px 0 0" }}>The medicine for this procedure is out of stock. You can add it, but it cannot be done until the pharmacy adds stock.</p>
      )}
      {loadErr && <p role="alert" style={{ color: "#B91C1C", fontSize: 12 }}>{loadErr}</p>}
      <label style={labelStyle}>Details</label>
      <textarea rows={2} value={details} onChange={(e) => setDetails(e.target.value)} style={inputStyle} />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!proc || submit.busy} onClick={save} style={bigBtn(B, "#fff", { opacity: proc ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Add procedure"}</button>
      </div>
    </Modal>
  );
}

function PrnButton({ order, onDone }) {
  const submit = useSafeSubmit((p) => givePrn(order.order_id, p));
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const [safe, setSafe] = useState(emptySafety());
  const [notified, setNotified] = useState(false);
  const [notifyErr, setNotifyErr] = useState("");
  const [equip, setEquip] = useState({ ok: true, equipment: [], batchId: null });
  const [equipReload, setEquipReload] = useState(0);
  const lastError = submit.code ? { code: submit.code, data: submit.data } : null;
  const needs = safetyNeeds(order, lastError);
  const ok = safetyValid(safe, needs) && equip.ok;
  useEffect(() => { if (!submit.busy && ["equipment_short", "batch_invalid", "stock_error"].includes(submit.code)) setEquipReload((n) => n + 1); }, [submit.busy, submit.code]);

  const save = async () => {
    if (!ok) return;
    const extra = {};
    if (equip.equipment.length) extra.equipment = equip.equipment;
    if (equip.batchId) extra.batch_id = equip.batchId;
    const r = await submit.run({ note, ...extra, ...safetyPayload(safe, needs) });
    if (r) { setOpen(false); submit.reset(); setSafe(emptySafety()); onDone(); }
  };
  // Records the blocked attempt so the doctor is alerted. Checks are left unticked: this can never save a dose.
  const notifyDoctor = async () => {
    setNotifyErr("");
    try { await givePrn(order.order_id, { checks: {} }); setNotifyErr("Unexpected result — nothing was given. Please tell the doctor directly."); }
    catch (e) { if (e.code === "allergy_blocked") setNotified(true); else setNotifyErr(`Could not alert the doctor (${e.message}). Please tell them directly.`); }
  };

  return (
    <>
      <button className="btn btn-ok" disabled={order.out_of_stock} onClick={() => setOpen(true)}>
        Give PRN dose{order.is_controlled ? " (controlled)" : ""}
      </button>
      {open && (
        <Modal title={`Give PRN — ${order.title}`} onClose={() => !submit.busy && setOpen(false)} width={440}>
          <p style={{ fontSize: 12, color: "#64748B", margin: 0 }}>
            Reason on the order: {order.prn_reason || "—"}{order.max_doses_per_day ? ` · max ${order.max_doses_per_day} per day` : ""}. This records a dose given now.
          </p>
          <SafetyFields ctx={order} value={safe} onChange={setSafe} lastError={lastError} />
          <EquipmentSection task={{ kind: "MEDICINE", medicine_id: order.medicine_id }} reloadKey={equipReload} onState={setEquip} />
          {needs.blocked && (
            <div style={{ marginTop: 8 }}>
              <button disabled={notified} onClick={notifyDoctor} style={bigBtn("#B91C1C", "#fff", { opacity: notified ? 0.6 : 1 })}>{notified ? "✓ Doctor has been alerted" : "Notify the doctor"}</button>
              {notifyErr && <p role="alert" style={{ color: "#B91C1C", fontSize: 13, margin: "6px 0 0" }}>{notifyErr}</p>}
            </div>
          )}
          <label style={labelStyle}>Note (optional)</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} />
          <SaveStatus {...submit} onRetry={save} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
            <button onClick={() => setOpen(false)} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
            <button disabled={submit.busy || !ok} onClick={save} style={bigBtn("#16A34A", "#fff", { opacity: submit.busy || !ok ? 0.6 : 1 })}>{submit.busy ? "Saving…" : "Given"}</button>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function NursePatientChartPage() {
  const { consultationId } = useParams();
  const navigate = useNavigate();
  const [chart, setChart] = useState(null);
  const [tab, setTab] = useState("tasks");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [usingItem, setUsingItem] = useState(false);
  const [itemTick, setItemTick] = useState(0);        // bumps after an item is used so the open-bottles card refreshes

  const load = useCallback(async () => {
    try { setChart(await getChart(consultationId)); setError(""); }
    catch (e) { setError(e.message); }
  }, [consultationId]);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  if (error && !chart) return (
    <div role="alert" className="wl-empty">
      <b style={{ color: "var(--bad)" }}>{error}</b>
      <button className="btn btn-primary" onClick={load} style={{ marginTop: 10 }}>Retry</button>
    </div>
  );
  if (!chart) return <p className="wl-empty">Loading chart…</p>;

  const c = chart.consultation;
  const open = ["COMPLETED", "CANCELLED"].indexOf(c.status) === -1;
  const prn = chart.orders.filter((o) => o.is_prn && o.status === "ACTIVE" && o.kind === "MEDICINE");
  const pendingTasks = chart.tasks.filter((t) => t.status === "PENDING");
  const doneTasks = chart.tasks.filter((t) => t.status !== "PENDING").reverse();
  const tabs = (chart.stay ? [...TABS, CHARGES_TAB] : TABS).map(([k, label]) =>
    k === "tasks" ? [k, label, pendingTasks.length || null, chart.summary.overdue_tasks > 0] : [k, label]);

  return (
    <div className="page">
      <button onClick={() => navigate("/nurse/patients")} className="btn btn-sm" style={{ border: "none", background: "none", color: "var(--accent-ink)", padding: 0, marginBottom: 8, height: 24 }}>← Patients</button>

      <section className="panel" style={{ padding: "12px 14px", marginBottom: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 18, lineHeight: "24px", fontWeight: 600, letterSpacing: "-0.01em" }}>{c.patient_name}</h1>
            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>
              {[c.patient_age != null ? `${c.patient_age}y` : null, c.patient_gender, c.patient_mrd ? `MRD ${c.patient_mrd}` : null,
                chart.stay ? `${chart.stay.stay_number}${chart.stay.room_bed ? " · " + chart.stay.room_bed : ""}` : "OP in clinic"].filter(Boolean).join(" · ")}
            </div>
            {(chart.summary.overdue_tasks > 0 || chart.summary.abnormal_vitals > 0) && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {chart.summary.overdue_tasks > 0 && <Chip state="OVERDUE">{chart.summary.overdue_tasks} overdue</Chip>}
                {chart.summary.abnormal_vitals > 0 && <Chip state="MISSED">Abnormal vitals</Chip>}
              </div>
            )}
          </div>
          {open && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button className="btn" onClick={() => setAdding(true)}>+ Add procedure</button>
              <button className="btn" onClick={() => setUsingItem(true)}>+ Use item</button>
              {prn.map((o) => <PrnButton key={o.order_id} order={o} onDone={load} />)}
            </div>
          )}
        </div>
      </section>

      {open && <ContainersCard consultationId={c.consultation_id} refreshKey={itemTick} onChanged={load} />}

      <AllergyPanel consultationId={c.consultation_id} allergies={chart.allergies} onChanged={load} compact readOnly={!open} />

      <Tabs label="Chart sections" tabs={tabs} value={tab} onChange={setTab} />

      {tab === "tasks" && (
        <>
          {pendingTasks.length === 0
            ? <div className="wl"><div className="wl-empty"><b>No pending tasks</b>Everything for this patient is up to date.</div></div>
            : <div className="wl">{pendingTasks.map((t) => <TaskCard key={t.task_id} task={t} showPatient={false} onChanged={() => { setItemTick((n) => n + 1); load(); }} />)}</div>}
          {doneTasks.length > 0 && (
            <>
              <div className="wl-heading">Recently recorded</div>
              <div className="wl">{doneTasks.map((t) => <TaskCard key={t.task_id} task={t} showPatient={false} onChanged={load} />)}</div>
            </>
          )}
        </>
      )}
      {tab === "vitals" && <VitalsPanel consultationId={c.consultation_id} readings={chart.vitals} thresholds={chart.thresholds} onSaved={load} canAdd={open} />}
      {tab === "instructions" && <NursingInstructionsPanel instructions={chart.instructions ?? []} role="nurse" onChanged={load} />}
      {tab === "notes" && <NotesPanel consultationId={c.consultation_id} notes={chart.notes} onSaved={load} />}
      {tab === "orders" && <DoctorOrdersGuide orders={chart.orders} tasks={chart.tasks} />}
      {tab === "charges" && chart.stay && <ServiceChargesPanel consultationId={c.consultation_id} stayId={chart.stay.stay_id} open={open} />}

      {usingItem && (
        <UseItemModal consultationId={c.consultation_id}
          procedureOrders={chart.orders.filter((o) => o.kind === "PROCEDURE" && o.status === "ACTIVE")}
          onClose={() => setUsingItem(false)}
          onDone={() => { setUsingItem(false); setItemTick((n) => n + 1); load(); }} />
      )}
      {adding && <AddProcedureModal consultationId={c.consultation_id} onClose={() => setAdding(false)} onDone={() => { setAdding(false); load(); }} />}
    </div>
  );
}
