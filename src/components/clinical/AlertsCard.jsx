// src/components/clinical/AlertsCard.jsx — in-app alerts list (D61: no SMS/WhatsApp)
// Stage 9: stable ids from the alert's `key` (never the list index), dismissals persisted per user with an expiry
// (utils/alertState.js — the same store as the bell), the right icon and deep link for every alert type.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { alertKey, alertLink, dismissAlert, undismissed } from "../../utils/alertState";
import { fmtDateTime } from "./ui";

const SEV = {
  danger:  { bg: "#FEF3F2", border: "#FDA29B", color: "#B42318" },
  warning: { bg: "#FFFAEB", border: "#FEC84B", color: "#93370D" },
  info:    { bg: "#EFF8FF", border: "#84CAFF", color: "#175CD3" },
};
// Text marker so severity never relies on colour alone.
const MARK = { danger: "▲", warning: "●", info: "i" };

export default function AlertsCard({ fetcher, onOpen, refreshMs = 60000 }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const username = user?.username ?? user?.name ?? "User";
  const role = user?.role;
  const [alerts, setAlerts] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = () => fetcher()
      .then((d) => alive && setAlerts(undismissed(d?.alerts ?? [], username)))
      .catch(() => alive && setAlerts((a) => a ?? []));
    load();
    const t = setInterval(load, refreshMs);
    return () => { alive = false; clearInterval(t); };
  }, [fetcher, refreshMs, username]);

  const dismiss = useCallback((a) => {
    dismissAlert(username, alertKey(a));
    setAlerts((list) => (list || []).filter((x) => alertKey(x) !== alertKey(a)));
  }, [username]);

  if (!alerts || alerts.length === 0) return null;
  return (
    <section className="panel" style={{ marginBottom: 12 }} aria-label="Alerts">
      <div className="panel-head">
        <h2 className="panel-title">Alerts <span style={{ color: "var(--muted)", fontWeight: 500 }}>({alerts.length})</span></h2>
      </div>
      <div style={{ display: "grid", gap: 6, padding: 10 }}>
        {alerts.slice(0, 8).map((a) => {
          const s = SEV[a.severity] ?? SEV.info;
          const href = alertLink(role, a);
          const open = onOpen ? () => onOpen(a) : href ? () => navigate(href) : null;      // the right page for every alert type
          return (
            <div key={alertKey(a)} className="alert-row">
              <button className="alert-main" onClick={open || undefined} disabled={!open}
                style={{ background: s.bg, borderColor: s.border, color: s.color }}>
                {/* Text marker so severity never relies on colour alone. */}
                <span aria-hidden="true" style={{ width: 14, textAlign: "center", fontSize: 12, lineHeight: "18px", flexShrink: 0 }}>{MARK[a.severity] ?? MARK.info}</span>
                <span className="sr-only" style={{ position: "absolute", left: -9999 }}>{a.severity}: </span>
                <span style={{ minWidth: 0 }}>
                  <span className="alert-msg" style={{ display: "block" }}>{a.message}</span>
                  <span className="alert-time" style={{ display: "block" }}>{fmtDateTime(a.at)}</span>
                </span>
              </button>
              <button className="alert-x" onClick={() => dismiss(a)} aria-label="Dismiss alert" title="Dismiss">✕</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
