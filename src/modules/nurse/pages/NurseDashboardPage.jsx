// src/modules/nurse/pages/NurseDashboardPage.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { getNursePatients } from "../api/nurseApi";
import { getNurseTasks, getNurseAlerts } from "../../../api/clinicalApi";
import AlertsCard from "../../../components/clinical/AlertsCard";
import { PageHead } from "../../../components/clinical/ui";

const Stat = ({ label, value, onClick, danger }) => (
  <button className="stat" onClick={onClick}>
    <span className={`stat-value${danger ? " is-bad" : ""}`}>{value}</span>
    <span className="stat-label">{label}</span>
  </button>
);

const Group = ({ title, children }) => (
  <section className="panel" aria-label={title}>
    <div className="panel-head"><h2 className="panel-title">{title}</h2></div>
    <div className="stats-cells">{children}</div>
  </section>
);

export default function NurseDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [counts, setCounts] = useState(null);
  const [taskCounts, setTaskCounts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getNursePatients()
      .then((d) => setCounts(d.counts ?? {}))
      .catch((e) => setError(e.message || "Failed to load."));
    getNurseTasks({ state: "due" }).then((d) => setTaskCounts(d.counts ?? {})).catch(() => {});
  }, []);

  const show = (v) => (counts ? (v ?? 0) : "…");

  const todayLabel = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const tasks = () => navigate("/nurse/tasks");
  const patients = () => navigate("/nurse/patients");

  return (
    <div className="page">
      <PageHead title={`Hello, ${user?.first_name || user?.username || "Nurse"}`}>{todayLabel}</PageHead>
      {error && <p role="alert" style={{ color: "var(--bad)", fontSize: 13, margin: "0 0 12px" }}>{error}</p>}
      <AlertsCard fetcher={getNurseAlerts} onOpen={(a) => navigate(`/nurse/patients/${a.consultation_id}`)} />
      <div className="stats">
        <Group title="Tasks">
          <Stat label="Overdue" value={taskCounts ? (taskCounts.overdue ?? 0) : "…"} onClick={tasks} danger={taskCounts?.overdue > 0} />
          <Stat label="Due now" value={taskCounts ? (taskCounts.due ?? 0) : "…"} onClick={tasks} />
          <Stat label="Upcoming (24h)" value={taskCounts ? (taskCounts.upcoming ?? 0) : "…"} onClick={tasks} />
        </Group>
        <Group title="Patients">
          <Stat label="Under observation" value={show(counts?.observation)} onClick={patients} />
          <Stat label="In-patients" value={show(counts?.in_patient)} onClick={patients} />
          <Stat label="OP in clinic" value={show(counts?.op_in_clinic)} onClick={patients} />
        </Group>
      </div>
    </div>
  );
}
