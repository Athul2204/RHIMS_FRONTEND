// src/modules/doctor/components/GiveNowOrders.jsx
// Stage 2 — "Give now / treatment orders" for an OP consultation (no stay required).
// Small, collapsible, self-contained: ConsultationsPage only renders <GiveNowOrders />.
import { useCallback, useEffect, useState } from "react";
import { getChart } from "../../../api/clinicalApi";
import OrderForm from "./OrderForm";
import OrdersList from "./OrdersList";
import { Chip, fmtTime } from "../../../components/clinical/ui";

const G = "#16A34A";
const CLOSED = ["COMPLETED", "CANCELLED"];

export default function GiveNowOrders({ consultationId, consultationStatus }) {
  const [chart, setChart] = useState(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const closed = CLOSED.includes(consultationStatus);

  const load = useCallback(async () => {
    try { setChart(await getChart(consultationId)); setError(""); }
    catch (e) { setError(e.message); }
  }, [consultationId]);
  useEffect(() => { load(); }, [load, consultationStatus]);

  const orders = chart?.orders ?? [];
  if (closed && orders.length === 0) return null;

  const latest = (orderId) => {
    const t = (chart?.tasks ?? []).filter((x) => x.order_id === orderId);
    return t.find((x) => x.status === "PENDING") ?? t[t.length - 1];
  };

  return (
    <div style={{ background: "#fff", borderRadius: 8, border: "1px solid #EEF2F7", padding: "16px 20px", marginBottom: 16, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px" }}>
          Give now / treatment orders
        </span>
        {!closed && (
          <button onClick={() => setAdding((v) => !v)}
            style={{ padding: "7px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", border: `1.5px solid ${G}40`, background: `${G}08`, color: G }}>
            {adding ? "Close" : "+ Add order"}
          </button>
        )}
      </div>

      {error && <p role="alert" style={{ color: "#B91C1C", fontSize: 12, margin: "8px 0 0" }}>{error}</p>}

      {adding && !closed && (
        <div style={{ marginTop: 12 }}>
          <OrderForm consultationId={consultationId} kinds={["MEDICINE", "PROCEDURE", "INSTRUCTION"]} compact
            onCreated={() => { load(); }} />
        </div>
      )}

      {orders.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {orders.filter((o) => o.status === "ACTIVE").map((o) => {
            const t = latest(o.order_id);
            const c = t?.completion;
            return (
              <div key={o.order_id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderTop: "1px solid #F1F5F9", fontSize: 13, flexWrap: "wrap" }}>
                <span><strong>{o.title}</strong>{o.dose_quantity ? ` — ${Number(o.dose_quantity)}` : ""} <span style={{ color: "#94A3B8" }}>· {o.frequency_display}</span></span>
                <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {t && <Chip state={t.state} />}
                  {c && <span style={{ fontSize: 11, color: "#64748B" }}>{c.done_by_name} · {fmtTime(c.done_at)}</span>}
                </span>
              </div>
            );
          })}
          <details style={{ marginTop: 8 }}>
            <summary style={{ fontSize: 12, color: "#64748B", cursor: "pointer" }}>All orders and actions</summary>
            <div style={{ marginTop: 8 }}><OrdersList orders={orders} onChanged={load} readOnly={closed} /></div>
          </details>
        </div>
      )}
      {orders.length === 0 && !adding && <p style={{ fontSize: 12, color: "#94A3B8", margin: "8px 0 0" }}>No orders on this visit yet.</p>}
    </div>
  );
}
