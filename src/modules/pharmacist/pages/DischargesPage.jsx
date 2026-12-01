// src/modules/pharmacist/pages/DischargesPage.jsx — Stage 8: discharges waiting for payment (pharmacy).
import DischargeBoard from "../../../components/clinical/DischargeBoard";

export default function DischargesPage() {
  return <DischargeBoard settlementPath={(consultationId) => `/pharmacy/settlement/${consultationId}`} />;
}
