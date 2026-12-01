// src/modules/doctor/components/StayActions.jsx
// Stage 1 — "Put under Observation" / "Admit Patient" / "Admit as In-Patient"
// controls for the consultation page. Self-contained: it looks up the
// consultation's active stay itself, so ConsultationsPage only needs to
// render <StayActions /> and reload when onChanged fires.
import { useCallback, useEffect, useState } from "react";
import {
  getStays, observeConsultation, admitConsultation, convertStayToIP,
} from "../api/doctorApi";

const G = "#16A34A";
const BORDER = "#E2E8F0";
const MUTED = "#64748B";

const CLOSED = ["COMPLETED", "CANCELLED"];

const ACTIONS = {
  observe: {
    title: "Put under Observation",
    help: "The patient stays under observation on this same consultation and bill.",
    confirm: "Start Observation",
    run: (cid, stay, body) => observeConsultation(cid, body),
  },
  admit: {
    title: "Admit Patient",
    help: "The patient is admitted as an in-patient on this same consultation and bill.",
    confirm: "Admit Patient",
    run: (cid, stay, body) => admitConsultation(cid, body),
  },
  convert: {
    title: "Admit as In-Patient",
    help: "Converts the current observation into an in-patient stay. The stay history is kept.",
    confirm: "Convert to In-Patient",
    run: (cid, stay, body) => convertStayToIP(stay.stay_id, body),
  },
};

const btn = (primary) => ({
  padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer",
  border: primary ? "none" : `1.5px solid ${G}40`,
  background: primary ? G : `${G}08`, color: primary ? "#fff" : G,
});

export function StayBadge({ stay }) {
  if (!stay) return null;
  const obs = stay.stay_type === "OBSERVATION";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px",
      borderRadius: 20, fontSize: 11, fontWeight: 700,
      background: obs ? "#FEF3C7" : "#DBEAFE", color: obs ? "#B45309" : "#1D4ED8" }}>
      {stay.stay_number}{stay.room_bed ? ` · ${stay.room_bed}` : ""}
    </span>
  );
}

export default function StayActions({ consultationId, consultationStatus, onChanged }) {
  const [stay, setStay] = useState(null);
  const [mode, setMode] = useState(null);       // "observe" | "admit" | "convert" | null
  const [reason, setReason] = useState("");
  const [roomBed, setRoomBed] = useState("");
  const [instructions, setInstructions] = useState("");     // Task 5: one per line
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadStay = useCallback(async () => {
    try {
      const res = await getStays({ consultation: consultationId, status: "ACTIVE", per_page: 1 });
      setStay((res?.results ?? [])[0] ?? null);
    } catch {
      setStay(null);
    }
  }, [consultationId]);

  useEffect(() => { loadStay(); }, [loadStay, consultationStatus]);

  const open = (m) => {
    setMode(m); setError(""); setReason(""); setInstructions("");
    setRoomBed(m === "convert" ? (stay?.room_bed ?? "") : "");
  };

  const submit = async () => {
    if (busy) return;                                   // no double submit
    if (mode !== "convert" && !reason.trim()) { setError("Please enter a reason."); return; }
    setBusy(true); setError("");
    try {
      const lines = instructions.split("\n").map((l) => l.trim()).filter(Boolean);
      const body = { reason: reason.trim(), room_bed: roomBed.trim(), ...(mode !== "convert" && lines.length ? { instructions: lines } : {}) };
      await ACTIONS[mode].run(consultationId, stay, body);
      setMode(null);
      await loadStay();
      onChanged?.();
    } catch (e) {
      setError(e.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const canStart = !stay && !CLOSED.includes(consultationStatus)
    && !["UNDER_OBSERVATION", "ADMITTED"].includes(consultationStatus);

  return (
    <>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <StayBadge stay={stay} />
        {canStart && (
          <>
            <button style={btn(false)} onClick={() => open("observe")}>Put under Observation</button>
            <button style={btn(false)} onClick={() => open("admit")}>Admit Patient</button>
          </>
        )}
        {stay?.stay_type === "OBSERVATION" && (
          <button style={btn(false)} onClick={() => open("convert")}>Admit as In-Patient</button>
        )}
      </div>

      {mode && (
        <div role="dialog" aria-modal="true"
          style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: 1000,
            display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
          onClick={() => !busy && setMode(null)}>
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: "#fff", borderRadius: 8, padding: 24, width: "100%", maxWidth: 440,
              boxShadow: "0 20px 50px rgba(0,0,0,0.2)" }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0F172A" }}>{ACTIONS[mode].title}</h3>
            <p style={{ fontSize: 12, color: MUTED, margin: "6px 0 16px" }}>{ACTIONS[mode].help}</p>

            <label style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>
              Reason{mode === "convert" ? " (optional)" : " *"}
            </label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} autoFocus
              style={{ width: "100%", boxSizing: "border-box", marginTop: 4, padding: 10, borderRadius: 8,
                border: `1px solid ${BORDER}`, fontSize: 13, fontFamily: "inherit", resize: "vertical" }} />

            <label style={{ fontSize: 12, fontWeight: 600, color: "#334155", display: "block", marginTop: 12 }}>
              Room / bed (optional)
            </label>
            <input value={roomBed} maxLength={100} onChange={(e) => setRoomBed(e.target.value)}
              style={{ width: "100%", boxSizing: "border-box", marginTop: 4, padding: 10, borderRadius: 8,
                border: `1px solid ${BORDER}`, fontSize: 13 }} />

            {mode !== "convert" && (
              <>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#334155", display: "block", marginTop: 12 }}>
                  Nursing instructions (optional, one per line)
                </label>
                <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={3}
                  placeholder="Check BP every 2 hours"
                  style={{ width: "100%", boxSizing: "border-box", marginTop: 4, padding: 10, borderRadius: 8,
                    border: `1px solid ${BORDER}`, fontSize: 13, fontFamily: "inherit", resize: "vertical" }} />
              </>
            )}

            {error && <p role="alert" style={{ color: "#DC2626", fontSize: 12, margin: "12px 0 0" }}>{error}</p>}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button style={{ ...btn(false), border: `1px solid ${BORDER}`, background: "#fff", color: MUTED }}
                disabled={busy} onClick={() => setMode(null)}>Cancel</button>
              <button style={{ ...btn(true), opacity: busy ? 0.7 : 1 }} disabled={busy} onClick={submit}>
                {busy ? "Saving…" : ACTIONS[mode].confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
