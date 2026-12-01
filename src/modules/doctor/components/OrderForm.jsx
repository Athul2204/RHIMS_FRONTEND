// src/modules/doctor/components/OrderForm.jsx
// Stage 2 — one order form used on the stay page (all kinds) and the consultation "give now" section.
// Shows availability only (no prices). An out-of-stock medicine is a WARNING for the doctor, not a block (D16).
import { useEffect, useRef, useState } from "react";
import { checkAllergy, createOrder, getProcedureCatalog } from "../../../api/clinicalApi";
import { AllergyCard, ControlledCard } from "../../../components/clinical/MedicineAlertCards";
import AssociatedItemsEditor from "./AssociatedItemsEditor";
import { searchMedicines, getLabTests, getTestGroups } from "../api/doctorApi";
import useSafeSubmit from "../../../components/clinical/useSafeSubmit";
import { OutOfStockBadge, SaveStatus, bigBtn, fromLocalInput, inputStyle, labelStyle, toLocalInput } from "../../../components/clinical/ui";

const G = "#16A34A";
const ROUTES = ["ORAL", "IV", "IM", "SC", "TOPICAL", "NASAL", "RECTAL", "OTHER"];
const MEALS = [["", "No specific timing"], ["BEFORE_MEALS", "Before meals"], ["WITH_MEALS", "With meals"], ["AFTER_MEALS", "After meals"]];
const PRN_REASONS = [["FEVER", "Fever"], ["PAIN", "Pain"], ["ALLERGY", "Allergic reaction"], ["COUGH", "Cough"], ["NAUSEA", "Nausea/vomiting"], ["OTHER", "Other"]];
const FREQS = [
  ["STAT", "Stat (now, once)"], ["ONCE", "Once at a set time"], ["Q1H", "Every 1 hour"], ["Q4H", "Every 4 hours"], ["Q6H", "Every 6 hours"],
  ["Q8H", "Every 8 hours"], ["Q12H", "Every 12 hours"], ["OD", "Once daily"], ["BD", "Twice daily"], ["TDS", "Three times daily"],
  ["QID", "Four times daily"], ["HS", "At bedtime"], ["SOS", "As needed (PRN)"],
];
const KIND_LABEL = { MEDICINE: "Medicine", PROCEDURE: "Procedure", VITALS: "Vitals", LAB: "Lab", INSTRUCTION: "Instruction" };
const DEFAULT_FREQ = { MEDICINE: "STAT", PROCEDURE: "STAT", VITALS: "Q6H", LAB: "STAT", INSTRUCTION: "STAT" };
const THRESH_FIELDS = [["pulse", "Pulse"], ["spo2", "SpO₂"], ["temperature", "Temp"], ["systolic", "Systolic"], ["resp_rate", "Resp rate"]];

