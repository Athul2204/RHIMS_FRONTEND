// src/modules/receptionist/pages/PrintStayBillPage.jsx — Stage 6A (D30): reception views and prints stay bills, read-only.
import StayBillDocument from "../../../components/clinical/StayBillDocument";

export default function PrintStayBillPage() {
  return <StayBillDocument role="reception" backTo="/reception/stay-bills" />;
}
