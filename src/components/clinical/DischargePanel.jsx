// src/components/clinical/DischargePanel.jsx — Stage 8: the doctor's Discharge tab (gate, summary, completion).
// Flow: the DOCTOR declares the discharge (start -> nurses resolve due tasks -> summary). RECEPTION then issues the discharge bill,
// collects the payment and releases the patient (Patient Bills). The doctor sees the progress here, read-only.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import useSafeSubmit from "./useSafeSubmit";
import { Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "./ui";
import WaiverRequestModal from "./WaiverRequestModal";
import { getPrescriptions } from "../../modules/doctor/api/doctorApi";
import {
  cancelDischarge, getDischarge, initiateDischarge, saveDischargeSummary,
} from "../../api/dischargeApi";

const G = "#16A34A";
const money = (v) => `₹${Number(v ?? 0).toFixed(2)}`;
const OUTCOMES = [
  ["DISCHARGED", "Discharged home"], ["LAMA", "Left against medical advice"],
  ["REFERRED", "Referred to another hospital"], ["DECEASED", "Deceased"],
];
const WAIVER_STYLE = { REQUESTED: ["#FEF3C7", "#B45309", "Waiting for manager"], APPROVED: ["#D1FAE5", "#047857", "Approved"], REJECTED: ["#FEE2E2", "#B91C1C", "Rejected"] };
const card = { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16 };

function Step({ n, title, done, children }) {
  return (
    <div style={{ ...card, borderColor: done ? "#BBF7D0" : "#E2E8F0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <span style={{ width: 26, height: 26, borderRadius: 13, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800,
          background: done ? G : "#E2E8F0", color: done ? "#fff" : "#475569" }}>{done ? "✓" : n}</span>
        <span style={{ fontSize: 15, fontWeight: 700 }}>{title}</span>
      </div>
      {children}
    </div>
  );
}

function CancelModal({ onClose, onConfirm, submit }) {
  const [reason, setReason] = useState("");
  return (
    <Modal title="Cancel this discharge?" onClose={() => !submit.busy && onClose()} width={420}>
      <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 4px" }}>
        The patient goes back to their earlier status, new orders and charges are allowed again, and tasks cancelled for the discharge come back.
        If the discharge bill was already issued, anything new goes on a top-up bill.
      </p>
      <label style={labelStyle}>Reason *</label>
      <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} style={inputStyle} autoFocus />
      <SaveStatus {...submit} onRetry={() => onConfirm(reason)} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Keep discharge</button>
        <button onClick={() => onConfirm(reason)} disabled={!reason.trim() || submit.busy} style={bigBtn("#DC2626", "#fff", { opacity: reason.trim() ? 1 : 0.6 })}>Cancel discharge</button>
      </div>
    </Modal>
  );
}

