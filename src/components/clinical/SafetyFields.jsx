// src/components/clinical/SafetyFields.jsx
// Bedside safety inputs for giving a medicine (D57, D58): five-checks list, allergy-override confirmation,
// controlled-drug co-sign and wastage, timing-warning reason. Shared by the task dialog and the PRN dialog.
// It works from what the screen already knows (`ctx`) AND from what the server just said (`lastError`),
// so every rule is also enforced server-side if the screen is out of date.
import { inputStyle, labelStyle } from "./ui";

export const CHECKS = [
  ["patient", "Right patient"], ["medicine", "Right medicine"], ["dose", "Right dose"], ["route", "Right route"], ["time", "Right time"],
];
export const emptySafety = () => ({
  checks: Object.fromEntries(CHECKS.map(([k]) => [k, false])),
  allergyConfirm: false, cosign: { username: "", password: "" }, wastage: "", timingReason: "",
});

const SEV = { SEVERE: "#B91C1C", MODERATE: "#C2410C", MILD: "#A16207" };

export function AllergyWarningList({ warnings = [] }) {
  return (
    <div style={{ display: "grid", gap: 6, margin: "6px 0" }}>
      {warnings.map((w) => (
        <div key={w.allergy_id} style={{ padding: "8px 10px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 8, fontSize: 13 }}>
          <strong style={{ color: SEV[w.severity] ?? "#B91C1C" }}>{w.severity}</strong> allergy: <strong>{w.substance}</strong>
          {w.reaction ? ` — ${w.reaction}` : ""}
          <span style={{ color: "#94A3B8", fontSize: 11 }}> · matched by {w.match_type?.toLowerCase()}</span>
        </div>
      ))}
    </div>
  );
}

const errData = (lastError) => lastError?.data ?? {};

/** Which extra inputs are needed right now. */
export function safetyNeeds(ctx = {}, lastError) {
  const code = lastError?.code;
  return {
    blocked: !!ctx.allergy_blocked || code === "allergy_blocked",
    overrideConfirm: !!ctx.allergy_overridden || code === "allergy_confirm_required",
    cosign: !!ctx.is_controlled || (code ?? "").startsWith("cosign"),
    timing: code === "timing_warning",
  };
}

export function safetyValid(value, needs) {
  if (needs.blocked) return false;
  if (!CHECKS.every(([k]) => value.checks[k])) return false;
  if (needs.overrideConfirm && !value.allergyConfirm) return false;
  if (needs.cosign && (!value.cosign.username.trim() || !value.cosign.password)) return false;
  if (needs.timing && !value.timingReason.trim()) return false;
  return true;
}

export function safetyPayload(value, needs) {
  const p = { checks: value.checks };
  if (needs.overrideConfirm) p.allergy_confirm = true;
  if (needs.cosign) { p.cosign = { username: value.cosign.username.trim(), password: value.cosign.password }; p.wastage_note = value.wastage.trim(); }
  if (needs.timing) p.timing_reason = value.timingReason.trim();
  return p;
}

export default function SafetyFields({ ctx = {}, value, onChange, lastError }) {
  const needs = safetyNeeds(ctx, lastError);
  const set = (patch) => onChange({ ...value, ...patch });
  const d = errData(lastError);
  const warnings = ctx.allergy_matches?.length ? ctx.allergy_matches : d.allergy_warnings ?? [];

  if (needs.blocked) {
    return (
      <div role="alert" style={{ marginTop: 10, padding: 12, background: "#FEF2F2", border: "2px solid #DC2626", borderRadius: 6 }}>
        <div style={{ fontWeight: 800, color: "#B91C1C", marginBottom: 4 }}>⛔ BLOCKED — allergy</div>
        <AllergyWarningList warnings={warnings} />
        <div style={{ fontSize: 13, color: "#7F1D1D" }}>This medicine cannot be given until the doctor records an override. Hold the dose and tell the doctor.</div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
      {needs.overrideConfirm && (
        <div style={{ padding: 12, background: "#FFFBEB", border: "1.5px solid #F59E0B", borderRadius: 6 }}>
          <div style={{ fontWeight: 700, color: "#92400E", marginBottom: 4 }}>⚠ Doctor has overridden an allergy warning</div>
          <AllergyWarningList warnings={warnings} />
          {(ctx.override_reason || d.override_reason) && <div style={{ fontSize: 13, color: "#78350F" }}>Doctor's reason: “{ctx.override_reason || d.override_reason}”</div>}
          <label style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, fontSize: 14, fontWeight: 600, minHeight: 44 }}>
            <input type="checkbox" checked={value.allergyConfirm} onChange={(e) => set({ allergyConfirm: e.target.checked })} style={{ width: 22, height: 22 }} />
            I have read the override and will watch the patient.
          </label>
        </div>
      )}

      <div style={{ padding: 12, background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 6 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Check before giving</div>
        <div style={{ display: "grid", gap: 2 }}>
          {CHECKS.map(([k, label]) => (
            <label key={k} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 15, minHeight: 44 }}>
              <input type="checkbox" checked={value.checks[k]} style={{ width: 22, height: 22 }}
                onChange={(e) => set({ checks: { ...value.checks, [k]: e.target.checked } })} />
              {label}
            </label>
          ))}
        </div>
      </div>

      {needs.cosign && (
        <div style={{ padding: 12, background: "#F5F3FF", border: "1.5px solid #8B5CF6", borderRadius: 6 }}>
          <div style={{ fontWeight: 700, color: "#5B21B6", marginBottom: 2 }}>Controlled drug — second nurse must co-sign</div>
          <div style={{ fontSize: 12, color: "#6D28D9", marginBottom: 4 }}>The witnessing nurse types her own username and password here. A different nurse of this branch.</div>
          <label style={{ ...labelStyle, marginTop: 4 }}>Witness username *</label>
          <input autoComplete="off" value={value.cosign.username} onChange={(e) => set({ cosign: { ...value.cosign, username: e.target.value } })} style={inputStyle} />
          <label style={labelStyle}>Witness password *</label>
          <input type="password" autoComplete="new-password" value={value.cosign.password} onChange={(e) => set({ cosign: { ...value.cosign, password: e.target.value } })} style={inputStyle} />
          <label style={labelStyle}>Wastage (if any)</label>
          <input value={value.wastage} onChange={(e) => set({ wastage: e.target.value })} placeholder="e.g. 1 ml discarded" style={inputStyle} />
        </div>
      )}

      {needs.timing && (
        <div style={{ padding: 12, background: "#FFF7ED", border: "1.5px solid #FB923C", borderRadius: 6 }}>
          <div style={{ fontWeight: 700, color: "#9A3412", marginBottom: 4 }}>Check the timing</div>
          {(d.timing_warnings ?? []).map((w) => <div key={w.code} style={{ fontSize: 13, color: "#7C2D12", marginBottom: 2 }}>• {w.message}</div>)}
          <label style={labelStyle}>Reason to give it anyway *</label>
          <input value={value.timingReason} onChange={(e) => set({ timingReason: e.target.value })} style={inputStyle} />
        </div>
      )}
    </div>
  );
}
