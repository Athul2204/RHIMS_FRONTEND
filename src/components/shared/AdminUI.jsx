// src/components/shared/AdminUI.jsx
//
// Shared visual primitives for every admin-module page (Staff, Doctors,
// Guest Doctors, Common Staff, Procedures, Branches, Audit, Settings).
// Pulled out of what used to be per-page copies (see the old frontend's
// StaffPage/GuestDoctorsPage/ProceduresPage/etc, which each hand-rolled
// their own Ico/Modal/Field/StatusDot) so the multi-branch rebuild has one
// implementation to keep branch-aware instead of eight near-identical ones.
// Compact, flat styling shared with the clinical screens (see index.css tokens):
// 32-34px controls, 6-8px radii, 1px borders, no icon library.

export const G = "#16A34A";

export const Ico = ({ path, size = 16, color = "currentColor", extra }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
    {extra && <path d={extra} />}
  </svg>
);

export const ICONS = {
  search: "M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  plus: "M12 5v14 M5 12h14",
  edit: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7 M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z",
  deact: "M18 6L6 18 M6 6l12 12",
  react: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10 M9 12l2 2 4-4",
  close: "M18 6L6 18 M6 6l12 12",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  key: "M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 12m-3 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0",
  eyeOff: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94 M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19 M1 1l22 22",
  building: "M3 21h18 M6 21V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14 M9 9h1 M14 9h1 M9 13h1 M14 13h1 M9 17h1 M14 17h1",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  crown: "M2 20h20 M4 20 2 8l5.5 4L12 4l4.5 8L22 8l-2 12",
};

export const inp = {
  width: "100%", padding: "7px 10px", minHeight: "34px", borderRadius: "6px",
  border: "1px solid #D0D5DD", fontSize: "13px", color: "#101828",
  outline: "none", background: "#fff", boxSizing: "border-box",
};

export const StatusDot = ({ active }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", color: active ? G : "#EF4444", fontWeight: 500 }}>
    <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: active ? G : "#EF4444" }} />
    {active ? "Active" : "Inactive"}
  </span>
);

export const Field = ({ label, required, hint, children }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
    <label style={{ fontSize: "12px", fontWeight: 500, color: "#344054" }}>
      {label}{required && <span style={{ color: "#EF4444" }}> *</span>}
    </label>
    {children}
    {hint && <p style={{ fontSize: "12px", color: "#667085", margin: 0 }}>{hint}</p>}
  </div>
);