export default function OrderForm({ consultationId, kinds = Object.keys(KIND_LABEL), onCreated, compact = false }) {
  const [kind, setKind] = useState(kinds[0]);
  const [freq, setFreq] = useState(DEFAULT_FREQ[kinds[0]]);
  const [startAt, setStartAt] = useState(toLocalInput());
  const [details, setDetails] = useState("");
  // medicine
  const [q, setQ] = useState("");
  const [meds, setMeds] = useState([]);
  const [med, setMed] = useState(null);
  const [dose, setDose] = useState("1");
  const [route, setRoute] = useState("ORAL");
  const [meal, setMeal] = useState("");
  const [prn, setPrn] = useState("FEVER");
  const [maxDoses, setMaxDoses] = useState("");
  // Stage 2B: allergy warning for the chosen medicine (a reason is needed to order it anyway)
  const [matches, setMatches] = useState([]);
  const [overrideReason, setOverrideReason] = useState("");
  // procedure / lab
  const [procs, setProcs] = useState([]);
  const [proc, setProc] = useState("");
  const [assocItems, setAssocItems] = useState([]);
  const [tests, setTests] = useState([]);
  const [groups, setGroups] = useState([]);
  const [pickedTests, setPickedTests] = useState([]);
  const [pickedGroups, setPickedGroups] = useState([]);
  // vitals thresholds (per-stay override)
  const [th, setTh] = useState({});
  const [warnings, setWarnings] = useState([]);
  const debounce = useRef();
  const submit = useSafeSubmit((p) => createOrder(p));

  useEffect(() => {
    if (kind !== "MEDICINE") return undefined;
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      searchMedicines(q, "", 10).then((d) => setMeds(d?.results ?? [])).catch(() => setMeds([]));
    }, 250);
    return () => clearTimeout(debounce.current);
  }, [q, kind]);

  useEffect(() => {
    if (kind === "PROCEDURE" && procs.length === 0) getProcedureCatalog().then((d) => setProcs(d.results ?? [])).catch(() => {});
    if (kind === "LAB" && tests.length === 0) {
      getLabTests().then((d) => setTests(d ?? [])).catch(() => {});
      getTestGroups().then((d) => setGroups(d ?? [])).catch(() => {});
    }
  }, [kind, procs.length, tests.length]);

  const pickKind = (k) => { setKind(k); setFreq(DEFAULT_FREQ[k]); setWarnings([]); submit.reset(); };
  const pickMed = (m) => {
    setMed(m); setRoute(m.route || "ORAL"); setQ(""); setMeds([]); setMatches([]); setOverrideReason("");
    checkAllergy(consultationId, m.medicine_id).then((d) => setMatches(d.matches ?? [])).catch(() => {});
  };
  useEffect(() => {          // the server can also tell us (e.g. an allergy was recorded a moment ago)
    if (submit.code === "allergy_override_required") setMatches(submit.data?.allergy_warnings ?? []);
  }, [submit.code, submit.data]);
  const toggle = (arr, set, id) => set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

  const valid = (() => {
    if (kind === "MEDICINE") return !!med && Number(dose) > 0 && (freq !== "SOS" || !!prn) && (matches.length === 0 || !!overrideReason.trim());
    if (kind === "PROCEDURE") {
      if (!proc) return false;
      return assocItems.every((a) => !a.allergy_matches?.length || !!a.allergy_override_reason?.trim());
    }
    if (kind === "LAB") return pickedTests.length + pickedGroups.length > 0;
    if (kind === "INSTRUCTION") return details.trim().length > 0;
    return true;
  })();

  const save = async () => {
    const body = { consultation: consultationId, kind, frequency: freq, details: details.trim() };
    if (["ONCE"].includes(freq) || startAt !== undefined) body.start_at = fromLocalInput(startAt);
    if (kind === "MEDICINE") {
      Object.assign(body, { medicine: med.medicine_id, dose_quantity: dose, route, meal_timing: meal, ...(freq === "SOS" ? { prn_reason: prn } : {}) });
      if (freq === "SOS" && maxDoses) body.max_doses_per_day = Number(maxDoses);
      if (matches.length) body.allergy_override_reason = overrideReason.trim();
    }
    if (kind === "PROCEDURE") {
      body.procedure = Number(proc);
      if (assocItems.length) {
        body.associated_items = assocItems.map((a) => ({
          kind: a.kind,
          ...(a.kind === "MEDICINE" ? { medicine: a.medicine } : { supply_item: a.supply_item }),
          ordered_quantity: Number(a.ordered_quantity),
          instructions: a.instructions || "",
          ...(a.allergy_override_reason ? { allergy_override_reason: a.allergy_override_reason.trim() } : {}),
        }));
      }
    }
    if (kind === "LAB") Object.assign(body, { lab_test_ids: pickedTests, lab_group_ids: pickedGroups });
    if (kind === "VITALS") {
      const t = {};
      THRESH_FIELDS.forEach(([k]) => {
        const lo = th[`${k}_min`], hi = th[`${k}_max`];
        if (lo || hi) t[k] = { ...(lo ? { min: Number(lo) } : {}), ...(hi ? { max: Number(hi) } : {}) };
      });
      if (Object.keys(t).length) body.vitals_thresholds = t;
    }
    const res = await submit.run(body);
    if (res) {
      setWarnings(res.warnings ?? []);
      setMed(null); setMatches([]); setOverrideReason(""); setMaxDoses(""); setProc(""); setAssocItems([]); setPickedTests([]); setPickedGroups([]); setDetails(""); setTh({}); setStartAt(toLocalInput());
      submit.reset();
      onCreated?.(res);
    }
  };

  return (
    <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: compact ? 14 : 18 }}>
      {kinds.length > 1 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {kinds.map((k) => (
            <button key={k} onClick={() => pickKind(k)}
              style={{ padding: "7px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: "pointer",
                border: `1.5px solid ${kind === k ? G : "#E2E8F0"}`, background: kind === k ? `${G}12` : "#fff", color: kind === k ? G : "#475569" }}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      )}

      {kind === "MEDICINE" && (
        <>
          <label style={labelStyle}>Medicine *</label>
          {med ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", border: `1px solid ${G}60`, borderRadius: 8, background: `${G}08` }}>
              <strong style={{ fontSize: 14 }}>{med.name}{med.strength ? ` ${med.strength}` : ""}</strong>
              {med.out_of_stock && <OutOfStockBadge />}
              <button onClick={() => setMed(null)} style={{ marginLeft: "auto", border: "none", background: "none", color: "#64748B", cursor: "pointer", fontSize: 18 }} aria-label="Change medicine">×</button>
            </div>
          ) : (
            <>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the medicine list…" style={inputStyle} />
              {meds.length > 0 && (
                <div style={{ border: "1px solid #E2E8F0", borderRadius: 8, marginTop: 4, maxHeight: 220, overflowY: "auto" }}>
                  {meds.map((m) => (
                    <button key={m.medicine_id} onClick={() => pickMed(m)}
                      style={{ display: "flex", gap: 8, alignItems: "center", width: "100%", textAlign: "left", padding: "9px 12px", border: "none", borderBottom: "1px solid #F1F5F9", background: "#fff", cursor: "pointer", fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>{m.name}</span><span style={{ color: "#94A3B8" }}>{m.strength} {m.medicine_type_display}</span>
                      {m.out_of_stock && <span style={{ marginLeft: "auto" }}><OutOfStockBadge /></span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {med && matches.length > 0 && (
            <AllergyCard warnings={matches}>
              <label style={{ ...labelStyle, marginTop: 2, color: "#7F1D1D" }}>Reason for ordering it anyway *</label>
              <textarea rows={2} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} style={inputStyle} />
              <p style={{ fontSize: 11, color: "#7F1D1D", margin: "2px 0 0" }}>Recorded on the order. The nurse will see your reason and must confirm before giving it.</p>
            </AllergyCard>
          )}
          {med?.is_controlled && <ControlledCard />}
          {med?.out_of_stock && <p style={{ fontSize: 12, color: "#B45309", margin: "6px 0 0" }}>Out of stock right now — you can still order it; the nurse cannot give it until stock arrives.</p>}
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))" }}>
            <div><label style={labelStyle}>Dose (units) *</label><input type="number" min="0" step="0.5" value={dose} onChange={(e) => setDose(e.target.value)} style={inputStyle} /></div>
            <div><label style={labelStyle}>Route</label><select value={route} onChange={(e) => setRoute(e.target.value)} style={inputStyle}>{ROUTES.map((r) => <option key={r}>{r}</option>)}</select></div>
            <div><label style={labelStyle}>With meals</label><select value={meal} onChange={(e) => setMeal(e.target.value)} style={inputStyle}>{MEALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          </div>
        </>
      )}

      {kind === "PROCEDURE" && (
        <>
          <label style={labelStyle}>Procedure *</label>
          <select value={proc} onChange={(e) => setProc(e.target.value)} style={inputStyle}>
            <option value="">— choose from the catalog —</option>
            {procs.map((p) => <option key={p.procedure_id} value={p.procedure_id}>{p.name}{p.out_of_stock ? " — medicine out of stock" : ""}</option>)}
          </select>
          {procs.find((p) => String(p.procedure_id) === String(proc))?.out_of_stock && (
            <p style={{ fontSize: 12, color: "#B45309", margin: "6px 0 0" }}>The medicine for this procedure is out of stock right now — you can still order it; the nurse cannot do it until stock arrives.</p>
          )}
          <AssociatedItemsEditor consultationId={consultationId} items={assocItems} onChange={setAssocItems} />
        </>
      )}

      {kind === "LAB" && (
        <>
          <label style={labelStyle}>Tests and panels *</label>
          <div style={{ border: "1px solid #E2E8F0", borderRadius: 8, maxHeight: 200, overflowY: "auto", padding: 6 }}>
            {groups.map((g) => (
              <label key={`g${g.group_id ?? g.id}`} style={{ display: "flex", gap: 8, padding: "6px 8px", fontSize: 13, fontWeight: 600 }}>
                <input type="checkbox" checked={pickedGroups.includes(g.group_id ?? g.id)} onChange={() => toggle(pickedGroups, setPickedGroups, g.group_id ?? g.id)} /> {g.name} <span style={{ color: "#94A3B8", fontWeight: 400 }}>panel</span>
              </label>
            ))}
            {tests.map((t) => (
              <label key={`t${t.test_id ?? t.id}`} style={{ display: "flex", gap: 8, padding: "6px 8px", fontSize: 13 }}>
                <input type="checkbox" checked={pickedTests.includes(t.test_id ?? t.id)} onChange={() => toggle(pickedTests, setPickedTests, t.test_id ?? t.id)} /> {t.name}
              </label>
            ))}
            {tests.length + groups.length === 0 && <p style={{ padding: 10, fontSize: 12, color: "#94A3B8", margin: 0 }}>No tests available.</p>}
          </div>
          <p style={{ fontSize: 11, color: "#94A3B8", margin: "6px 0 0" }}>Repeating frequencies raise one lab request each time the nurse collects a sample.</p>
        </>
      )}

      {kind === "VITALS" && (
        <>
          <label style={labelStyle}>Alert limits for this patient (leave blank to use the branch default)</label>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            {THRESH_FIELDS.map(([k, label]) => (
              <div key={k} style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12 }}>
                <span style={{ width: 62, color: "#475569" }}>{label}</span>
                <input placeholder="min" inputMode="decimal" value={th[`${k}_min`] ?? ""} onChange={(e) => setTh((p) => ({ ...p, [`${k}_min`]: e.target.value }))} style={{ ...inputStyle, padding: 7 }} />
                <input placeholder="max" inputMode="decimal" value={th[`${k}_max`] ?? ""} onChange={(e) => setTh((p) => ({ ...p, [`${k}_max`]: e.target.value }))} style={{ ...inputStyle, padding: 7 }} />
              </div>
            ))}
          </div>
        </>
      )}

      {(kind === "INSTRUCTION" || kind === "PROCEDURE" || kind === "MEDICINE" || kind === "LAB") && (
        <>
          <label style={labelStyle}>{kind === "INSTRUCTION" ? "Instruction *" : "Notes (optional)"}</label>
          <textarea rows={2} value={details} onChange={(e) => setDetails(e.target.value)} style={inputStyle} />
        </>
      )}

      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <div>
          <label style={labelStyle}>How often</label>
          <select value={freq} onChange={(e) => setFreq(e.target.value)} style={inputStyle}>
            {FREQS.filter(([v]) => kind === "MEDICINE" || v !== "SOS").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {freq !== "SOS" && (
          <div><label style={labelStyle}>Starts</label><input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} style={inputStyle} /></div>
        )}
        {freq === "SOS" && (
          <div><label style={labelStyle}>PRN reason *</label><select value={prn} onChange={(e) => setPrn(e.target.value)} style={inputStyle}>{PRN_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        )}
        {freq === "SOS" && (
          <div><label style={labelStyle}>Max doses per day (optional)</label><input type="number" min="1" max="50" value={maxDoses} onChange={(e) => setMaxDoses(e.target.value)} style={inputStyle} /></div>
        )}
      </div>

      <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button disabled={!valid || submit.busy} onClick={save} style={bigBtn(G, "#fff", { opacity: !valid || submit.busy ? 0.6 : 1 })}>
          {submit.busy ? "Saving…" : "Add order"}
        </button>
        {warnings.includes("out_of_stock") && <span style={{ fontSize: 12, color: "#B45309" }}>Saved. Note: that medicine is out of stock.</span>}
      </div>
      <SaveStatus {...submit} onRetry={save} />
    </div>
  );
}
