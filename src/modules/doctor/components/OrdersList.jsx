// src/modules/doctor/components/OrdersList.jsx — active/stopped orders with stop + acknowledge actions
import { useState } from "react";
import { acknowledgeOrder, getOrderExecutionHistory, overrideOrderAllergy, stopOrder, updateAssociatedItems } from "../../../api/clinicalApi";
import { AllergyWarningList } from "../../../components/clinical/SafetyFields";
import AssociatedItemsEditor from "./AssociatedItemsEditor";
import { Chip, Modal, OutOfStockBadge, bigBtn, fmtDateTime, inputStyle, labelStyle } from "../../../components/clinical/ui";

export default function OrdersList({ orders, onChanged, readOnly = false }) {
  const [overriding, setOverriding] = useState(null);
  const [ovReason, setOvReason] = useState("");
  const [stopping, setStopping] = useState(null);
  const [reason, setReason] = useState("");
  const [editingAssoc, setEditingAssoc] = useState(null);
  const [assocDraft, setAssocDraft] = useState([]);
  const [historyOrder, setHistoryOrder] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const openEditAssoc = (o) => {
    setEditingAssoc(o);
    setAssocDraft((o.associated_items ?? []).map((a) => ({
      kind: a.kind,
      ...(a.kind === "MEDICINE" ? { medicine: a.medicine_id, medicine_name: a.medicine_name, medicine_strength: a.medicine_strength } : { supply_item: a.supply_item_id, supply_item_name: a.supply_item_name }),
      ordered_quantity: a.ordered_quantity,
      instructions: a.instructions || "",
      allergy_matches: a.allergy_matches || [],
      allergy_override_reason: a.allergy_override_reason || "",
      out_of_stock: !!a.out_of_stock,
    })));
    setError("");
  };

  const doSaveAssoc = async () => {
    setBusy("assoc"); setError("");
    try {
      await updateAssociatedItems(editingAssoc.order_id, assocDraft.map((a) => ({
        kind: a.kind,
        ...(a.kind === "MEDICINE" ? { medicine: a.medicine } : { supply_item: a.supply_item }),
        ordered_quantity: Number(a.ordered_quantity),
        instructions: a.instructions || "",
        ...(a.allergy_override_reason ? { allergy_override_reason: a.allergy_override_reason.trim() } : {}),
      })));
      setEditingAssoc(null);
      onChanged?.();
    } catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  const openHistory = async (o) => {
    setHistoryOrder(o);
    setHistoryData(null);
    setError("");
    try {
      const d = await getOrderExecutionHistory(o.order_id);
      setHistoryData(d);
    } catch (e) { setError(e.message); }
  };

  const doStop = async () => {
    setBusy("stop"); setError("");
    try { await stopOrder(stopping.order_id, reason); setStopping(null); setReason(""); onChanged?.(); }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };
  const doOverride = async () => {
    setBusy("ov"); setError("");
    try { await overrideOrderAllergy(overriding.order_id, ovReason.trim()); setOverriding(null); setOvReason(""); onChanged?.(); }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };
  const ack = async (o) => {
    setBusy(`ack${o.order_id}`); setError("");
    try { await acknowledgeOrder(o.order_id); onChanged?.(); }
    catch (e) { setError(e.message); }
    finally { setBusy(""); }
  };

  const needAck = orders.filter((o) => o.needs_acknowledgement);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13, margin: 0 }}>{error}</p>}
      {needAck.length > 0 && (
        <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 8, padding: 12, fontSize: 13, color: "#1D4ED8" }}>
          <strong>{needAck.length} nurse-added procedure{needAck.length > 1 ? "s" : ""} need your acknowledgement.</strong> Billing is not held up by this.
        </div>
      )}
      {orders.length === 0 && <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 13, padding: 16 }}>No orders yet</p>}
      {orders.map((o) => (
        <div key={o.order_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14, opacity: o.status === "STOPPED" ? 0.7 : 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{o.title}{o.dose_quantity ? ` — ${Number(o.dose_quantity)}` : ""}</div>
              <div style={{ fontSize: 12, color: "#64748B", marginTop: 3 }}>
                {o.kind} · {o.frequency_display}{o.route ? ` · ${o.route}` : ""}{o.prn_reason ? ` · PRN: ${o.prn_reason}` : ""} · {o.ordered_by_name} · {fmtDateTime(o.created_at)}
              </div>
              {o.details && <div style={{ fontSize: 12, color: "#475569", marginTop: 3 }}>{o.details}</div>}
              {o.status === "STOPPED" && <div style={{ fontSize: 12, color: "#64748B", marginTop: 3 }}>Stopped {fmtDateTime(o.stop_at)}{o.stop_reason ? ` — ${o.stop_reason}` : ""}</div>}
              {o.kind === "PROCEDURE" && (o.associated_items?.length > 0) && (
                <div style={{ marginTop: 8, padding: "6px 10px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 6, fontSize: 12 }}>
                  <div style={{ fontWeight: 700, color: "#475569", marginBottom: 4 }}>Associated items</div>
                  {o.associated_items.map((a) => (
                    <div key={a.assoc_id} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", padding: "2px 0" }}>
                      <span style={{ fontWeight: 600, color: a.kind === "MEDICINE" ? "#1D4ED8" : "#0369A1" }}>{a.kind === "MEDICINE" ? "Med" : "Supply"}:</span>
                      <span>{a.kind === "MEDICINE" ? `${a.medicine_name}${a.medicine_strength ? ` ${a.medicine_strength}` : ""}` : a.supply_item_name}</span>
                      <span style={{ color: "#64748B" }}>× {a.ordered_quantity}</span>
                      {a.instructions && <span style={{ color: "#64748B" }}>· {a.instructions}</span>}
                      {a.out_of_stock && <OutOfStockBadge />}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <Chip state={o.status} />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
            {o.out_of_stock && o.status === "ACTIVE" && <OutOfStockBadge />}
            {o.is_controlled && <Chip state="HELD" style={{ background: "#EDE9FE", color: "#5B21B6" }}>Controlled — witness needed</Chip>}
            {o.status === "ACTIVE" && o.allergy_blocked && <Chip state="MISSED">⛔ Allergy match — nurse is blocked</Chip>}
            {o.status === "ACTIVE" && o.allergy_overridden && <Chip state="HELD">Allergy override: {o.allergy_override_by_name}</Chip>}
            {!readOnly && o.status === "ACTIVE" && o.allergy_blocked && (
              <button onClick={() => { setOverriding(o); setError(""); }} style={bigBtn("#B91C1C", "#fff", { minHeight: 36, padding: "6px 14px" })}>Override allergy…</button>
            )}
            {o.is_nurse_added && <Chip state="HELD" style={{ background: "#E0F2FE", color: "#0369A1" }}>{o.needs_acknowledgement ? "Nurse-added — needs acknowledgement" : `Nurse-added · acknowledged by ${o.acknowledged_by_name}`}</Chip>}
            {!readOnly && o.needs_acknowledgement && (
              <button disabled={busy === `ack${o.order_id}`} onClick={() => ack(o)} style={bigBtn("#1D4ED8", "#fff", { minHeight: 36, padding: "6px 14px" })}>Acknowledge</button>
            )}
            <button onClick={() => openHistory(o)} style={bigBtn("#fff", "#334155", { minHeight: 36, padding: "6px 12px", border: "1px solid #CBD5E1" })}>Execution history</button>
            {!readOnly && o.status === "ACTIVE" && o.kind === "PROCEDURE" && (
              <button onClick={() => openEditAssoc(o)} style={bigBtn("#fff", "#0369A1", { minHeight: 36, padding: "6px 12px", border: "1px solid #BAE6FD" })}>Edit items</button>
            )}
            {!readOnly && o.status === "ACTIVE" && (
              <button onClick={() => { setStopping(o); setError(""); }} style={bigBtn("#fff", "#DC2626", { minHeight: 36, padding: "6px 14px", border: "1px solid #FCA5A5", marginLeft: "auto" })}>Stop order</button>
            )}
          </div>
        </div>
      ))}
      {overriding && (
        <Modal title={`Allergy override — ${overriding.title}`} onClose={() => busy !== "ov" && setOverriding(null)} width={420}>
          <AllergyWarningList warnings={overriding.allergy_matches} />
          <label style={labelStyle}>Reason *</label>
          <textarea rows={3} value={ovReason} onChange={(e) => setOvReason(e.target.value)} style={inputStyle} autoFocus />
          <p style={{ fontSize: 11, color: "#64748B", margin: "4px 0 0" }}>The nurse will see this reason and must confirm before each dose. It is recorded in the audit log.</p>
          {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
            <button onClick={() => setOverriding(null)} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
            <button disabled={!ovReason.trim() || busy === "ov"} onClick={doOverride} style={bigBtn("#B91C1C", "#fff", { opacity: ovReason.trim() ? 1 : 0.6 })}>{busy === "ov" ? "Saving…" : "Record override"}</button>
          </div>
        </Modal>
      )}
      {stopping && (
        <Modal title={`Stop — ${stopping.title}`} onClose={() => busy !== "stop" && setStopping(null)} width={400}>
          <p style={{ fontSize: 13, color: "#64748B", margin: 0 }}>Future tasks are cancelled. Any dose already due stays on the nurse's list until she records it.</p>
          <label style={labelStyle}>Reason (optional)</label>
          <input value={reason} onChange={(e) => setReason(e.target.value)} style={inputStyle} autoFocus />
          {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
            <button onClick={() => setStopping(null)} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Keep</button>
            <button disabled={busy === "stop"} onClick={doStop} style={bigBtn("#DC2626")}>{busy === "stop" ? "Stopping…" : "Stop order"}</button>
          </div>
        </Modal>
      )}
      {editingAssoc && (
        <Modal title={`Associated items — ${editingAssoc.title}`} onClose={() => busy !== "assoc" && setEditingAssoc(null)} width={560}>
          <AssociatedItemsEditor consultationId={editingAssoc.consultation_id} items={assocDraft} onChange={setAssocDraft} />
          {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 13, marginTop: 8 }}>{error}</p>}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
            <button onClick={() => setEditingAssoc(null)} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
            <button disabled={busy === "assoc"} onClick={doSaveAssoc} style={bigBtn("#16A34A", "#fff")}>{busy === "assoc" ? "Saving…" : "Save items"}</button>
          </div>
        </Modal>
      )}
      {historyOrder && (
        <Modal title={`Execution history — ${historyOrder.title}`} onClose={() => setHistoryOrder(null)} width={560}>
          {!historyData ? (
            <p style={{ color: "#94A3B8", fontSize: 13 }}>Loading execution history…</p>
          ) : (historyData.tasks ?? []).length === 0 ? (
            <p style={{ color: "#94A3B8", fontSize: 13 }}>No tasks scheduled yet.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {historyData.tasks.map((t) => (
                <div key={t.task_id} style={{ border: "1px solid #E2E8F0", borderRadius: 6, padding: 10, fontSize: 13 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>Due: {fmtDateTime(t.due_at)}</strong>
                    <Chip state={t.status} />
                  </div>
                  {(t.completions ?? []).length === 0 ? (
                    <div style={{ color: "#94A3B8", fontSize: 12, marginTop: 4 }}>Not executed yet</div>
                  ) : t.completions.map((c) => (
                    <div key={c.completion_id} style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid #F1F5F9", opacity: c.voided ? 0.6 : 1 }}>
                      <div>
                        <strong>{c.outcome}</strong> by {c.done_by_name} at {fmtDateTime(c.done_at)}
                        {c.voided && <span style={{ color: "#B91C1C", marginLeft: 6 }}>(Undone: {c.void_reason})</span>}
                      </div>
                      {c.note && <div style={{ color: "#475569", fontSize: 12 }}>{c.note}</div>}
                      {(c.consumed_medicines?.length > 0 || c.consumed_supplies?.length > 0) && (
                        <div style={{ marginTop: 4, fontSize: 12, color: "#334155" }}>
                          {c.consumed_medicines.map((m, i) => (
                            <div key={`m${i}`}>Med: {m.medicine_name} × {m.quantity}{m.batch_number ? ` (batch ${m.batch_number})` : ""}{m.voided ? " [voided]" : ""}</div>
                          ))}
                          {c.consumed_supplies.map((s, i) => (
                            <div key={`s${i}`}>Supply: {s.supply_item_name} × {s.quantity}{s.batch_number ? ` (batch ${s.batch_number})` : ""}{s.voided ? " [voided]" : ""}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
