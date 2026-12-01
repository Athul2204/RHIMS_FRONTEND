// src/modules/pharmacist/routes.jsx - UPDATED (DispensePage removed)
// ✅ DispensePage functionality now integrated into BillsPage detail view
// ✅ All other pages remain intact

import { Routes, Route, Navigate } from "react-router-dom";
import PharmacistDashboardPage  from "./pages/PharmacistDashboardPage";
import PrescriptionsPage        from "./pages/PrescriptionsPage";
import PrescriptionDetailPage   from "./pages/PrescriptionDetailPage";
import MedicinesPage            from "./pages/MedicinesPage";
import StockPage                from "./pages/StockPage";
import StockBillsPage           from "./pages/StockBillsPage";
import SuppliesPage              from "./pages/SuppliesPage";
import GeneralItemsPage         from "./pages/GeneralItemsPage";
import BillsPage                from "./pages/BillsPage";
import PrintBillPage            from "./pages/PrintBillPage";
import MonthlyDispensePage      from "./pages/MonthlyDispensePage";
import LateEntriesPage          from "./pages/LateEntriesPage";
import ControlledRegisterPage   from "./pages/ControlledRegisterPage";
import ShortagesPage            from "./pages/ShortagesPage";
import TreatmentBillsPage       from "./pages/TreatmentBillsPage";
import StayServiceChargesPage   from "./pages/StayServiceChargesPage";
import StayBillsPage            from "./pages/StayBillsPage";
import DischargesPage            from "./pages/DischargesPage";
import PrintStayBillPage        from "./pages/PrintStayBillPage";
import SettlementPage           from "./pages/SettlementPage";
import PrintReceiptPage         from "./pages/PrintReceiptPage";
import ChangeDueRolePage        from "./pages/ChangeDueRolePage";
import CreditAccountsRolePage   from "./pages/CreditAccountsRolePage";
import ReconciliationPage       from "./pages/ReconciliationPage";

export default function PharmacistRoutes() {
  return (
    <Routes>
      <Route index                              element={<PharmacistDashboardPage />} />
      <Route path="prescriptions"              element={<PrescriptionsPage />} />
      <Route path="prescriptions/:billId"      element={<PrescriptionDetailPage />} />
      <Route path="medicines"                  element={<MedicinesPage />} />
      <Route path="stock"                      element={<StockPage />} />
      <Route path="stock-bills"                element={<StockBillsPage />} />
      <Route path="supplies"                   element={<SuppliesPage />} />
      <Route path="general-items"              element={<GeneralItemsPage />} />
      <Route path="bills"                      element={<BillsPage />} />
      <Route path="bills/print/:billId"        element={<PrintBillPage />} />
      <Route path="monthly-report"             element={<MonthlyDispensePage />} />
      <Route path="late-entries"               element={<LateEntriesPage />} />
      <Route path="controlled-drugs"           element={<ControlledRegisterPage />} />
      <Route path="shortages"                  element={<ShortagesPage />} />
      <Route path="treatment-bills"            element={<TreatmentBillsPage />} />
      <Route path="stay-charges"               element={<StayServiceChargesPage />} />
      <Route path="stay-bills"                 element={<StayBillsPage />} />
      <Route path="discharges"                 element={<DischargesPage />} />
      <Route path="stay-bills/print/:billId"   element={<PrintStayBillPage />} />
      <Route path="settlement"                 element={<SettlementPage />} />
      <Route path="settlement/:consultationId" element={<SettlementPage />} />
      <Route path="change-due"                 element={<ChangeDueRolePage />} />
      <Route path="credit"                     element={<CreditAccountsRolePage />} />
      <Route path="reconciliation"             element={<ReconciliationPage />} />
      <Route path="receipt/:paymentId"         element={<PrintReceiptPage />} />
      <Route path="*"                          element={<Navigate to="/pharmacy" replace />} />
    </Routes>
  );
}