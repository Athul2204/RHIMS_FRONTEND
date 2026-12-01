// src/modules/nurse/pages/NurseTasksPage.jsx — time-ordered worklist, overdue in red
import { useCallback, useEffect, useState } from "react";
import { getNurseTasks } from "../../../api/clinicalApi";
import TaskCard from "../../../components/clinical/TaskCard";
import { PageHead, Tabs } from "../../../components/clinical/ui";

const TABS = [["due", "Due & overdue"], ["upcoming", "Upcoming"], ["done", "Done (24h)"]];

export default function NurseTasksPage() {
  const [tab, setTab] = useState("due");
  const [data, setData] = useState({ tasks: [], counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try { setData(await getNurseTasks({ state: tab })); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [tab]);

  useEffect(() => {
    load();
    const t = setInterval(() => load(true), 45000);      // keep the list fresh without losing the screen
    return () => clearInterval(t);
  }, [load]);

  const c = data.counts ?? {};
  const badge = { due: (c.overdue ?? 0) + (c.due ?? 0), upcoming: c.upcoming ?? 0 };

  return (
    <div className="page">
      <PageHead title="My Tasks">
        {c.overdue ? <span className="warn-count">{c.overdue} overdue</span> : null}
        {c.overdue ? " · " : ""}Any nurse in the branch can complete any task
      </PageHead>

      <Tabs label="Task filter" value={tab} onChange={setTab}
        tabs={TABS.map(([k, label]) => [k, label, badge[k] || null, k === "due" && (c.overdue ?? 0) > 0])} />

      {error && (
        <div role="alert" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "var(--bad-bg)", border: "1px solid var(--bad-line)", color: "var(--bad)", borderRadius: 6, marginBottom: 12, fontSize: 13 }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button className="btn btn-sm btn-danger" onClick={() => load()}>Retry</button>
        </div>
      )}
      {loading ? <p className="wl-empty">Loading tasks…</p>
        : data.tasks.length === 0 ? (
          <div className="wl"><div className="wl-empty">
            <b>{tab === "due" ? "Nothing due right now" : "No tasks here"}</b>
            {tab === "due" ? "New tasks appear here as they fall due." : "Tasks in this view will show up here."}
          </div></div>
        ) : (
          <div className="wl">
            {data.tasks.map((t) => <TaskCard key={t.task_id} task={t} onChanged={() => load(true)} />)}
          </div>
        )}
    </div>
  );
}
