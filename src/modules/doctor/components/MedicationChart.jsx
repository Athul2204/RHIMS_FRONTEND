// src/modules/doctor/components/MedicationChart.jsx — dose grid: one row per medicine order, one chip per dose with its status
import { Chip, STATE_STYLE, fmtDateTime, fmtTime } from "../../../components/clinical/ui";

const dayKey = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

export default function MedicationChart({ orders, tasks }) {
  const meds = orders.filter((o) => o.kind === "MEDICINE");
  if (meds.length === 0) return <p style={{ textAlign: "center", color: "#94A3B8", fontSize: 13, padding: 24 }}>No medicine orders yet</p>;
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {meds.map((o) => {
        const mine = tasks.filter((t) => t.order_id === o.order_id);
        const days = [...new Set(mine.map((t) => dayKey(t.due_at)))];
        return (
          <div key={o.order_id} style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <strong style={{ fontSize: 14 }}>{o.title} — {Number(o.dose_quantity)} · {o.route} · {o.frequency_display}</strong>
              <Chip state={o.status} />
            </div>
            {o.is_prn && <p style={{ fontSize: 12, color: "#64748B", margin: "6px 0 0" }}>PRN order — doses appear below as the nurse gives them.</p>}
            {days.length === 0 && !o.is_prn && <p style={{ fontSize: 12, color: "#94A3B8", margin: "6px 0 0" }}>No doses in the last/next 24 hours.</p>}
            {days.map((d) => (
              <div key={d} style={{ marginTop: 8 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", marginBottom: 4 }}>{d}</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {mine.filter((t) => dayKey(t.due_at) === d).map((t) => {
                    const st = STATE_STYLE[t.state] ?? STATE_STYLE.PENDING;
                    const c = t.completion;
                    return (
                      <div key={t.task_id} title={c ? `${c.outcome} by ${c.done_by_name} at ${fmtDateTime(c.done_at)}${c.note ? " — " + c.note : ""}` : st.label}
                        style={{ minWidth: 76, padding: "6px 10px", borderRadius: 8, background: st.bg, color: st.color, fontSize: 12, textAlign: "center" }}>
                        <div style={{ fontWeight: 800 }}>{fmtTime(t.due_at)}</div>
                        <div style={{ fontSize: 10, fontWeight: 700 }}>{st.label}</div>
                        {c && <div style={{ fontSize: 10, opacity: 0.85 }}>{c.done_by_name.split(" ")[0]}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
