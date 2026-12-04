// src/modules/receptionist/pages/PrintPharmacyBillPage.jsx
// Pharmacy bill print for reception — same sheet as the pharmacist's,
// which follows the consultation-bill layout (components/print/BillSheet).
import { useParams } from "react-router-dom";
import { getPharmacyBillDetailForReception } from "../api/receptionApi";
import PharmacyBillPrintPage from "../../../components/print/PharmacyBillDocument";

export default function PrintPharmacyBillPage() {
  const { billId } = useParams();
  return <PharmacyBillPrintPage billId={billId} loadBill={getPharmacyBillDetailForReception} accent="#16A34A" />;
}
