// src/modules/nurse/components/ServiceChargesPanel.jsx
// Stage 5B — the nurse logs doctor visits and nursing services, and confirms / adjusts / undoes the daily nursing line.
// NO prices anywhere (R7): the nurse only picks a doctor or a service. Charges are held on the stay account and
// appear on the discharge bill only.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  addNursingService, adjustDailyLine, confirmDailyLine, getNurseStayCharges, getNursingServices, getVisitDoctors,
  logDoctorVisit, voidNurseEntry,
} from "../../../api/serviceChargesApi";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";
import { Modal, SaveStatus, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";

const B = "#0EA5E9";
const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
const toLocalInput = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function VisitModal({ consultationId, onClose, onDone }) {
  const [doctors, setDoctors] = useState([]);
  const [pick, setPick] = useState("");
  const [when, setWhen] = useState(toLocalInput());
  const [note, setNote] = useState("");
  const [loadErr, setLoadErr] = useState("");
  const key = useRef(newKey());
  const submit = useSafeSubmit((p) => logDoctorVisit(p));
  useEffect(() => { getVisitDoctors(consultationId).then((d) => setDoctors(d.results ?? [])).catch((e) => setLoadErr(e.message)); }, [consultationId]);
  const save = async () => {
    const [type, id] = pick.split(":");
    const body = { consultation: consultationId, visited_at: new Date(when).toISOString(), note, client_key: key.current };
    body[type === "guest" ? "guest_doctor" : "doctor"] = Number(id);
    const r = await submit.run(body);
    if (r) onDone();
  };
  return (
    <Modal title="Doctor visit" onClose={() => !submit.busy && onClose()}>
      <label style={labelStyle}>Doctor *</label>
      <select value={pick} onChange={(e) => setPick(e.target.value)} style={inputStyle}>
        <option value="">— choose —</option>
        {doctors.map((d) => <option key={`${d.type}:${d.id}`} value={`${d.type}:${d.id}`}>{d.name}{d.is_treating ? " (treating)" : ""}</option>)}
      </select>
      {loadErr && <p role="alert" style={{ color: "#B91C1C", fontSize: 12 }}>{loadErr}</p>}
      <label style={labelStyle}>Visited at</label>
      <input type="datetime-local" value={when} max={toLocalInput()} onChange={(e) => setWhen(e.target.value)} style={inputStyle} />
      <label style={labelStyle}>Note (optional)</label>
      <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} style={inputStyle} />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!pick || submit.busy} onClick={save} style={bigBtn(B, "#fff", { opacity: pick ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Save visit"}</button>
      </div>
    </Modal>
  );
}

function ServiceModal({ consultationId, onClose, onDone }) {
  const [list, setList] = useState([]);
  const [svc, setSvc] = useState("");
  const [qty, setQty] = useState("1");
  const [loadErr, setLoadErr] = useState("");
  const key = useRef(newKey());
  const submit = useSafeSubmit((p) => addNursingService(p));
  useEffect(() => { getNursingServices(consultationId).then((d) => setList(d.results ?? [])).catch((e) => setLoadErr(e.message)); }, [consultationId]);
  const save = async () => {
    const r = await submit.run({ consultation: consultationId, service: Number(svc), quantity: qty, client_key: key.current });
    if (r) onDone();
  };
  const ok = svc && Number(qty) > 0;
  return (
    <Modal title="Nursing service" onClose={() => !submit.busy && onClose()}>
      <label style={labelStyle}>Service *</label>
      <select value={svc} onChange={(e) => setSvc(e.target.value)} style={inputStyle}>
        <option value="">— choose —</option>
        {list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {loadErr && <p role="alert" style={{ color: "#B91C1C", fontSize: 12 }}>{loadErr}</p>}
      {!loadErr && list.length === 0 && <p style={{ fontSize: 12, color: "#64748B" }}>No extra nursing services are set up for this branch.</p>}
      <label style={labelStyle}>Quantity</label>
      <input type="number" min="0.01" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} style={inputStyle} />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!ok || submit.busy} onClick={save} style={bigBtn(B, "#fff", { opacity: ok ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Add service"}</button>
      </div>
    </Modal>
  );
}

// One small dialog for "undo" and "adjust" — both need a reason.
function ReasonModal({ title, intro, withQuantity, initialQuantity, action, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [qty, setQty] = useState(initialQuantity ?? "1");
  const submit = useSafeSubmit((p) => action(p));
  const ok = reason.trim() && (!withQuantity || Number(qty) > 0);
  const save = async () => { const r = await submit.run({ reason: reason.trim(), quantity: qty }); if (r) onDone(); };
  return (
    <Modal title={title} onClose={() => !submit.busy && onClose()} width={420}>
      {intro && <p style={{ fontSize: 13, color: "#64748B", margin: "0 0 6px" }}>{intro}</p>}
      {withQuantity && (
        <>
          <label style={labelStyle}>Days (e.g. 0.5 for half a day) *</label>
          <input type="number" min="0.01" max="5" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} style={inputStyle} />
        </>
      )}
      <label style={labelStyle}>Reason *</label>
      <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} style={inputStyle} />
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button disabled={!ok || submit.busy} onClick={save} style={bigBtn(B, "#fff", { opacity: ok ? 1 : 0.6 })}>{submit.busy ? "Saving…" : "Save"}</button>
      </div>
    </Modal>
  );
}

const Card = ({ voided, children }) => (
  <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 12, opacity: voided ? 0.55 : 1 }}>{children}</div>
);
const Tag = ({ color = "#475569", bg = "#F1F5F9", children }) => (
  <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 20, color, background: bg, marginRight: 6 }}>{children}</span>
);

