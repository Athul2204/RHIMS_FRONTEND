// src/components/clinical/TaskCard.jsx
// One nursing task as a worklist row (time · task · actions). Used on My Tasks and the patient chart.
// Wrap rows in <div className="wl"> to get the grouped list frame.
// No price or cost is ever shown here (R7).
import { useEffect, useState } from "react";
import { completeTask, undoCompletion, requestBackdate, getMyBackdateRequests, raiseShortage } from "../../api/clinicalApi";
import useSafeSubmit from "./useSafeSubmit";
import { VITAL_FIELDS, EMPTY_VITALS } from "./VitalsPanel";
import EquipmentSection from "./EquipmentSection";
import SafetyFields, { emptySafety, safetyNeeds, safetyPayload, safetyValid } from "./SafetyFields";
import {
  CheckIcon, Chip, Modal, OutOfStockBadge, SaveStatus, bigBtn, fmtDateTime, fmtTime, fromLocalInput, inputStyle, labelStyle, toLocalInput,
} from "./ui";

const B = "#0369A1";
const VERB = { MEDICINE: "Given", PROCEDURE: "Done", VITALS: "Record", LAB: "Sample collected", INSTRUCTION: "Done" };
const NEEDS_REASON = ["HELD", "MISSED", "REFUSED"];
const TITLES = { DONE: "Mark as done", HELD: "Hold this dose", MISSED: "Mark as missed", REFUSED: "Patient refused" };

