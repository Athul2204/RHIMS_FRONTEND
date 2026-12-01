// src/modules/receptionist/pages/StayBillsPage.jsx — "Patient Bills": the ONE reception tab for a patient's stay bills.
// Reception reviews every bill, generates / issues the discharge bill, collects the money (cash / card / UPI, deposits applied)
// and releases the patient once the doctor has declared the discharge. Medicine bills and refunds stay with the pharmacy.
import StayBillsOverview from "../../../components/clinical/StayBillsOverview";

export default function StayBillsPage() {
  return <StayBillsOverview role="reception" canAct accent="#0EA5E9" />;
}