export const Modal = ({ title, subtitle, onClose, children, maxWidth = "640px" }) => (
  <div role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}
    style={{ position: "fixed", inset: 0, zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
    <div style={{ position: "absolute", inset: 0, background: "rgba(16,24,40,0.5)" }} onClick={onClose} />
    <div style={{
      position: "relative", background: "#fff", borderRadius: "10px",
      width: "100%", maxWidth, maxHeight: "90vh", overflowY: "auto",
      boxShadow: "0 12px 32px rgba(16,24,40,0.18)", padding: "20px",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", marginBottom: "16px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "16px", lineHeight: "22px", fontWeight: 600, color: "#101828" }}>{title}</h2>
          {subtitle && <p style={{ fontSize: "13px", color: "#667085", margin: "2px 0 0" }}>{subtitle}</p>}
        </div>
        <button onClick={onClose} aria-label="Close" style={{ background: "transparent", border: "none", borderRadius: "6px", width: "28px", height: "28px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#667085" }}>
          <Ico path={ICONS.close} size={16} />
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const PageHeader = ({ title, subtitle, action }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const PrimaryButton = ({ onClick, children, disabled, color = G }) => (
  <button onClick={onClick} disabled={disabled}
    style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: color, color: "#fff", border: "1px solid transparent", borderRadius: "6px", height: "32px", minHeight: "var(--btn-h, 32px)", padding: "0 12px", fontSize: "13px", fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1 }}>
    {children}
  </button>
);

export const ErrorBanner = ({ children }) => !children ? null : (
  <div role="alert" style={{ background: "#FEF3F2", border: "1px solid #FDA29B", color: "#B42318", borderRadius: "6px", padding: "9px 12px", marginBottom: "12px", fontSize: "13px" }}>
    {children}
  </div>
);

export const Toolbar = ({ children }) => (
  <div style={{ background: "#fff", borderRadius: "8px", padding: "10px 12px", border: "1px solid #E4E7EC", marginBottom: "12px", display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
    {children}
  </div>
);

export const SearchInput = ({ value, onChange, placeholder }) => (
  <div style={{ position: "relative", flex: "1 1 220px" }}>
    <span style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", display: "flex" }}>
      <Ico path={ICONS.search} size={14} color="#98A2B3" />
    </span>
    <input value={value} onChange={onChange} placeholder={placeholder} aria-label={placeholder} style={{ ...inp, paddingLeft: "32px" }} />
  </div>
);

export const TableShell = ({ children }) => (
  <div style={{ background: "#fff", borderRadius: "8px", border: "1px solid #E4E7EC", overflow: "hidden" }}>
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>{children}</table>
    </div>
  </div>
);

export const Thead = ({ columns }) => (
  <thead style={{ background: "#F9FAFB", borderBottom: "1px solid #E4E7EC" }}>
    <tr>
      {columns.map(h => (
        <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontSize: "12px", fontWeight: 600, color: "#667085", whiteSpace: "nowrap" }}>{h}</th>
      ))}
    </tr>
  </thead>
);

export const SkeletonRows = ({ rows = 6, cols = 6 }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <tr key={i} style={{ borderTop: "1px solid #F2F4F7" }}>
        {Array.from({ length: cols }).map((_, j) => (
          <td key={j} style={{ padding: "11px 12px" }}>
            <div style={{ height: "12px", borderRadius: "4px", background: "#F2F4F7", animation: "pulse 1.5s infinite" }} />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export const EmptyRow = ({ colSpan, label = "No records found." }) => (
  <tr>
    <td colSpan={colSpan} style={{ padding: "36px 16px", textAlign: "center", color: "#667085", fontSize: "13px" }}>
      <Ico path={ICONS.user} size={28} color="#D0D5DD" /><br />
      <span style={{ marginTop: "6px", display: "block" }}>{label}</span>
    </td>
  </tr>
);

export const Pagination = ({ next, prev, count, onNext, onPrev }) => !(next || prev) ? null : (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderTop: "1px solid #E4E7EC" }}>
    <button className="btn btn-sm" onClick={() => prev && onPrev()} disabled={!prev}>← Previous</button>
    <span style={{ fontSize: "12px", color: "#667085" }}>{count} total</span>
    <button className="btn btn-sm" onClick={() => next && onNext()} disabled={!next}>Next →</button>
  </div>
);

export const PulseKeyframes = () => <style>{`@keyframes pulse { 0%,100%{opacity:1}50%{opacity:.5} }`}</style>;

/**
 * Branch cell used in table rows across every admin list — renders the
 * branch code/name for a group admin (who may be looking at cross-branch
 * data) and nothing for a branch-scoped user (redundant: always their own
 * branch). `branch` is whatever the row's serializer sent back — either a
 * nested {branch_id, name, code} object (Branch itself) or a raw FK id
 * plus separately-looked-up branch objects; pass whichever your page has.
 */
export const BranchCell = ({ branch, branches, show }) => {
  if (!show) return null;
  let label = null;
  if (branch && typeof branch === "object") {
    label = branch.code || branch.name;
  } else if (branch != null && Array.isArray(branches)) {
    const found = branches.find(b => b.branch_id === branch);
    label = found ? found.code : null;
  }
  if (!label) {
    return <span style={{ fontSize: "12px", color: "#98A2B3" }}>—</span>;
  }
  return (
    <span style={{ fontFamily: "monospace", fontSize: "11px", background: "#EAF1FE", color: "#175CD3", padding: "2px 7px", borderRadius: "4px", fontWeight: 600 }}>
      {label}
    </span>
  );
};