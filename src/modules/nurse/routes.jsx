// src/modules/nurse/routes.jsx
import { Routes, Route, Navigate } from "react-router-dom";
import NurseDashboardPage from "./pages/NurseDashboardPage";
import NursePatientsPage  from "./pages/NursePatientsPage";
import NurseTasksPage     from "./pages/NurseTasksPage";
import NursePatientChartPage from "./pages/NursePatientChartPage";

export default function NurseRoutes() {
  return (
    <Routes>
      <Route index            element={<NurseDashboardPage />} />
      <Route path="patients"  element={<NursePatientsPage />} />
      <Route path="patients/:consultationId" element={<NursePatientChartPage />} />
      <Route path="tasks"     element={<NurseTasksPage />} />
      <Route path="*"         element={<Navigate to="/nurse" replace />} />
    </Routes>
  );
}
