// src/components/clinical/DoctorOrdersGuide.jsx
// "What the doctor ordered" — a plain-language to-do guide for the nurse, grouped by kind.
// Instructions come first (they are the doctor's own words), then medicines, procedures, vitals, lab.
// No prices anywhere (R7).
import { Chip, OutOfStockBadge, fmtDateTime, fmtTime } from "./ui";

const GROUPS = [
  ["INSTRUCTION", "Doctor's instructions", "📝"],
  ["MEDICINE", "Medicines", "💊"],
  ["PROCEDURE", "Procedures", "🩹"],
  ["VITALS", "Vitals", "🩺"],
  ["LAB", "Lab tests", "🧪"],
];

function OrderRow({ o, tasks }) {
  const mine = tasks.filter((t) => t.order_id === o.order_id);
  const next = mine.filter((t) => t.status === "PENDING").sort((a, b) => new Date(a.due_at) - new Date(b.due_at))[0];
  const last = mine.map((t) => t.completion).filter(Boolean).sort((a, b) => new Date(b.done_at) - new Date(a.done_at))[0];
  const active = o.status === "ACTIVE";
  const instruction = o.kind === "INSTRUCTION";

  return (
    <div style={{ background: "#fff", border: `1.5px solid ${o.allergy_blocked ? "#FCA5A5" : "#E2E8F0"}`, borderRadius: 8, padding: 14, opacity: active ? 1 : 0.65 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
        <div>
          {instruction
            ? <div style={{ fontSize: 16, fontWeight: 600, color: "#0F172A", whiteSpace: "pre-wrap" }}>{o.details}</div>
            : <div style={{ fontSize: 16, fontWeight: 700, color: "#0F172A" }}>{o.title}{o.dose_quantity ? ` — ${Number(o.dose_quantity)}` : ""}</div>}
          <div style={{ fontSize: 13, color: "#475569", marginTop: 3 }}>
            {[o.frequency_display, o.route, o.meal_timing && o.meal_timing.replace("_", " ").toLowerCase(), o.prn_reason && `for ${o.prn_reason.toLowerCase()}`,
              o.max_doses_per_day && `max ${o.max_doses_per_day}/day`].filter(Boolean).join(" · ")}
          </div>
          {!instruction && o.details && <div style={{ fontSize: 13, color: "#475569", marginTop: 3 }}>Doctor's note: {o.details}</div>}
        </div>
        <Chip state={o.status} />
      </div>

      {active && (
        <div style={{ marginTop: 8, fontSize: 13, color: "#334155", display: "flex", gap: 14, flexWrap: "wrap" }}>
          {o.is_prn
            ? <span><strong>Give when needed</strong> (PRN)</span>
            : next ? <span>Next: <strong>{fmtTime(next.due_at)}</strong> ({next.state === "OVERDUE" ? "overdue" : next.state === "DUE" ? "due now" : "upcoming"})</span>
            : !instruction && <span style={{ color: "#94A3B8" }}>No more doses scheduled</span>}
          {last && <span style={{ color: "#64748B" }}>Last: {last.outcome === "DONE" ? "done" : last.outcome.toLowerCase()} {fmtDateTime(last.done_at)} by {last.done_by_name}</span>}
        </div>
      )}

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        {o.is_controlled && <Chip state="HELD" style={{ background: "#EDE9FE", color: "#5B21B6" }}>🔒 Controlled — second nurse must co-sign</Chip>}
        {o.allergy_blocked && <Chip state="MISSED">⛔ Allergy match — do NOT give; tell the doctor</Chip>}
        {o.allergy_overridden && <Chip state="HELD">⚠ Doctor overrode an allergy warning</Chip>}
        {o.out_of_stock && active && <OutOfStockBadge />}
        {o.is_nurse_added && <Chip state="HELD" style={{ background: "#E0F2FE", color: "#0369A1" }}>{o.needs_acknowledgement ? "Nurse-added — awaiting doctor" : "Nurse-added — acknowledged"}</Chip>}
      </div>
      {o.allergy_overridden && o.allergy_override_reason && (
        <div style={{ marginTop: 8, padding: "8px 10px", background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, fontSize: 13, color: "#78350F" }}>
          Doctor's reason ({o.allergy_override_by_name}): “{o.allergy_override_reason}”
        </div>
      )}
      <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 8 }}>Ordered by {o.ordered_by_name} · {fmtDateTime(o.created_at)}{!active && o.stop_reason ? ` · stopped: ${o.stop_reason}` : ""}</div>
    </div>
  );
}

export default function DoctorOrdersGuide({ orders = [], tasks = [] }) {
  if (orders.length === 0) {
    return <p style={{ textAlign: "center", color: "#64748B", padding: 32, fontWeight: 600 }}>The doctor has not ordered anything yet.</p>;
  }
  const active = orders.filter((o) => o.status === "ACTIVE");
  const stopped = orders.filter((o) => o.status !== "ACTIVE");
  return (
    <div style={{ display: "grid", gap: 18 }}>
      {GROUPS.map(([kind, label, icon]) => {
        const rows = active.filter((o) => o.kind === kind);
        if (!rows.length) return null;
        return (
          <section key={kind}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#475569", letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 8 }}>
              {icon} {label} ({rows.length})
            </div>
            <div style={{ display: "grid", gap: 10 }}>{rows.map((o) => <OrderRow key={o.order_id} o={o} tasks={tasks} />)}</div>
          </section>
        );
      })}
      {active.length === 0 && <p style={{ textAlign: "center", color: "#64748B", fontWeight: 600 }}>No active orders right now.</p>}
      {stopped.length > 0 && (
        <details>
          <summary style={{ cursor: "pointer", fontSize: 13, color: "#64748B", fontWeight: 600 }}>Stopped orders ({stopped.length})</summary>
          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>{stopped.map((o) => <OrderRow key={o.order_id} o={o} tasks={tasks} />)}</div>
        </details>
      )}
    </div>
  );
}
