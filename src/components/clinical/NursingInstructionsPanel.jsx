// src/components/clinical/NursingInstructionsPanel.jsx — Task 5: manual nursing instructions.
// Doctor: write, edit, close. Nurse: add entries (time + text) by hand. No timers, tasks or overdue alerts.
import { useState } from "react";
import {
  addInstruction, editInstruction, closeInstruction, addInstructionEntry,
} from "../../api/clinicalApi";
import useSafeSubmit from "./useSafeSubmit";
import { SaveStatus, fmtDateTime, inputStyle, bigBtn, toLocalInput, fromLocalInput } from "./ui";

const card = { background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14 };

function EntryForm({ instruction, onSaved }) {
  const [text, setText] = useState("");
  const [when, setWhen] = useState(toLocalInput());
  const submit = useSafeSubmit((p) => addInstructionEntry(instruction.instruction_id, p));
  const save = async () => {
    if (!text.trim()) return;
    const res = await submit.run({ text: text.trim(), noted_at: fromLocalInput(when), client_key: `ie-${instruction.instruction_id}-${Date.now()}` });
    if (res) { setText(""); setWhen(toLocalInput()); submit.reset(); onSaved?.(res); }
  };
  return (
    <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} style={{ ...inputStyle, width: 220 }} aria-label="Time done" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="What was done (e.g. BP 120/80)" style={{ ...inputStyle, flex: 1, minWidth: 200 }} />
        <button disabled={submit.busy || !text.trim()} onClick={save} style={bigBtn("#0369A1", "#fff", { opacity: submit.busy || !text.trim() ? 0.6 : 1 })}>
          {submit.busy ? "Saving…" : "Add entry"}
        </button>
      </div>
      <SaveStatus {...submit} onRetry={save} />
    </div>
  );
}

function InstructionCard({ ins, role, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(ins.text);
  const edit = useSafeSubmit((p) => editInstruction(ins.instruction_id, p.text));
  const close = useSafeSubmit(() => closeInstruction(ins.instruction_id));
  const closed = ins.status === "CLOSED";
  const doctorCanChange = role === "doctor" && !closed && !ins.read_only;

  const saveEdit = async () => {
    if (!text.trim()) return;
    const res = await edit.run({ text: text.trim() });
    if (res) { setEditing(false); edit.reset(); onChanged?.(); }
  };
  const doClose = async () => {
    if (!window.confirm("Close this instruction? The nurse will no longer be able to add entries.")) return;
    const res = await close.run({});
    if (res) onChanged?.();
  };

  return (
    <div style={{ ...card, opacity: closed || ins.read_only ? 0.85 : 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, color: "#64748B" }}>
        <span>{ins.created_by_name} · {fmtDateTime(ins.created_at)} · {ins.stay_number}{ins.copied_from ? " (carried over)" : ""}</span>
        <span style={{ fontWeight: 700, color: closed ? "#98A2B3" : "#067647" }}>
          {closed ? "Closed" : "Open"}{ins.read_only ? " · stay finished" : ""}
        </span>
      </div>

      {editing ? (
        <div style={{ marginTop: 8 }}>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} style={inputStyle} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button onClick={saveEdit} disabled={edit.busy} style={bigBtn("#16A34A")}>{edit.busy ? "Saving…" : "Save"}</button>
            <button onClick={() => { setEditing(false); setText(ins.text); }} style={bigBtn("#fff", "#475569", { border: "1px solid #E2E8F0" })}>Cancel</button>
          </div>
          <SaveStatus {...edit} onRetry={saveEdit} />
        </div>
      ) : (
        <div style={{ fontSize: 15, fontWeight: 600, color: "#0F172A", margin: "8px 0", whiteSpace: "pre-wrap" }}>{ins.text}</div>
      )}

      {doctorCanChange && !editing && (
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setEditing(true)} style={bigBtn("#fff", "#16A34A", { border: "1px solid #16A34A55" })}>Edit</button>
          <button onClick={doClose} disabled={close.busy} style={bigBtn("#fff", "#B42318", { border: "1px solid #B4231855" })}>Close</button>
        </div>
      )}
      {close.error && <SaveStatus {...close} onRetry={doClose} />}

      <div style={{ marginTop: 10, borderTop: "1px solid #F1F5F9", paddingTop: 8 }}>
        {ins.entries.length === 0
          ? <p style={{ fontSize: 12, color: "#94A3B8", margin: 0 }}>No entries yet</p>
          : ins.entries.map((e) => (
            <div key={e.entry_id} style={{ display: "flex", gap: 10, fontSize: 13, padding: "4px 0" }}>
              <span style={{ color: "#64748B", minWidth: 110 }}>{fmtDateTime(e.noted_at)}</span>
              <span style={{ flex: 1, whiteSpace: "pre-wrap" }}>{e.text}</span>
              <span style={{ color: "#94A3B8", fontSize: 11 }}>{e.recorded_by_name}</span>
            </div>
          ))}
        {role === "nurse" && ins.can_add_entries && <EntryForm instruction={ins} onSaved={onChanged} />}
      </div>
    </div>
  );
}

export default function NursingInstructionsPanel({ stayId, instructions = [], role = "nurse", stayActive = true, onChanged }) {
  const [text, setText] = useState("");
  const add = useSafeSubmit((p) => addInstruction(stayId, p.text));
  const save = async () => {
    if (!text.trim()) return;
    const res = await add.run({ text: text.trim() });
    if (res) { setText(""); add.reset(); onChanged?.(); }
  };
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {role === "doctor" && stayActive && (
        <div className="panel" style={{ padding: "12px 14px" }}>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write an instruction for the nurse, e.g. Check BP every 2 hours" style={inputStyle} />
          <div style={{ marginTop: 10 }}>
            <button disabled={add.busy || !text.trim()} onClick={save} style={bigBtn("#16A34A", "#fff", { opacity: add.busy || !text.trim() ? 0.6 : 1 })}>
              {add.busy ? "Saving…" : "Add instruction"}
            </button>
          </div>
          <SaveStatus {...add} onRetry={save} />
        </div>
      )}
      <p style={{ fontSize: 12, color: "#64748B", margin: 0 }}>
        Instructions are reminders written by the doctor. The nurse records what was done by hand; nothing is scheduled and nothing is flagged overdue.
      </p>
      {instructions.length === 0
        ? <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 13 }}>No instructions</p>
        : instructions.map((i) => <InstructionCard key={i.instruction_id} ins={i} role={role} onChanged={onChanged} />)}
    </div>
  );
}
