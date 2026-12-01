import { useLocation } from "react-router-dom";
import ReceiptDocument from "../../../components/clinical/ReceiptDocument";
// Deposit receipts go back to Advance Deposits; a payment receipt printed from Patient Bills goes back there.
export default function PrintDepositReceiptPage() {
  const { state } = useLocation();
  return <ReceiptDocument role="reception" backTo={state?.backTo || "/reception/deposits"} />;
}