export default function DischargePanel({ stayId, consultationId, patientName, onChanged }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState("DISCHARGED");
  const [note, setNote] = useState("");
  const [form, setForm] = useState({ diagnosis: "", course: "", advice: "", follow_up_date: "", prescription_id: "" });
  const [prescriptions, setPrescriptions] = useState([]);
  const [cancelling, setCancelling] = useState(false);
  const [waiving, setWaiving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await getDischarge(stayId);
      setData(d); setError("");
      return d;
    } catch (e) { setError(e.message); return null; }
  }, [stayId]);

  useEffect(() => { load().then((d) => {
    if (d?.summary) setForm({ diagnosis: d.summary.diagnosis, course: d.summary.course, advice: d.summary.advice || "",
      follow_up_date: d.summary.follow_up_date || "", prescription_id: d.summary.prescription_id ? String(d.summary.prescription_id) : "" });
  }); }, [load]);

  useEffect(() => {                                   // payment arrives at the pharmacy: keep the gate fresh
    if (data?.request?.status !== "INITIATED") return undefined;
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [data?.request?.status, load]);

  useEffect(() => {
    getPrescriptions(consultationId).then((r) => {
      const list = Array.isArray(r) ? r : (r?.results ?? []);
      setPrescriptions(list.filter((p) => (p.prescription_type || "FINAL") === "FINAL"));
    }).catch(() => setPrescriptions([]));
  }, [consultationId]);

  const refresh = async () => { const d = await load(); onChanged?.(); return d; };
  const initiate = useSafeSubmit((p) => initiateDischarge(stayId, p.outcome, p.note));
  const cancel = useSafeSubmit((p) => cancelDischarge(stayId, p.reason));
  const saveSummary = useSafeSubmit((p) => saveDischargeSummary(stayId, p));

  if (error && !data) return <div role="alert" style={{ ...card, color: "#B91C1C" }}>{error}</div>;
  if (!data) return <p style={{ textAlign: "center", color: "#94A3B8", padding: 30 }}>Loading…</p>;

  const req = data.request;
  const initiated = req?.status === "INITIATED";
  const completed = req?.status === "COMPLETED" || data.stay_status !== "ACTIVE";
  const gate = data.gate;
  const pharmacyCheck = gate.checks.find((c) => c.name === "pharmacy");
  const finalIssued = pharmacyCheck?.final_issued;
  const hasOpenWaiver = data.waivers.some((w) => w.status === "REQUESTED");

  const doInitiate = async () => { const r = await initiate.run({ outcome, note: note.trim() }); if (r) { setData(r); onChanged?.(); } };
  const doCancel = async (reason) => { const r = await cancel.run({ reason: reason.trim() }); if (r) { setCancelling(false); setData(r); onChanged?.(); } };
  const doSave = async () => {
    const r = await saveSummary.run({ ...form, prescription_id: form.prescription_id || null, follow_up_date: form.follow_up_date || null });
    if (r) setData(r);
  };

  // ─────────── finished ───────────
  if (completed) {
    return (
      <div style={{ ...card, borderColor: "#BBF7D0", background: "#F0FDF4" }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: "#166534" }}>{patientName} — {req?.outcome_label || data.stay_status}</div>
        <p style={{ fontSize: 13, color: "#166534", margin: "6px 0 12px" }}>This stay has ended. Nothing more can be ordered or recorded.</p>
        {data.summary && <button onClick={() => navigate(`/doctor/stays/${stayId}/discharge-print`)} style={bigBtn(G, "#fff", { minHeight: 40 })}>Print discharge summary</button>}
      </div>
    );
  }

  // ─────────── not started ───────────
  if (!initiated) {
    return (
      <div style={{ display: "grid", gap: 14 }}>
        <div style={card}>
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>Start discharge</div>
          <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 10px" }}>
            This freezes new orders and charges, cancels tomorrow's scheduled tasks, and starts the bill. The patient can leave only after everything is paid
            (or a manager approves credit or a waiver). The same rule applies to every outcome.
          </p>
          <label style={labelStyle}>Outcome *</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {OUTCOMES.map(([v, t]) => (
              <label key={v} style={{ padding: "8px 12px", borderRadius: 6, cursor: "pointer", fontSize: 13, fontWeight: 600,
                border: `1.5px solid ${outcome === v ? G : "#E2E8F0"}`, background: outcome === v ? "#F0FDF4" : "#fff" }}>
                <input type="radio" name="discharge-outcome" checked={outcome === v} onChange={() => setOutcome(v)} style={{ marginRight: 6, accentColor: G }} />{t}
              </label>
            ))}
          </div>
          <label style={labelStyle}>Note (optional)</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} style={inputStyle} />
          <SaveStatus {...initiate} onRetry={doInitiate} />
          <div style={{ marginTop: 12 }}>
            <button onClick={doInitiate} disabled={!data.can_initiate || initiate.busy} style={bigBtn(G, "#fff", { minHeight: 42, opacity: data.can_initiate ? 1 : 0.5 })}>
              {initiate.busy ? "Starting…" : "Start discharge"}
            </button>
            {!data.can_initiate && <span style={{ marginLeft: 10, fontSize: 12, color: "#94A3B8" }}>This visit is not open for discharge.</span>}
          </div>
        </div>
      </div>
    );
  }

  // ─────────── in progress ───────────
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ ...card, background: "#FFFBEB", borderColor: "#FDE68A", display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontWeight: 800, color: "#92400E" }}>Discharge in progress — {req.outcome_label}</div>
          <div style={{ fontSize: 12, color: "#92400E" }}>Started {fmtDateTime(req.initiated_at)}. New orders, usage and charges are frozen.</div>
        </div>
        <button onClick={() => setCancelling(true)} style={bigBtn("#fff", "#B91C1C", { minHeight: 36, padding: "4px 14px", border: "1px solid #FCA5A5" })}>Cancel discharge</button>
      </div>

      <Step n={1} title="Tasks due now" done={data.tasks_due.length === 0}>
        {data.tasks_due.length === 0
          ? <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>Nothing due. Tomorrow's scheduled tasks were cancelled with a "patient discharged" note.</p>
          : (<>
            <p style={{ margin: "0 0 6px", fontSize: 13, color: "#B45309" }}>A nurse must resolve these (Given, Held, Missed or Refused) before the bill can be made:</p>
            {data.tasks_due.map((t) => <div key={t.task_id} style={{ fontSize: 13, color: "#334155" }}>• {t.title} <span style={{ color: "#94A3B8" }}>(due {fmtDateTime(t.due_at)})</span></div>)}
          </>)}
      </Step>

      <Step n={2} title="Discharge summary" done={!!data.summary}>
        <label style={labelStyle}>Diagnosis *</label>
        <input value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} style={inputStyle} />
        <label style={labelStyle}>Course in hospital *</label>
        <textarea rows={3} value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} />
        <label style={labelStyle}>Advice at discharge</label>
        <textarea rows={2} value={form.advice} onChange={(e) => setForm({ ...form, advice: e.target.value })} style={{ ...inputStyle, resize: "vertical" }} />
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 170px" }}>
            <label style={labelStyle}>Follow-up date</label>
            <input type="date" value={form.follow_up_date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} style={inputStyle} />
          </div>
          <div style={{ flex: "2 1 260px" }}>
            <label style={labelStyle}>Discharge medicines (a Final prescription)</label>
            <select value={form.prescription_id} onChange={(e) => setForm({ ...form, prescription_id: e.target.value })} style={{ ...inputStyle, cursor: "pointer" }}>
              <option value="">None</option>
              {prescriptions.map((p) => <option key={p.prescription_id ?? p.id} value={p.prescription_id ?? p.id}>
                Prescription #{p.prescription_id ?? p.id}{Array.isArray(p.items) ? ` · ${p.items.length} medicine(s)` : ""}</option>)}
            </select>
            <button onClick={() => window.open(`/doctor/consultations/${consultationId}`, "_blank")}
              style={{ background: "none", border: "none", color: G, fontWeight: 600, fontSize: 12, cursor: "pointer", padding: "4px 0" }}>
              + Write or change the discharge prescription (opens the consultation)
            </button>
          </div>
        </div>
        <SaveStatus {...saveSummary} onRetry={doSave} />
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button onClick={doSave} disabled={!form.diagnosis.trim() || !form.course.trim() || saveSummary.busy}
            style={bigBtn(G, "#fff", { minHeight: 38, opacity: form.diagnosis.trim() && form.course.trim() ? 1 : 0.6 })}>{saveSummary.busy ? "Saving…" : data.summary ? "Update summary" : "Save summary"}</button>
          {data.summary && <button onClick={() => navigate(`/doctor/stays/${stayId}/discharge-print`)} style={bigBtn("#fff", G, { minHeight: 38, border: `1.5px solid ${G}50` })}>Preview / print</button>}
        </div>
      </Step>

      <Step n={3} title="Discharge bill (reception)" done={!!finalIssued}>
        <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>
          {finalIssued
            ? "Reception has issued the discharge bill. The patient pays at reception."
            : data.can_prepare_bill
              ? "You have declared the discharge. Reception will now issue the discharge bill."
              : "Reception can issue the discharge bill once the nurses have resolved their tasks and your summary is saved."}
          {Number(data.account.held) > 0 && !finalIssued && <> Visits and nursing still to be added: <b>{money(data.account.held)}</b>.</>}
        </p>
      </Step>

      <Step n={4} title="Payment gate" done={gate.ok}>
        <div style={{ display: "grid", gap: 6 }}>
          {gate.checks.map((c) => (
            <div key={c.name} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13 }}>
              <span style={{ fontWeight: 800, color: c.ok ? "#047857" : "#B91C1C" }}>{c.ok ? "✓" : "✗"}</span>
              <span><b>{c.label}</b> — <span style={{ color: "#475569" }}>{c.detail}</span>
                {c.name === "pharmacy" && c.covered && (Number(c.covered.credit_open) > 0 || Number(c.covered.waived) > 0) && (
                  <span style={{ color: "#64748B" }}> (covered by credit {money(c.covered.credit_open)}, waived {money(c.covered.waived)})</span>)}
                {c.name === "pharmacy" && Number(c.deposits_unapplied) > 0 && <span style={{ color: "#B45309" }}> Unused deposit {money(c.deposits_unapplied)}: ask the pharmacy to apply it.</span>}
              </span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: Number(gate.pending_total) > 0 ? "#B91C1C" : "#047857" }}>Pending: {money(gate.pending_total)}</div>
          {Number(gate.pending_total) > 0 && (
            <button onClick={() => setWaiving(true)} disabled={hasOpenWaiver}
              style={bigBtn("#fff", "#7C3AED", { minHeight: 34, padding: "2px 12px", border: "1.5px solid #C4B5FD", opacity: hasOpenWaiver ? 0.5 : 1 })}>
              {hasOpenWaiver ? "Waiver waiting for manager" : "Ask manager to waive"}
            </button>
          )}
        </div>
        {data.waivers.length > 0 && (
          <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
            {data.waivers.map((w) => {
              const [bg, fg, label] = WAIVER_STYLE[w.status] || WAIVER_STYLE.REQUESTED;
              return (
                <div key={w.request_id} style={{ fontSize: 12.5, color: "#334155", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ background: bg, color: fg, fontWeight: 700, padding: "2px 9px", borderRadius: 999 }}>{label}</span>
                  Waiver {money(w.amount)} · {w.category_label} — {w.reason}{w.decided_by ? ` (${w.decided_by}${w.decision_note ? `: ${w.decision_note}` : ""})` : ""}
                </div>
              );
            })}
          </div>
        )}
      </Step>

      <Step n={5} title="Release the patient (reception)" done={false}>
        {data.blockers.length > 0 && (
          <div style={{ fontSize: 13, color: "#B45309", marginBottom: 8 }}>
            {data.blockers.map((b, i) => <div key={i}>• {b}</div>)}
          </div>
        )}
        <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>
          {data.can_complete
            ? `Everything is clear. Reception will release the patient — ${req.outcome_label}.`
            : "Reception releases the patient after the bill is paid and the gate above is clear. You do not need to do anything else."}
        </p>
      </Step>

      {cancelling && <CancelModal submit={cancel} onClose={() => setCancelling(false)} onConfirm={doCancel} />}
      {waiving && <WaiverRequestModal consultationId={consultationId} patientName={patientName} pending={gate.pending_total}
        onClose={() => setWaiving(false)} onDone={() => { setWaiving(false); refresh(); }} />}
    </div>
  );
}
