// src/components/clinical/ui.jsx — small shared pieces for the clinical screens
export const fmtTime = (iso) => iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—";
export const fmtDateTime = (iso) => iso
  ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

// <input type="datetime-local"> value for "now" and back to ISO
export const toLocalInput = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : undefined);

export const STATE_STYLE = {
  OVERDUE:   { bg: "#FDECEA", color: "#B42318", label: "Overdue" },
  DUE:       { bg: "#FEF3E2", color: "#B54708", label: "Due now" },
  UPCOMING:  { bg: "#F2F4F7", color: "#475467", label: "Upcoming" },
  PENDING:   { bg: "#F2F4F7", color: "#475467", label: "Pending" },
  DONE:      { bg: "#E7F6EC", color: "#067647", label: "Done" },
  HELD:      { bg: "#FEF3E2", color: "#B54708", label: "Held" },
  MISSED:    { bg: "#FDECEA", color: "#B42318", label: "Missed" },
  REFUSED:   { bg: "#FEF3E2", color: "#93370D", label: "Refused" },
  CANCELLED: { bg: "#F2F4F7", color: "#98A2B3", label: "Cancelled" },
  ACTIVE:    { bg: "#E7F6EC", color: "#067647", label: "Active" },
  STOPPED:   { bg: "#F2F4F7", color: "#667085", label: "Stopped" },
};

export const Chip = ({ state, children, style }) => {
  const s = STATE_STYLE[state] ?? STATE_STYLE.PENDING;
  return (
    <span className="chip" style={{ background: s.bg, color: s.color, ...style }}>
      {children ?? s.label}
    </span>
  );
};

export const OutOfStockBadge = () => (
  <span className="chip" style={{ background: "#FDECEA", color: "#B42318" }}>Out of stock</span>
);

export const SaveStatus = ({ busy, error, network, saved, onRetry }) => {
  if (busy) return <p role="status" style={{ fontSize: 12, color: "#667085", margin: "8px 0 0" }}>Saving…</p>;
  if (error) return (
    <p role="alert" style={{ fontSize: 13, color: "#B91C1C", margin: "8px 0 0" }}>
      {error} {network && onRetry && <button className="btn btn-sm btn-danger" onClick={onRetry} style={{ marginLeft: 6 }}>Retry</button>}
    </p>
  );
  if (saved) return <p role="status" style={{ fontSize: 12, color: "#15803D", margin: "8px 0 0" }}>✓ Saved</p>;
  return null;
};

export const Modal = ({ title, onClose, children, width = 460 }) => (
  <div role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} onClick={onClose}
    style={{ position: "fixed", inset: 0, background: "rgba(16,24,40,0.5)", zIndex: 1000, display: "flex",
      alignItems: "center", justifyContent: "center", padding: 12 }}>
    <div onClick={(e) => e.stopPropagation()}
      style={{ background: "#fff", borderRadius: 10, padding: 18, width: "100%", maxWidth: width, maxHeight: "92vh", overflowY: "auto",
        boxShadow: "0 12px 32px rgba(16,24,40,0.18)" }}>
      <h3 style={{ margin: "0 0 12px", fontSize: 15, lineHeight: "22px", fontWeight: 600, color: "#101828" }}>{title}</h3>
      {children}
    </div>
  </div>
);

export const inputStyle = {
  width: "100%", boxSizing: "border-box", padding: "7px 10px", minHeight: 34, borderRadius: 6, border: "1px solid #D0D5DD",
  fontSize: 13, fontFamily: "inherit", color: "#101828", background: "#fff",
};
export const labelStyle = { display: "block", fontSize: 12, fontWeight: 500, color: "#344054", margin: "10px 0 4px" };

// Saturated "traffic-light" fills from the old design map onto the calmer palette.
const TONE = { "#16a34a": "#067647", "#dc2626": "#B42318", "#b91c1c": "#B42318", "#0ea5e9": "var(--accent-ink)" };

/**
 * Compact button style. Height, padding and font size are fixed by the design system:
 * callers choose colour and any extras (border, opacity), not size.
 */
export const bigBtn = (bg, color = "#fff", extra = {}) => {
  // eslint-disable-next-line no-unused-vars
  const { minHeight, padding, fontSize, height, ...rest } = extra;
  const fill = TONE[String(bg).toLowerCase()] ?? bg;
  const light = ["#fff", "#ffffff"].includes(String(bg).toLowerCase());
  return {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
    minHeight: "var(--btn-h, 32px)", padding: "0 12px", borderRadius: 6,
    border: light ? "1px solid #D0D5DD" : "1px solid transparent",
    background: fill, color, fontSize: 13, fontWeight: 600, lineHeight: 1.2, cursor: "pointer", whiteSpace: "nowrap", ...rest,
  };
};

// ── Layout helpers ──────────────────────────────────────────────────────
export const PageHead = ({ title, children, action }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
    {action}
  </div>
);

/** Underline tabs. tabs = [[key, label, count?, isAlert?]] */
export const Tabs = ({ tabs, value, onChange, label = "Sections" }) => (
  <div className="tabs" role="tablist" aria-label={label}>
    {tabs.map(([key, text, count, alert]) => (
      <button key={key} role="tab" className="tab" aria-selected={value === key} onClick={() => onChange(key)}>
        {text}
        {count != null && <span className={`tab-count${alert ? " is-alert" : ""}`}>{count}</span>}
      </button>
    ))}
  </div>
);

export const CheckIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);
