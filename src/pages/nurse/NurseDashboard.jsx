// src/pages/nurse/NurseDashboard.jsx
import DashboardLayout from "../../components/layout/DashboardLayout";
import NurseRoutes from "../../modules/nurse/routes";

export default function NurseDashboard() {
  return (
    <DashboardLayout>
      <NurseRoutes />
    </DashboardLayout>
  );
}
