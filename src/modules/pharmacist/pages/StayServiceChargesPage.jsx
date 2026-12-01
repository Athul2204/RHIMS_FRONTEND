// src/modules/pharmacist/pages/StayServiceChargesPage.jsx — Stage 5B: held doctor-visit / nursing charges; the pharmacist may void.
import StayChargesOverview from "../../../components/clinical/StayChargesOverview";

export default function StayServiceChargesPage() {
  return <StayChargesOverview canVoid accent="#16A34A" />;
}