function ActionModal({ task, action, onClose, onDone }) {
  const [note, setNote] = useState("");
  const [doneAt, setDoneAt] = useState(toLocalInput());
  const [vit, setVit] = useState(EMPTY_VITALS);
  const [approvalId, setApprovalId] = useState(null);
  const [bdMsg, setBdMsg] = useState("");
  const [bdReason, setBdReason] = useState("");
  const submit = useSafeSubmit((p) => completeTask(task.task_id, p));
  const [safe, setSafe] = useState(emptySafety());
  const [notified, setNotified] = useState(false);
  const [notifyErr, setNotifyErr] = useState("");
  const [equip, setEquip] = useState({ ok: true, equipment: [], batchId: null });   // batch + equipment the nurse recorded
  const [equipReload, setEquipReload] = useState(0);
  const needsReason = NEEDS_REASON.includes(action);
  const isVitals = task.kind === "VITALS" && action === "DONE";
  const isMed = task.kind === "MEDICINE" && action === "DONE";
  const isProc = task.kind === "PROCEDURE" && action === "DONE" && !!task.procedure_id;
  const hasEquip = (isMed && !!task.medicine_id) || isProc;
  const equipOk = !hasEquip || equip.ok;
  // after a short item / stale screen the server tells us the truth: reload stock so availability is fresh
  useEffect(() => { if (!submit.busy && ["equipment_short", "batch_invalid", "stock_error"].includes(submit.code)) setEquipReload((n) => n + 1); }, [submit.busy, submit.code]);
  const lastError = submit.code ? { code: submit.code, data: submit.data } : null;
  const needs = safetyNeeds(isMed ? task : {}, isMed ? lastError : null);
  const [procAllergyConfirm, setProcAllergyConfirm] = useState(false);
  const procHasAllergyOverride = isProc && (task.associated_items || []).some((a) => a.allergy_overridden);
  const needsProcAllergyConfirm = procHasAllergyOverride || (isProc && submit.code === "allergy_confirm_required");
  const procAllergyOk = !needsProcAllergyConfirm || procAllergyConfirm;
  const safeOk = (!isMed || safetyValid(safe, needs)) && procAllergyOk;

  // A blocked dose: tapping this makes the server record the blocked attempt and alert the doctor.
  // The checks are deliberately NOT ticked, so this call can never save a dose — it only ever ends in a block (or an error).
  const notifyDoctor = async () => {
    setNotifyErr("");
    try {
      await completeTask(task.task_id, { outcome: "DONE", done_at: fromLocalInput(doneAt), checks: {} });
      setNotifyErr("Unexpected result — nothing was given. Please tell the doctor directly.");
    } catch (e) {
      if (e.code === "allergy_blocked") setNotified(true);
      else setNotifyErr(e.network ? e.message : `Could not alert the doctor (${e.message}). Please tell them directly.`);
    }
  };

  const save = async (withApproval) => {
    if (needsReason && !note.trim()) return;
    if (!safeOk || !equipOk) return;
    const body = { outcome: action, note: note.trim(), done_at: fromLocalInput(doneAt) };
    if (isMed) Object.assign(body, safetyPayload(safe, needs));
    if (needsProcAllergyConfirm) body.allergy_confirm = true;
    if (hasEquip) {                                                            // what the nurse recorded
      if (equip.equipment.length) body.equipment = equip.equipment;
      if (equip.batchId) body.batch_id = equip.batchId;          // the drug's batch (medicine task, or the drug a procedure gives)
      if (equip.consumedMedicines?.length) body.consumed_medicines = equip.consumedMedicines;
    }
    if (isVitals) {
      body.vitals = {};
      VITAL_FIELDS.forEach(([k]) => { if (vit[k] !== "") body.vitals[k] = vit[k]; });
    }
    if (withApproval) body.approval_id = withApproval;
    const res = await submit.run(body);
    if (res) onDone(res);
  };

  const askApproval = async () => {
    try {
      await requestBackdate({ task: task.task_id, done_at: fromLocalInput(doneAt), outcome: action, reason: bdReason });
      setBdMsg("Request sent. When a pharmacist or manager approves it, tap “Use approval”.");
    } catch (e) { setBdMsg(e.message); }
  };
  const useApproval = async () => {
    try {
      const list = await getMyBackdateRequests();
      const ok = (list.results ?? []).find((a) => a.task_id === task.task_id && a.status === "APPROVED");
      if (!ok) { setBdMsg("Not approved yet."); return; }
      setApprovalId(ok.approval_id);
      submit.reset();
      await save(ok.approval_id);
    } catch (e) { setBdMsg(e.message); }
  };

  return (
    <Modal title={`${TITLES[action]} — ${task.title}`} onClose={() => !submit.busy && onClose()}>
      <div style={{ fontSize: 13, color: "#64748B", marginBottom: 6 }}>{task.patient_name} · due {fmtTime(task.due_at)}</div>

      {isVitals && (
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", marginBottom: 6 }}>
          {VITAL_FIELDS.map(([k, label]) => (
            <div key={k}>
              <label style={{ ...labelStyle, marginTop: 0 }}>{label}</label>
              <input inputMode="decimal" value={vit[k]} onChange={(e) => setVit((p) => ({ ...p, [k]: e.target.value }))} style={inputStyle} />
            </div>
          ))}
        </div>
      )}

      {hasEquip && <EquipmentSection task={task} reloadKey={equipReload} onState={setEquip} />}
      {needsProcAllergyConfirm && (
        <div style={{ marginTop: 10, padding: 10, background: "#FEF3C7", border: "1px solid #FDE68A", borderRadius: 6 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#92400E", fontWeight: 600 }}>
            <input type="checkbox" checked={procAllergyConfirm} onChange={(e) => setProcAllergyConfirm(e.target.checked)} style={{ width: 18, height: 18 }} />
            The doctor has overridden an allergy for this procedure's medicine. I confirm and will monitor the patient.
          </label>
        </div>
      )}
      {isMed && <SafetyFields ctx={task} value={safe} onChange={setSafe} lastError={lastError} />}
      {isMed && needs.blocked && (
        <div style={{ marginTop: 8 }}>
          <button disabled={submit.busy || notified} onClick={notifyDoctor} style={bigBtn("#B91C1C", "#fff", { opacity: notified ? 0.6 : 1 })}>
            {notified ? "✓ Doctor has been alerted" : "Notify the doctor"}
          </button>
          {notifyErr && <p role="alert" style={{ color: "#B91C1C", fontSize: 13, margin: "6px 0 0" }}>{notifyErr}</p>}
        </div>
      )}

      <label style={labelStyle}>{needsReason ? "Reason *" : "Note (optional)"}</label>
      <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} autoFocus />

      <label style={labelStyle}>Time it was actually {action === "DONE" ? "done" : "noted"}</label>
      <input type="datetime-local" value={doneAt} max={toLocalInput()} onChange={(e) => setDoneAt(e.target.value)} style={inputStyle} />

      <SaveStatus {...submit} onRetry={() => save(approvalId)} />
      {submit.code === "out_of_stock" && (
        <p role="status" style={{ fontSize: 12, color: "#0369A1", margin: "6px 0 0" }}>The pharmacy has been told this medicine is short. Nothing was given or recorded.</p>
      )}

      {submit.code === "equipment_short" && (
        <p role="status" style={{ fontSize: 12, color: "#0369A1", margin: "6px 0 0" }}>The pharmacy has been told which items are short. Nothing was recorded — remove any item you can do without, or wait for stock.</p>
      )}

      {submit.code === "backdate_approval_required" && (
        <div style={{ marginTop: 12, padding: 12, background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 10 }}>
          <label style={{ ...labelStyle, marginTop: 0 }}>Why was this not recorded earlier? *</label>
          <input value={bdReason} onChange={(e) => setBdReason(e.target.value)} style={inputStyle} />
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <button disabled={!bdReason.trim()} onClick={askApproval} style={bigBtn("#B45309", "#fff", { minHeight: 40, opacity: bdReason.trim() ? 1 : 0.6 })}>Request approval</button>
            <button onClick={useApproval} style={bigBtn("#fff", "#B45309", { minHeight: 40, border: "1px solid #B45309" })}>Use approval</button>
          </div>
          {bdMsg && <p style={{ fontSize: 12, margin: "8px 0 0", color: "#92400E" }}>{bdMsg}</p>}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
        <button disabled={submit.busy} onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={submit.busy || (needsReason && !note.trim()) || !safeOk || !equipOk} onClick={() => save(approvalId)}
          style={bigBtn(action === "DONE" ? "#16A34A" : B, "#fff", { opacity: submit.busy || (needsReason && !note.trim()) || !safeOk || !equipOk ? 0.6 : 1 })}>
          {submit.busy ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

function UndoModal({ completion, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const submit = useSafeSubmit((p) => undoCompletion(completion.completion_id, p.reason));
  const save = async () => { const r = await submit.run({ reason: reason.trim() }); if (r) onDone(r); };
  return (
    <Modal title="Undo this entry" onClose={() => !submit.busy && onClose()} width={400}>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 4px" }}>The entry stays on record, marked as undone. Any charge for it is removed and the stock goes back (a controlled drug is written off instead).</p>
      <label style={labelStyle}>Reason *</label>
      <input value={reason} onChange={(e) => setReason(e.target.value)} style={inputStyle} autoFocus />
      <SaveStatus {...submit} onRetry={save} />
      {submit.code === "locked" && <p role="status" style={{ fontSize: 12, color: "#92400E", margin: "6px 0 0" }}>The bill for this entry is already closed. Ask the pharmacist to correct it.</p>}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Keep it</button>
        <button disabled={!reason.trim() || submit.busy} onClick={save} style={bigBtn("#DC2626", "#fff", { opacity: reason.trim() ? 1 : 0.6 })}>Undo entry</button>
      </div>
    </Modal>
  );
}

export default function TaskCard({ task, onChanged, showPatient = true }) {
  const [told, setTold] = useState("");           // "" | "sent" | error text
  const [action, setAction] = useState(null);
  const [undoing, setUndoing] = useState(false);
  const pending = task.status === "PENDING";
  const drugOut = task.kind === "PROCEDURE" && !!task.procedure_medicine_out_of_stock;   // the drug this procedure gives is out of pharmacy stock
  const blocked = (task.kind === "MEDICINE" && task.out_of_stock) || drugOut;
  const tellId = task.medicine_id || task.procedure_medicine_id;
  const c = task.completion;
  const rowState = pending ? `is-${String(task.state || "upcoming").toLowerCase()}` : "is-closed";
  const meta = [task.route, task.meal_timing?.replace("_", " ").toLowerCase(), task.is_prn ? "PRN" : null].filter(Boolean).join(" · ");

  return (
    <article className={`wl-row ${rowState}`}>
      <div className="wl-time">
        <time dateTime={task.due_at}>{fmtTime(task.due_at)}</time>
        <Chip state={task.state} />
      </div>

      <div style={{ minWidth: 0 }}>
        {showPatient && (
          <div className="wl-who">
            <b>{task.patient_name}</b>
            {task.stay_number ? ` · ${task.stay_number}` : " · OP"}{task.room_bed ? ` · ${task.room_bed}` : ""}
          </div>
        )}
        <div className="wl-title">{task.title}{task.dose_quantity ? ` — ${Number(task.dose_quantity)}` : ""}</div>
        {meta && <div className="wl-meta">{meta}</div>}
        {task.details && <div className="wl-meta">{task.details}</div>}
        {(task.is_nurse_added || blocked || task.allergy_blocked || task.allergy_overridden || task.is_controlled || (task.status === "CANCELLED" && task.cancel_reason)) && (
          <div className="wl-flags">
            {task.is_nurse_added && <Chip state="HELD" style={{ background: "#E0F2FE", color: "#0369A1" }}>Nurse-added</Chip>}
            {blocked && <OutOfStockBadge />}
            {task.allergy_blocked && <Chip state="MISSED">Allergy: blocked</Chip>}
            {!task.allergy_blocked && task.allergy_overridden && <Chip state="HELD">Allergy override by doctor</Chip>}
            {task.is_controlled && <Chip state="HELD" style={{ background: "#EDE9FE", color: "#5B21B6" }}>Controlled: needs witness</Chip>}
            {task.status === "CANCELLED" && task.cancel_reason && <Chip state="CANCELLED">{task.cancel_reason}</Chip>}
          </div>
        )}
      </div>

      {pending && (
        <div className="wl-actions" role="group" aria-label={`Record outcome for ${task.title}`}>
          <button className="btn btn-ok" disabled={blocked} onClick={() => setAction("DONE")}>
            <CheckIcon />{VERB[task.kind] ?? "Done"}
          </button>
          <button className="btn btn-warn" onClick={() => setAction("HELD")}>Hold</button>
          <button className="btn btn-bad" onClick={() => setAction("MISSED")}>Missed</button>
          <button className="btn" onClick={() => setAction("REFUSED")}>Refused</button>
        </div>
      )}

      {blocked && pending && (
        <div className="wl-note">
          <span>{drugOut
            ? `${task.procedure_medicine_name} is out of stock (${task.procedure_medicine_available ?? 0} available, ${task.procedure_medicine_quantity} needed). The pharmacy needs to add stock before this can be done.`
            : "Out of stock. The pharmacy needs to add stock before this can be given."}</span>
          {tellId && (told === "sent"
            ? <span style={{ fontWeight: 600, color: "var(--ok)" }}>✓ Pharmacy has been told</span>
            : <button className="btn btn-sm btn-bad" onClick={async () => {
                setTold("");
                try { await raiseShortage("MEDICINE", tellId, `Needed for ${task.patient_name}`); setTold("sent"); }
                catch (e) { setTold(e.message); }
              }}>Tell the pharmacy</button>)}
          {told && told !== "sent" && <span role="alert">{told}</span>}
        </div>
      )}

      {c && (
        <div className="wl-foot">
          <span>{c.outcome === "DONE" ? "Done" : c.outcome.toLowerCase()} by <strong>{c.done_by_name}</strong> at {fmtDateTime(c.done_at)}
            {c.was_backdated ? " (approved late entry)" : ""}{c.note ? `: ${c.note}` : ""}</span>
          {c.can_undo && <button className="btn btn-sm btn-bad" onClick={() => setUndoing(true)}>Undo</button>}
        </div>
      )}

      {action && <ActionModal task={task} action={action} onClose={() => setAction(null)} onDone={() => { setAction(null); onChanged?.(); }} />}
      {undoing && c && <UndoModal completion={c} onClose={() => setUndoing(false)} onDone={() => { setUndoing(false); onChanged?.(); }} />}
    </article>
  );
}