export default function ServiceChargesPanel({ consultationId, stayId, open, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);      // {type: visit|service|void|adjust, entry?}

  const load = useCallback(async () => {
    try { setData(await getNurseStayCharges(stayId)); setError(""); } catch (e) { setError(e.message); }
  }, [stayId]);
  useEffect(() => { load(); }, [load]);
  const done = () => { setDialog(null); load(); onChanged && onChanged(); };

  const confirm = async (entry) => { try { await confirmDailyLine(entry.entry_id); load(); } catch (e) { setError(e.message); } };

  if (error && !data) return <div role="alert" style={{ color: "#B91C1C", padding: 16 }}>{error} <button onClick={load} style={bigBtn(B)}>Retry</button></div>;
  if (!data) return <p style={{ textAlign: "center", color: "#94A3B8", padding: 24 }}>Loading…</p>;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <p style={{ margin: 0, fontSize: 12, color: "#64748B" }}>
        Doctor visits and nursing care are recorded here and added to the patient's account. They are billed at discharge.
      </p>
      {open && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => setDialog({ type: "visit" })} style={bigBtn("#E0F2FE", "#0369A1")}>+ Doctor visit</button>
          <button onClick={() => setDialog({ type: "service" })} style={bigBtn("#E0F2FE", "#0369A1")}>+ Nursing service</button>
        </div>
      )}
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13, margin: 0 }}>{error}</p>}

      <div style={{ fontSize: 12, fontWeight: 700, color: "#94A3B8" }}>DOCTOR VISITS</div>
      {data.doctor_visits.length === 0 && <p style={{ margin: 0, color: "#64748B", fontSize: 13 }}>No doctor visits recorded.</p>}
      {data.doctor_visits.map((v) => (
        <Card key={`v${v.entry_id}`} voided={v.voided}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 700 }}>{v.doctor_name}</div>
              <div style={{ fontSize: 12, color: "#64748B" }}>{fmtDateTime(v.visited_at)} · recorded by {v.recorded_by_name || "—"}</div>
              {v.note && <div style={{ fontSize: 13, marginTop: 4 }}>{v.note}</div>}
            </div>
            <div>
              {v.voided && <Tag color="#B91C1C" bg="#FEE2E2">Undone</Tag>}
              {v.locked && <Tag>On bill</Tag>}
              {v.can_void && <button onClick={() => setDialog({ type: "void", kind: "visit", entry: v })} style={bigBtn("#fff", "#B91C1C", { border: "1px solid #FECACA", minHeight: 38 })}>Undo</button>}
            </div>
          </div>
          {v.voided && <div style={{ fontSize: 12, color: "#B91C1C", marginTop: 4 }}>Reason: {v.void_reason} ({v.voided_by_name})</div>}
        </Card>
      ))}

      <div style={{ fontSize: 12, fontWeight: 700, color: "#94A3B8", marginTop: 6 }}>NURSING CARE & SERVICES</div>
      {data.nursing.length === 0 && <p style={{ margin: 0, color: "#64748B", fontSize: 13 }}>Nothing recorded yet.</p>}
      {data.nursing.map((n) => (
        <Card key={`n${n.entry_id}`} voided={n.voided}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 700 }}>{n.description}{Number(n.quantity) !== 1 ? ` × ${n.quantity}` : ""}</div>
              <div style={{ fontSize: 12, color: "#64748B" }}>{n.service_date}{n.auto_generated ? " · added automatically" : ` · by ${n.recorded_by_name || "—"}`}</div>
              <div style={{ marginTop: 4 }}>
                {n.auto_generated && !n.voided && (n.confirmed ? <Tag color="#15803D" bg="#DCFCE7">Confirmed</Tag> : <Tag color="#B45309" bg="#FEF3C7">Please confirm</Tag>)}
                {n.adjusted && <Tag>Adjusted</Tag>}
                {n.voided && <Tag color="#B91C1C" bg="#FEE2E2">Undone</Tag>}
                {n.locked && <Tag>On bill</Tag>}
              </div>
              {n.adjusted && n.adjust_reason && <div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>Adjusted: {n.adjust_reason}</div>}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-start" }}>
              {n.can_confirm && <button onClick={() => confirm(n)} style={bigBtn("#16A34A", "#fff", { minHeight: 38 })}>Confirm</button>}
              {n.can_adjust && <button onClick={() => setDialog({ type: "adjust", entry: n })} style={bigBtn("#fff", "#0369A1", { border: "1px solid #BAE6FD", minHeight: 38 })}>Adjust</button>}
              {n.can_void && <button onClick={() => setDialog({ type: "void", kind: "nursing", entry: n })} style={bigBtn("#fff", "#B91C1C", { border: "1px solid #FECACA", minHeight: 38 })}>Undo</button>}
            </div>
          </div>
          {n.voided && <div style={{ fontSize: 12, color: "#B91C1C", marginTop: 4 }}>Reason: {n.void_reason} ({n.voided_by_name})</div>}
        </Card>
      ))}

      {dialog?.type === "visit" && <VisitModal consultationId={consultationId} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.type === "service" && <ServiceModal consultationId={consultationId} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.type === "adjust" && (
        <ReasonModal title="Adjust daily nursing care" intro={`Day ${dialog.entry.service_date}. Change the number of days charged.`} withQuantity
          initialQuantity={dialog.entry.quantity} action={(p) => adjustDailyLine(dialog.entry.entry_id, p)} onClose={() => setDialog(null)} onDone={done} />
      )}
      {dialog?.type === "void" && (
        <ReasonModal title="Undo this entry" intro="The entry stays on record, marked as undone, and is not billed."
          action={(p) => voidNurseEntry(dialog.kind, dialog.entry.entry_id, p.reason)} onClose={() => setDialog(null)} onDone={done} />
      )}
    </div>
  );
}
