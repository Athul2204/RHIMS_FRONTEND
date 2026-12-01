// src/components/clinical/ContainersCard.jsx — Stage 4 (D52): bottles / tubes opened for THIS patient.
// The first dose from a bottle bills the whole bottle; later doses cost nothing more. When the bottle is empty the nurse
// taps "Finished"; the next dose then opens (and bills) a new one. No prices are shown.
import { useCallback, useEffect, useState } from "react";
import { finishContainer, getContainers } from "../../api/clinicalApi";
import useSafeSubmit from "./useSafeSubmit";
import { Modal, SaveStatus, bigBtn, fmtDateTime } from "./ui";

function FinishModal({ container, onClose, onDone }) {
  const submit = useSafeSubmit(() => finishContainer(container.container_id));
  const save = async () => { const r = await submit.run({}); if (r) onDone(); };
  return (
    <Modal title="Mark as finished" onClose={() => !submit.busy && onClose()} width={400}>
      <p style={{ fontSize: 13, color: "#475569", margin: 0 }}>
        <b>{container.medicine_name}</b> — use this only when the bottle/tube is empty. The next dose will open a new one and it will be charged again.
      </p>
      <SaveStatus {...submit} onRetry={save} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={onClose} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Not yet</button>
        <button onClick={save} disabled={submit.busy} style={bigBtn("#0EA5E9")}>{submit.busy ? "Saving…" : "Yes, it is finished"}</button>
      </div>
    </Modal>
  );
}

export default function ContainersCard({ consultationId, refreshKey = 0, onChanged }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(null);

  const load = useCallback(async () => {
    try { setRows(((await getContainers(consultationId)).results ?? []).filter((c) => c.status === "OPEN")); setError(""); }
    catch (e) { setError(e.message); }
  }, [consultationId]);
  useEffect(() => { load(); }, [load, refreshKey]);

  if (!error && rows.length === 0) return null;
  return (
    <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14, marginBottom: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: "#94A3B8", marginBottom: 8 }}>OPEN BOTTLES / TUBES FOR THIS PATIENT</div>
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 12, margin: 0 }}>{error}</p>}
      {rows.map((c) => (
        <div key={c.container_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: "1px solid #F1F5F9" }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{c.medicine_name}</div>
            <div style={{ fontSize: 12, color: "#64748B" }}>Opened {fmtDateTime(c.opened_at)}</div>
          </div>
          <button onClick={() => setTarget(c)} style={bigBtn("#E0F2FE", "#0369A1", { minHeight: 38 })}>Finished</button>
        </div>
      ))}
      {target && <FinishModal container={target} onClose={() => setTarget(null)} onDone={() => { setTarget(null); load(); onChanged?.(); }} />}
    </div>
  );
}
