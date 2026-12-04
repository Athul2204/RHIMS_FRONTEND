// src/modules/pharmacist/pages/PrintBillPage.jsx
// Pharmacy bill print for the pharmacist — same sheet as reception's,
// which follows the consultation-bill layout (components/print/BillSheet).
import { useParams } from "react-router-dom";
import { getBillDetail } from "../api/pharmacistApi";
import PharmacyBillPrintPage from "../../../components/print/PharmacyBillDocument";

export default function PrintBillPage() {
  const { billId } = useParams();
  return <PharmacyBillPrintPage billId={billId} loadBill={getBillDetail} accent="#8B5CF6" />;
}
