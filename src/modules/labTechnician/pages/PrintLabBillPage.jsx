// src/modules/labTechnician/pages/PrintLabBillPage.jsx
// Lab bill print — same layout as the consultation bill (components/print/BillSheet).
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getLabBillDetail, getLabRequestDetail } from "../api/labApi";
import { groupLabRequestItems } from "../../../utils/labItemGrouping";
import { flattenFormError } from "../../../utils/formErrors";
import { PrintShell, BillSheet, BoxTable, TotalsBox, Stamp, inr } from "../../../components/print/BillSheet";

const AMBER = "#F59E0B";
const dateOnly = (v) => (v ? new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const dateTime = (v) => (v ? new Date(v).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

/** The printable sheet only — exported so it can be rendered / tested on its own. */
export function LabBillDocument({ bill, labRequest }) {
  const items = labRequest?.items || [];
  const isWalkin = labRequest?.is_walkin ?? false;
  const isPaid = bill.payment_status === "PAID";
  const patientName = (bill.patient_name || labRequest?.patient_name || "—") + (isWalkin ? " (Walk-in)" : "");
  const patientMrd = bill.patient_mrd || labRequest?.patient_mrd;
  const patientPhone = labRequest?.patient_phone;

  const subtotal = parseFloat(bill.subtotal || 0);
  const discount = parseFloat(bill.discount || 0);
  const total = parseFloat(bill.total_amount || 0);

  const rows = [];
  groupLabRequestItems(items).forEach((row) => {
    if (row.type === "group") {
      rows.push({
        key: `g-${row.groupId}`,
        cells: [
          <><b>{row.groupName}</b> <span style={{ fontSize: 9.5, color: "#64748B" }}>(Panel)</span></>,
          "—",
          row.groupPrice != null ? inr(row.groupPrice) : "—",
        ],
      });
      row.items.forEach((sub) => {
        rows.push({ key: `s-${sub.item_id}`, kind: "child", cells: [<span style={{ paddingLeft: 12 }}>{sub.test_name}</span>, sub.test_code, ""] });
      });
    } else {
      rows.push({
        key: `t-${row.item.item_id}`,
        cells: [row.item.test_name, row.item.test_code, row.item.test_price != null ? inr(row.item.test_price) : "—"],
      });
    }
  });

  return (
    <BillSheet
      orientation="portrait"
      branch={{ name: bill.branch_name, address: bill.branch_address, phone: bill.branch_phone }}
      title="Lab Bill"
      stamps={isPaid ? <Stamp color="#15803D">PAID</Stamp> : bill.payment_status ? <Stamp>{bill.payment_status}</Stamp> : null}
      left={[
        ["Bill No.", bill.bill_number],
        ...(patientMrd ? [["MRD No.", patientMrd]] : []),
        ["Patient Name", patientName],
        ...(patientPhone ? [["Phone", patientPhone]] : []),
      ]}
      right={[
        ["Date", dateOnly(bill.created_at)],
        ["Payment", bill.payment_method && bill.payment_method !== "NONE" ? bill.payment_method : "—"],
        ["Paid at", isPaid ? dateTime(bill.updated_at) : "—"],
      ]}
      note="This is a computer-generated bill; no signature required."
    >
      {rows.length > 0 && (
        <BoxTable
          columns={[
            { label: "Test" },
            { label: "Code", width: 70 },
            { label: "Rate", align: "right", width: 80 },
          ]}
          rows={rows}
        />
      )}
      <TotalsBox lines={[
        { label: "Subtotal", value: inr(subtotal) },
        ...(discount > 0 ? [{ label: "Discount", value: `− ${inr(discount)}`, color: "#DC2626" }] : []),
        { label: "Total Amount", value: inr(total), bold: true },
      ]} />
    </BillSheet>
  );
}

export default function PrintLabBillPage() {
  const { billId } = useParams();
  const [bill, setBill] = useState(null);
  const [labRequest, setLabRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const billData = await getLabBillDetail(billId);
        if (cancelled) return;
        setBill(billData);
        const requestId = billData?.lab_request;
        if (requestId) {
          const requestData = await getLabRequestDetail(requestId);
          if (!cancelled) setLabRequest(requestData);
        }
      } catch (e) {
        if (!cancelled) setError(flattenFormError(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [billId]);

  // This page is always opened via target="_blank" from the Lab Bills list,
  // so it's a brand-new tab with no history to pop — go to the list explicitly.
  return (
    <PrintShell loading={loading} error={error} ready={!!bill} accent={AMBER} backTo="/lab/bills" errorTitle="Failed to load bill.">
      {bill && <LabBillDocument bill={bill} labRequest={labRequest} />}
    </PrintShell>
  );
}
