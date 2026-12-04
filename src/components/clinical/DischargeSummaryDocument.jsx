// src/components/clinical/DischargeSummaryDocument.jsx — Stage 8: A5, English-only discharge summary print (D51 / D62).
// Laid out like the consultation bill (components/print/BillSheet): same masthead, info grid and boxed table.
// A clinical document: it shows NO prices or bill figures (R15).
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getDischargeDocument } from "../../api/dischargeApi";
import { PrintShell, BillSheet, BoxTable, Stamp, SectionLabel, Small, BodyText as Text } from "../print/BillSheet";

const dateOnly = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const dateTime = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const OUTCOME = { DISCHARGED: "Discharged", LAMA: "Left against medical advice", REFERRED: "Referred to another hospital", DECEASED: "Deceased" };
const FREQ = { STAT: "Once now", ONCE: "Once", OD: "Once a day", BD: "Twice a day", TDS: "Three times a day", QID: "Four times a day",
  Q1H: "Every hour", Q4H: "Every 4 hours", Q6H: "Every 6 hours", Q8H: "Every 8 hours", Q12H: "Every 12 hours", HS: "At bedtime", SOS: "When needed" };

/** The printable sheet only — exported so it can be rendered / tested on its own. */
export function DischargeSummarySheet({ doc }) {
  const { hospital, patient, stay, summary, medicines } = doc;

  const left = [
    ["Patient Name", patient.name],
    ["MRD No.", patient.mrd_number || "—"],
    ["Age / Sex", [patient.age != null ? `${patient.age} y` : null, patient.gender].filter(Boolean).join(" / ") || "—"],
    ["Doctor", doc.doctor || "—"],
  ];
  const right = [
    ["Stay", `${stay.stay_number}${stay.room_bed ? ` · ${stay.room_bed}` : ""}`],
    ["Admitted", dateTime(stay.admitted_at)],
    [doc.is_final ? "Left on" : "Status", doc.is_final ? dateTime(stay.ended_at) : "In hospital"],
    ["Outcome", OUTCOME[stay.outcome] || "—"],
  ];

  return (
    <BillSheet
      orientation="portrait"
      repeatHeader
      branch={hospital}
      title="Discharge Summary"
      stamps={!doc.is_final ? <Stamp>DRAFT — not yet discharged</Stamp> : null}
      left={left}
      right={right}
      signatures={["Patient / relative", `Doctor${doc.doctor ? ` — ${doc.doctor}` : ""}`]}
      footerText="Computer-generated discharge summary"
    >
      <SectionLabel>Diagnosis</SectionLabel>
      <Text>{summary.diagnosis}</Text>
      <SectionLabel>Course in hospital</SectionLabel>
      <Text>{summary.course}</Text>

      {medicines.length > 0 && (
        <>
          <SectionLabel>Medicines at discharge</SectionLabel>
          <BoxTable
            columns={[
              { label: "Medicine" },
              { label: "Dose", width: 60 },
              { label: "How often", width: 90 },
              { label: "Days", align: "right", width: 40 },
            ]}
            rows={medicines.map((m, i) => ({
              key: i,
              cells: [
                <>
                  <b>{m.name}</b>
                  {(m.route || m.meal_timing || m.instructions) && (
                    <Small>{[m.route, m.meal_timing, m.instructions].filter(Boolean).join(" · ")}</Small>
                  )}
                </>,
                m.dose || "—", FREQ[m.frequency] || m.frequency || "—", m.duration_days ?? "—",
              ],
            }))}
          />
        </>
      )}

      {summary.advice && (<><SectionLabel>Advice</SectionLabel><Text>{summary.advice}</Text></>)}
      {summary.follow_up_date && (<><SectionLabel>Follow-up</SectionLabel><Text><b>{dateOnly(summary.follow_up_date)}</b></Text></>)}
    </BillSheet>
  );
}

export default function DischargeSummaryDocument({ backTo }) {
  const { stayId } = useParams();
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { getDischargeDocument(stayId).then(setDoc).catch((e) => setError(e.message)); }, [stayId]);

  return (
    <PrintShell
      loading={!doc && !error} error={error} ready={!!doc} backTo={backTo}
      orientation="portrait" pageNumbers pageFooterLeft="Computer-generated document"
      sizes={["A5", "A4"]} sizeKey="discharge-summary" errorTitle="Failed to load discharge summary."
    >
      {doc && <DischargeSummarySheet doc={doc} />}
    </PrintShell>
  );
}
