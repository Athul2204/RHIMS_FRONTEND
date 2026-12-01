// src/modules/doctor/pages/PrintDischargeSummaryPage.jsx — Stage 8: A5 print of the discharge summary.
import { useParams } from "react-router-dom";
import DischargeSummaryDocument from "../../../components/clinical/DischargeSummaryDocument";

export default function PrintDischargeSummaryPage() {
  const { stayId } = useParams();
  return <DischargeSummaryDocument backTo={`/doctor/stays/${stayId}`} />;
}
