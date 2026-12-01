// src/modules/doctor/pages/StaysPage.jsx
// Stage 1 — one list page used for both "Observation" and "In-Patients".
// <StaysPage type="OBSERVATION" /> or <StaysPage type="IP" />
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getStays } from "../api/doctorApi";

const G = "#16A34A";
const BORDER = "#EEF2F7";
const MUTED = "#94A3B8";

const COPY = {
  OBSERVATION: { title: "Observation", sub: "Patients currently under observation", empty: "No patients under observation" },
  IP:          { title: "In-Patients", sub: "Patients currently admitted",           empty: "No admitted patients" },
};

const fmt = (iso) => iso
  ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
  : "—";

export default function StaysPage({ type }) {
  const navigate = useNavigate();
  const copy = COPY[type] ?? COPY.IP;
  const [scope, setScope] = useState("ACTIVE");      // ACTIVE | ALL
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = { type, per_page: 100 };
      if (scope === "ACTIVE") params.status = "ACTIVE";
      if (search.trim()) params.search = search.trim();
      const res = await getStays(params);
      setRows(res?.results ?? []);
    } catch (e) {
      setError(e.message || "Failed to load.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [type, scope, search]);

  useEffect(() => {
    const t = setTimeout(load, 250);                 // light debounce for the search box
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 18, fontWeight: 600, color: "#0F172A", margin: 0 }}>{copy.title}</h1>
        <p style={{ fontSize: 13, color: MUTED, margin: "2px 0 0" }}>{copy.sub}</p>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, MRD or stay number…"
          style={{ flex: "1 1 240px", padding: "9px 12px", borderRadius: 8, border: `1px solid ${BORDER}`, fontSize: 13 }} />
        {[["ACTIVE", "Current"], ["ALL", "All (history)"]].map(([k, label]) => (
          <button key={k} onClick={() => setScope(k)}
            style={{ padding: "9px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer",
              border: `1px solid ${scope === k ? G : BORDER}`,
              background: scope === k ? `${G}12` : "#fff", color: scope === k ? G : "#475569" }}>
            {label}
          </button>
        ))}
      </div>

      <div style={{ background: "#fff", borderRadius: 8, border: `1px solid ${BORDER}`,
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)", overflowX: "auto" }}>
        {loading ? (
          <p style={{ padding: 40, textAlign: "center", color: MUTED, fontSize: 13 }}>Loading…</p>
        ) : error ? (
          <p role="alert" style={{ padding: 40, textAlign: "center", color: "#DC2626", fontSize: 13 }}>{error}</p>
        ) : rows.length === 0 ? (
          <p style={{ padding: 48, textAlign: "center", color: "#64748B", fontSize: 14, fontWeight: 600 }}>{copy.empty}</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 640 }}>
            <thead>
              <tr style={{ textAlign: "left", color: MUTED, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.6 }}>
                {["Stay", "Patient", "MRD", "Doctor", "Room / bed", "Since", "Status"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", borderBottom: `1px solid ${BORDER}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.stay_id} onClick={() => navigate(`/doctor/stays/${s.stay_id}`)}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#F8FAFC")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                  <td style={{ padding: "12px 16px", fontWeight: 700, color: "#0F172A" }}>{s.stay_number}</td>
                  <td style={{ padding: "12px 16px" }}>
                    {s.patient_name}
                    <div style={{ fontSize: 11, color: MUTED }}>
                      {[s.patient_age != null ? `${s.patient_age}y` : null, s.patient_gender].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td style={{ padding: "12px 16px" }}>{s.patient_mrd || "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{s.doctor_fullname}</td>
                  <td style={{ padding: "12px 16px" }}>{s.room_bed || "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{fmt(s.started_at)}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ padding: "3px 9px", borderRadius: 20, fontSize: 11, fontWeight: 600,
                      background: s.status === "ACTIVE" ? "#DCFCE7" : "#F1F5F9",
                      color: s.status === "ACTIVE" ? "#15803D" : "#475569" }}>
                      {s.status_display}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
