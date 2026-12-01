// src/modules/admin/pages/HospitalSettingsPage.jsx
import { Fragment, useEffect, useState } from "react";
import { getHospitalSettings, patchHospitalSettings } from "../api/adminApi";
import { useAuth } from "../../../context/AuthContext";

const G = "#16A34A";

const Ico = ({ path, size = 18, color = "currentColor", extra }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
    {extra && <path d={extra} />}
  </svg>
);

const ICONS = {
  settings:  "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  rupee:     "M6 3h12 M6 8h12 M6 13h8a4 4 0 0 1 0 8H6l3-4H6",
  check:     "M20 6L9 17l-5-5",
  hospital:  "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  clock:     "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M12 6v6l4 2",
  info:      "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M12 8h.01 M12 12v4",
};

const inp = {
  padding:"11px 14px", borderRadius: "6px", border:"1px solid #E2E8F0",
  outline:"none", fontSize:"15px", color:"#1E293B", boxSizing:"border-box",
  width:"100%",
};

const SectionCard = ({ title, icon, children }) => (
  <div style={{ background:"#fff", borderRadius: "8px", border:"1px solid #F1F5F9", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", overflow:"hidden", marginBottom:"20px" }}>
    <div style={{ padding:"18px 24px", borderBottom:"1px solid #F8FAFC", display:"flex", alignItems:"center", gap:"12px" }}>
      <div style={{ width:"36px", height:"36px", borderRadius: "6px", background:`${G}12`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
        <Ico path={icon} size={18} color={G} />
      </div>
      <h3 style={{ margin:0, fontSize:"15px", fontWeight:700, color:"#0F172A" }}>{title}</h3>
    </div>
    <div style={{ padding:"22px 24px" }}>{children}</div>
  </div>
);

// Standard alert limits (mirrors clinical/vitals.py BUILTIN_THRESHOLDS). Shown as grey hints; an empty box uses them.
const VITAL_ROWS = [
  ["pulse",       "Pulse",            "/min",   { min: 50,  max: 120 }],
  ["systolic",    "BP systolic",      "mmHg",   { min: 90,  max: 180 }],
  ["diastolic",   "BP diastolic",     "mmHg",   { min: 50,  max: 110 }],
  ["temperature", "Temperature",      "°C",     { min: 35,  max: 38 }],
  ["resp_rate",   "Respiratory rate", "/min",   { min: 10,  max: 24 }],
  ["spo2",        "SpO₂",             "%",      { min: 92 }],
  ["blood_sugar", "Blood sugar",      "mg/dL",  { min: 70,  max: 250 }],
  ["pain_score",  "Pain score",       "0–10",   { max: 7 }],
];
const vitalsToForm = (saved) => Object.fromEntries(Object.entries(saved ?? {}).map(([k, r]) => [k, { min: r.min ?? "", max: r.max ?? "" }]));
const formToVitals = (form) => {
  const out = {};
  Object.entries(form).forEach(([k, r]) => {
    const rule = {};
    ["min", "max"].forEach((s) => { if (r?.[s] !== "" && r?.[s] !== undefined && r?.[s] !== null) rule[s] = Number(r[s]); });
    if (Object.keys(rule).length) out[k] = rule;
  });
  return out;     // {} means "use the standard limits" (the server stores that as empty)
};

export default function HospitalSettingsPage() {
  const { isGroupAdmin, branches, branchContextLoading, ownBranch, selectedBranch } = useAuth();

  // Group admin has no branch of their own — HospitalSettingsView requires
  // ?branch=<id> from them (see adminApi.getHospitalSettings). Default to
  // whichever branch they're currently active in (picked on
  // SelectBranchPage), falling back to the first branch in the list if
  // they're in "All Branches" mode.
  const [viewBranch, setViewBranch] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState("");
  const [success, setSuccess]   = useState("");
  const [mrdFee, setMrdFee]     = useState("");
  // Vitals alert limits (branch default). Blank box = use the built-in limit shown in grey.
  const [vitalsLimits, setVitalsLimits] = useState({});
  const [savingVitals, setSavingVitals] = useState(false);
  const [labOperator, setLabOperator] = useState("HOSPITAL");
  const [savingLab, setSavingLab]     = useState(false);

  useEffect(() => {
    if (isGroupAdmin && !viewBranch && branches.length > 0) {
      const preferred = selectedBranch && branches.some(b => b.branch_id === selectedBranch)
        ? selectedBranch
        : branches[0].branch_id;
      setViewBranch(preferred);
    }
  }, [isGroupAdmin, branches, viewBranch, selectedBranch]);

  const targetBranchId = isGroupAdmin ? viewBranch : null;

  useEffect(() => {
    // Group admin: wait until a branch is picked before calling the
    // endpoint at all — omitting ?branch= gets a 400, not "all branches".
    if (isGroupAdmin && !targetBranchId) {
      setLoading(branchContextLoading);
      return;
    }
    setLoading(true);
    setError("");
    getHospitalSettings(targetBranchId)
      .then(data => {
        setSettings(data);
        setMrdFee(data.mrd_registration_fee ?? "0");
        setLabOperator(data.lab_operator ?? "HOSPITAL");
        setVitalsLimits(vitalsToForm(data.vitals_alert_defaults));
      })
      .catch(() => setError("Failed to load hospital settings."))
      .finally(() => setLoading(false));
  }, [targetBranchId, isGroupAdmin, branchContextLoading]);

  const handleSave = async () => {
    setSaving(true); setError(""); setSuccess("");
    try {
      const res = await patchHospitalSettings(
        { mrd_registration_fee: parseFloat(mrdFee) || 0 },
        targetBranchId
      );
      setSettings(res);
      setSuccess("Settings saved successfully.");
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      const data = err?.response?.data;
      if (data && typeof data === "object") {
        const msgs = [];
        const extract = (obj, prefix = "") => {
          Object.entries(obj).forEach(([k, v]) => {
            const l = prefix ? `${prefix} ${k}` : k;
            if (Array.isArray(v)) msgs.push(`${l}: ${v.join(" ")}`);
            else if (typeof v === "object" && v) extract(v, l);
            else msgs.push(`${l}: ${v}`);
          });
        };
        extract(data);
        setError(msgs.join(" | "));
      } else {
        setError(err.message || "Failed to save settings.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVitals = async () => {
    setSavingVitals(true); setError(""); setSuccess("");
    try {
      const res = await patchHospitalSettings({ vitals_alert_defaults: formToVitals(vitalsLimits) }, targetBranchId);
      const saved = res?.data ?? res;
      setSettings(prev => ({ ...(prev ?? {}), ...saved }));
      setVitalsLimits(vitalsToForm(saved.vitals_alert_defaults));
      setSuccess("Vitals alert limits saved successfully.");
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      const d = err?.response?.data?.vitals_alert_defaults;
      setError((Array.isArray(d) ? d.join(" ") : d) || err.message || "Failed to save the alert limits.");
    } finally {
      setSavingVitals(false);
    }
  };

  // Stage 1 — lab operator (D53). Its own save so the existing fee save is untouched.
  const handleSaveLab = async () => {
    setSavingLab(true); setError(""); setSuccess("");
    try {
      const res = await patchHospitalSettings({ lab_operator: labOperator }, targetBranchId);
      const saved = res?.data ?? res;           // PATCH wraps the record as { message, data }
      setSettings(prev => ({ ...(prev ?? {}), ...saved }));
      setLabOperator(saved.lab_operator ?? labOperator);
      setSuccess("Lab setting saved successfully.");
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err?.response?.data?.lab_operator?.join?.(" ") || err.message || "Failed to save lab setting.");
    } finally {
      setSavingLab(false);
    }
  };

  const lastUpdated = settings?.updated_at
    ? new Date(settings.updated_at).toLocaleString("en-IN", { dateStyle:"medium", timeStyle:"short" })
    : null;

  return (
    <div style={{ background:"#F8FAFC", minHeight:"100%", margin:"-20px -16px", padding:"24px" }}>

      {/* Page Header */}
      <div style={{ marginBottom:"24px", display:"flex", alignItems:"flex-end", justifyContent:"space-between", flexWrap:"wrap", gap:"16px" }}>
        <div>
          <h1 style={{ fontSize: "18px", fontWeight: 600, color:"#0F172A", margin:0 }}>Hospital Settings</h1>
          <p style={{ fontSize:"13px", color:"#64748B", marginTop:"4px" }}>
            {isGroupAdmin
              ? "Per-branch defaults and fee structures — pick a branch below."
              : "Configure your branch's defaults and fee structures."}
          </p>
        </div>

        {isGroupAdmin ? (
          <div style={{ display:"flex", flexDirection:"column", gap:"5px" }}>
            <label style={{ fontSize:"11px", fontWeight:600, color:"#94A3B8", textTransform:"uppercase", letterSpacing:"0.4px" }}>Branch</label>
            <select
              value={viewBranch ?? ""}
              onChange={e => setViewBranch(Number(e.target.value))}
              style={{ ...inp, width:"auto", minWidth:"220px", cursor:"pointer" }}
            >
              {branches.length === 0 && <option value="">No branches yet</option>}
              {branches.map(b => (
                <option key={b.branch_id} value={b.branch_id}>{b.name} ({b.code})</option>
              ))}
            </select>
          </div>
        ) : ownBranch ? (
          <div style={{ display:"flex", alignItems:"center", gap:"7px", padding:"7px 14px", borderRadius: "6px", background:"#F0FDF4", border:"1px solid #BBF7D0", fontSize:"12.5px", fontWeight:600, color:"#15803D" }}>
            <Ico path={ICONS.hospital} size={13} color="#15803D" />
            {ownBranch.name} <span style={{ fontFamily:"monospace", fontSize:"11px", color:"#64748B" }}>({ownBranch.code})</span>
          </div>
        ) : null}
      </div>

      {error && (
        <div style={{ background:"#FEF2F2", border:"1px solid #FECACA", color:"#DC2626", borderRadius: "6px", padding:"12px 16px", marginBottom:"16px", fontSize:"14px" }}>{error}</div>
      )}
      {success && (
        <div style={{ background:"#F0FDF4", border:"1px solid #86EFAC", color:"#15803D", borderRadius: "6px", padding:"12px 16px", marginBottom:"16px", fontSize:"14px", display:"flex", alignItems:"center", gap:"10px" }}>
          <Ico path={ICONS.check} size={16} color="#15803D" /> {success}
        </div>
      )}

      {loading ? (
        <div style={{ background:"#fff", borderRadius: "8px", padding:"48px", textAlign:"center", border:"1px solid #F1F5F9" }}>
          <div style={{ color:"#94A3B8", fontSize:"14px" }}>Loading settings…</div>
        </div>
      ) : isGroupAdmin && !viewBranch ? (
        <div style={{ background:"#fff", borderRadius: "8px", padding:"48px", textAlign:"center", border:"1px solid #F1F5F9" }}>
          <div style={{ color:"#94A3B8", fontSize:"14px" }}>No branches available yet — create one under Branch Management first.</div>
        </div>
      ) : (
        <div style={{ maxWidth:"680px" }}>

          {/* MRD Registration Fee */}
          <SectionCard title="Patient Registration" icon={ICONS.hospital}>
            <div style={{ marginBottom:"18px" }}>
              <label style={{ display:"block", fontSize:"13px", fontWeight:600, color:"#475569", marginBottom:"6px" }}>
                MRD Registration Fee (₹)
              </label>
              <div style={{ position:"relative" }}>
                <span style={{ position:"absolute", left:"13px", top:"50%", transform:"translateY(-50%)", fontSize:"15px", color:"#94A3B8", fontWeight:600 }}>₹</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={mrdFee}
                  onChange={e => setMrdFee(e.target.value)}
                  style={{ ...inp, paddingLeft:"32px" }}
                  placeholder="0.00"
                />
              </div>
              <p style={{ fontSize:"12px", color:"#94A3B8", marginTop:"7px", display:"flex", alignItems:"center", gap:"5px" }}>
                <Ico path={ICONS.info} size={13} color="#94A3B8" />
                One-time fee charged when a new patient (MRD) record is first created.
              </p>
            </div>

            {lastUpdated && (
              <div style={{ display:"flex", alignItems:"center", gap:"6px", fontSize:"12px", color:"#94A3B8", marginBottom:"18px" }}>
                <Ico path={ICONS.clock} size={13} color="#94A3B8" />
                Last updated: {lastUpdated}
              </div>
            )}

            <div style={{ display:"flex", justifyContent:"flex-end" }}>
              <button
                onClick={handleSave}
                disabled={saving}
                style={{ display:"flex", alignItems:"center", gap:"8px", padding:"10px 24px", borderRadius: "6px", border:"none", background: saving ? "#86EFAC" : G, color:"#fff", fontSize:"14px", fontWeight:600, cursor: saving ? "not-allowed" : "pointer" }}>
                {saving
                  ? <><Ico path={ICONS.clock} size={15} color="#fff" /> Saving…</>
                  : <><Ico path={ICONS.check} size={15} color="#fff" /> Save Settings</>
                }
              </button>
            </div>
          </SectionCard>

          {/* Laboratory */}
          <SectionCard title="Laboratory" icon={ICONS.hospital}>
            <label style={{ display:"block", fontSize:"13px", fontWeight:600, color:"#475569", marginBottom:"6px" }}>
              Who runs the lab at this branch?
            </label>
            <select value={labOperator} onChange={e => setLabOperator(e.target.value)}
              style={{ ...inp, cursor:"pointer", marginBottom:"8px" }}>
              <option value="HOSPITAL">Hospital-run lab</option>
              <option value="THIRD_PARTY">Third-party lab</option>
            </select>
            <p style={{ fontSize:"12px", color:"#94A3B8", margin:"0 0 18px", display:"flex", gap:"5px" }}>
              <Ico path={ICONS.info} size={13} color="#94A3B8" />
              Hospital-run: lab charges of an admitted patient are included on the discharge bill.
              Third-party: they are left out. Changes are recorded in the audit log.
            </p>
            <div style={{ display:"flex", justifyContent:"flex-end" }}>
              <button onClick={handleSaveLab} disabled={savingLab || labOperator === (settings?.lab_operator ?? "HOSPITAL")}
                style={{ padding:"10px 24px", borderRadius: "6px", border:"none", background: savingLab ? "#86EFAC" : G,
                  color:"#fff", fontSize:"14px", fontWeight:600,
                  opacity: labOperator === (settings?.lab_operator ?? "HOSPITAL") ? 0.5 : 1,
                  cursor: savingLab ? "not-allowed" : "pointer" }}>
                {savingLab ? "Saving…" : "Save Lab Setting"}
              </button>
            </div>
          </SectionCard>

          {/* Vitals alert limits */}
          <SectionCard title="Vitals alert limits" icon={ICONS.hospital}>
            <p style={{ fontSize:"12.5px", color:"#64748B", margin:"0 0 12px" }}>
              A nurse's reading outside these limits is flagged as abnormal and shown to the doctor. Leave a box empty to use the
              standard limit (shown in grey). A doctor can set different limits for one patient.
            </p>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 90px 90px", gap:"8px 10px", alignItems:"center" }}>
              <span />
              <span style={{ fontSize:"11px", fontWeight:700, color:"#94A3B8", textAlign:"center" }}>LOWEST OK</span>
              <span style={{ fontSize:"11px", fontWeight:700, color:"#94A3B8", textAlign:"center" }}>HIGHEST OK</span>
              {VITAL_ROWS.map(([key, label, unit, std]) => (
                <Fragment key={key}>
                  <label style={{ fontSize:"13px", color:"#334155", fontWeight:600 }}>{label} <span style={{ color:"#94A3B8", fontWeight:400 }}>{unit}</span></label>
                  {["min", "max"].map((side) => (
                    <input key={side} type="number" step="any" min="0"
                      value={vitalsLimits[key]?.[side] ?? ""} placeholder={std[side] ?? "—"}
                      onChange={e => setVitalsLimits(v => ({ ...v, [key]: { ...(v[key] ?? {}), [side]: e.target.value } }))}
                      style={{ ...inp, textAlign:"center", padding:"8px" }} />
                  ))}
                </Fragment>
              ))}
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:"16px" }}>
              <button onClick={() => setVitalsLimits({})} style={{ background:"none", border:"none", color:"#64748B", fontSize:"13px", cursor:"pointer", textDecoration:"underline" }}>
                Clear all (use standard limits)
              </button>
              <button onClick={handleSaveVitals} disabled={savingVitals}
                style={{ padding:"10px 24px", borderRadius: "6px", border:"none", background: savingVitals ? "#86EFAC" : G, color:"#fff", fontSize:"14px", fontWeight:600, cursor: savingVitals ? "not-allowed" : "pointer" }}>
                {savingVitals ? "Saving…" : "Save Alert Limits"}
              </button>
            </div>
          </SectionCard>

          {/* Info Card */}
          <div style={{ background:"#F0FDF4", border:"1px solid #BBF7D0", borderRadius: "8px", padding:"18px 22px", display:"flex", gap:"14px" }}>
            <div style={{ flexShrink:0, paddingTop:"2px" }}>
              <Ico path={ICONS.info} size={18} color={G} />
            </div>
            <div>
              <p style={{ margin:0, fontSize:"13px", fontWeight:600, color:"#15803D", marginBottom:"4px" }}>About Hospital Settings</p>
              <p style={{ margin:0, fontSize:"13px", color:"#166534", lineHeight:"1.6" }}>
                These settings apply globally across the system. The MRD registration fee is automatically 
                added to reception bills when a new patient record is created. Changes take effect immediately 
                for all new transactions.
              </p>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}