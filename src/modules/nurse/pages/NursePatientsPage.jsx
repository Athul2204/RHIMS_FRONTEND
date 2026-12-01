// src/modules/nurse/pages/NursePatientsPage.jsx
// Stage 1 — read-only list of the branch's Observation / In-Patient stays and
// today's OP patients still in clinic. Compact cards that reflow for tablets and phones,
// no horizontal scrolling. No prices anywhere.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getNursePatients } from "../api/nurseApi";
import { PageHead, Tabs } from "../../../components/clinical/ui";

const TABS = [
  { key: "OBSERVATION", label: "Observation" },
  { key: "IP", label: "In-Patients" },
  { key: "OP", label: "OP in clinic" },
];

const fmt = (iso) => iso
  ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
  : "—";

function Card({ title, badge, badgeBg, badgeColor, lines, onOpen }) {
  return (
    <div role="button" tabIndex={0} className="pt-card" onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen?.()}>
      <div className="pt-card-head">
        <div className="pt-name">{title}</div>
        <span className="chip" style={{ background: badgeBg, color: badgeColor }}>{badge}</span>
      </div>
      <div className="pt-lines">
        {lines.filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
      </div>
    </div>
  );
}

export default function NursePatientsPage() {
  const navigate = useNavigate();
  const [data, setData] = useState({ stays: [], op_patients: [], counts: {} });
  const [tab, setTab] = useState("OBSERVATION");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await getNursePatients(search.trim() ? { search: search.trim() } : {});
      setData(res);
    } catch (e) {
      setError(e.message || "Failed to load patients.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const counts = data.counts ?? {};
  const countFor = { OBSERVATION: counts.observation, IP: counts.in_patient, OP: counts.op_in_clinic };
  const stays = (data.stays ?? []).filter((s) => s.stay_type === tab);
  const rows = tab === "OP" ? (data.op_patients ?? []) : stays;

  return (
    <div className="page">
      <PageHead title="Patients">Patients in your branch right now</PageHead>

      <div style={{ maxWidth: 420, marginBottom: 12 }}>
        <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, MRD or stay number…" aria-label="Search patients" />
      </div>

      <Tabs label="Patient group" value={tab} onChange={setTab}
        tabs={TABS.map((t) => [t.key, t.label, countFor[t.key] ?? 0])} />

      {loading ? (
        <p className="wl-empty">Loading patients…</p>
      ) : error ? (
        <div role="alert" className="wl-empty">
          <b style={{ color: "var(--bad)" }}>{error}</b>
          <button className="btn btn-primary" onClick={load} style={{ marginTop: 10 }}>Try again</button>
        </div>
      ) : rows.length === 0 ? (
        <div className="wl"><div className="wl-empty"><b>No patients here right now</b>Patients appear when they are admitted or arrive in clinic.</div></div>
      ) : (
        <div className="pt-grid">
          {tab === "OP"
            ? rows.map((p) => (
                <Card key={p.consultation_id} title={p.patient_name} badge={p.status_display}
                  onOpen={() => navigate(`/nurse/patients/${p.consultation_id}`)}
                  badgeBg="#EAF1FE" badgeColor="#175CD3"
                  lines={[
                    [p.patient_age != null ? `${p.patient_age}y` : null, p.patient_gender, `MRD ${p.patient_mrd || "—"}`].filter(Boolean).join(" · "),
                    `OP ${p.op_number || "—"} · Dr. ${p.doctor_fullname}`,
                  ]} />
              ))
            : rows.map((s) => (
                <Card key={s.stay_id} title={s.patient_name} badge={s.stay_number}
                  onOpen={() => navigate(`/nurse/patients/${s.consultation_id}`)}
                  badgeBg={s.stay_type === "OBSERVATION" ? "#FEF3E2" : "#EAF1FE"}
                  badgeColor={s.stay_type === "OBSERVATION" ? "#B54708" : "#175CD3"}
                  lines={[
                    [s.patient_age != null ? `${s.patient_age}y` : null, s.patient_gender, `MRD ${s.patient_mrd || "—"}`].filter(Boolean).join(" · "),
                    [s.room_bed ? `Room/bed ${s.room_bed}` : null, `Dr. ${s.doctor_fullname}`].filter(Boolean).join(" · "),
                    `Since ${fmt(s.started_at)}`,
                    s.reason ? `Reason: ${s.reason}` : null,
                  ]} />
              ))}
        </div>
      )}
    </div>
  );
}
