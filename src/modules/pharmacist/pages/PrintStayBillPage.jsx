// src/modules/pharmacist/pages/PrintStayBillPage.jsx — Stage 6A: A5 print of a stay / treatment bill (Detailed or Summary).
import StayBillDocument from "../../../components/clinical/StayBillDocument";

export default function PrintStayBillPage() {
  return <StayBillDocument role="pharmacist" backTo="/pharmacy/stay-bills" />;
}
