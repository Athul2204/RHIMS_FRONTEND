// src/components/clinical/NotesPanel.jsx — progress notes (doctor + nurse)
import { useState } from "react";
import { addNote } from "../../api/clinicalApi";
import useSafeSubmit from "./useSafeSubmit";
import { SaveStatus, fmtDateTime, inputStyle, bigBtn } from "./ui";

export default function NotesPanel({ consultationId, notes = [], onSaved, accent = "#0369A1" }) {
  const [text, setText] = useState("");
  const submit = useSafeSubmit((p) => addNote(p));

  const save = async () => {
    if (!text.trim()) return;
    const res = await submit.run({ consultation: consultationId, text: text.trim() });
    if (res) { setText(""); submit.reset(); onSaved?.(res); }
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div className="panel" style={{ padding: "12px 14px" }}>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a progress note…" style={inputStyle} />
        <div style={{ marginTop: 10 }}>
          <button disabled={submit.busy || !text.trim()} onClick={save}
            style={bigBtn(accent, "#fff", { opacity: submit.busy || !text.trim() ? 0.6 : 1 })}>
            {submit.busy ? "Saving…" : "Add note"}
          </button>
        </div>
        <SaveStatus {...submit} onRetry={save} />
      </div>
      {notes.length === 0 ? (
        <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 13 }}>No notes yet</p>
      ) : notes.map((n) => (
        <div key={n.note_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#64748B", marginBottom: 6 }}>
            <span><strong style={{ color: "#0F172A" }}>{n.author_name}</strong> · {n.author_role}</span>
            <span>{fmtDateTime(n.noted_at)}</span>
          </div>
          <div style={{ fontSize: 14, color: "#1E293B", whiteSpace: "pre-wrap" }}>{n.text}</div>
        </div>
      ))}
    </div>
  );
}
