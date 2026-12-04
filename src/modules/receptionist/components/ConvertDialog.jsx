import { useEffect, useState } from "react";
import { convertPrebooking, checkFollowUp } from "../api/receptionApi";
import { AmountReceivedField, ChangeDueNotice, changePayload, receivedProblem } from "../../../components/clinical/ChangeDueParts";
import { lookupChange } from "../../../api/changeDueApi";

const G       = "#16A34A";
const LIGHT_G = "#DCFCE7";

const Ico = ({ d, size = 16, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const inp = {
  padding: "9px 12px",
  borderRadius: "6px",
  border: "1.5px solid #E8EDF4",
  fontSize: "13px",
  color: "#1E293B",
  outline: "none",
  width: "100%",
  boxSizing: "border-box"
};

const label = {
  fontSize: "12px",
  fontWeight: 600,
  color: "#475569",
  marginBottom: "5px",
  display: "block"
};

export default function ConvertDialog({ booking, doctors = [], onClose, onConverted }) {
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [upiRef, setUpiRef] = useState("");
  // Stage 6C (internal): cash above the amount is remembered as change due and never printed
  const [received, setReceived] = useState("");
  const [pendingChange, setPendingChange] = useState(0);
  const [usePending, setUsePending] = useState(false);
  const [changeNotice, setChangeNotice] = useState(null);
  useEffect(() => {
    const pid = booking?.patient;
    if (pid) lookupChange({ patient_id: pid }).then(r => setPendingChange(parseFloat(r.pending_change_due) || 0)).catch(() => {});
  }, [booking]);
  const [converting, setConverting] = useState(false);
  const [err, setErr] = useState("");

  const [consultType, setConsultType] = useState(booking.consultation_type || "NEW");
  const [fee, setFee] = useState(String(booking.consultation_fee ?? "0"));
  const [revisitEligible, setRevisitEligible] = useState(false);
  const [revisitMessage, setRevisitMessage] = useState("");
  const [revisitChecking, setRevisitChecking] = useState(false);

  const alreadyPaid = booking.payment_status === "PAID";

  useEffect(() => {
    if (booking.patient && !alreadyPaid) {
      setRevisitChecking(true);
      // Free revisit is DEPARTMENT based -> check against this booking's doctor's department.
      checkFollowUp(booking.patient, {
        doctorId:      booking.doctor || undefined,
        guestDoctorId: !booking.doctor ? (booking.guest_doctor || undefined) : undefined,
      })
        .then(res => {
          const eligible = !!res.is_revisit_eligible;
          setRevisitEligible(eligible);
          setRevisitMessage(res.message || "");
          // Default to whatever type the booking was actually made as —
          // don't silently flip a "New Consultation" booking over to
          // "Free Revisit" just because the patient still happens to be
          // inside the revisit window at conversion time. The only time
          // we fall back to NEW is if the booking itself was REVISIT but
          // that window has since lapsed (same case the "Free Revisit"
          // button's disabled state below already guards against) —
          // reception can still switch types manually either way.
          const bookedType = booking.consultation_type || "NEW";
          if (bookedType === "REVISIT" && eligible) {
            setConsultType("REVISIT");
            setFee("0");
          } else {
            setConsultType("NEW");
            setFee(String(booking.consultation_fee ?? "0"));
          }
        })
        .catch(() => {})
        .finally(() => setRevisitChecking(false));
    } else {
      setConsultType(booking.consultation_type || "NEW");
      setFee(String(booking.consultation_fee ?? "0"));
    }
  }, [booking, alreadyPaid]);

  const handleConsultTypeChange = (type) => {
    setConsultType(type);
    if (type === "REVISIT") {
      setFee("0");
    } else {
      // Look up live rate for registered doctor, otherwise fallback to booking rate
      const doc = doctors.find(d => d.id === booking.doctor && d.doctor_type !== "guest");
      if (doc) {
        setFee(String(doc.consultation_fee ?? "0"));
      } else {
        setFee(String(booking.consultation_fee ?? "0"));
      }
    }
  };

  const handleConvert = async () => {
    setErr("");
    if (!alreadyPaid && !isFreeConversion && paymentMethod === "UPI" && !upiRef.trim()) {
      setErr("UPI reference is required.");
      return;
    }
    if (!alreadyPaid && consultType === "NEW" && (fee === "" || isNaN(parseFloat(fee)) || parseFloat(fee) < 0)) {
      setErr("Please enter a valid consultation fee.");
      return;
    }

    setConverting(true);
    try {
      const payload = alreadyPaid
        ? {}
        : isFreeConversion
        ? {
            // Nothing to collect — auto-settle so the booking doesn't sit
            // around as "pending payment" for a ₹0 free revisit.
            payment_method: "CASH",
            collect_payment: true,
            consultation_type: consultType,
            consultation_fee: 0
          }
        : {
            // Converting always collects payment on the spot now — there's
            // no more "leave it Pending" path here. A converted prebooking
            // is created (and marked) Paid immediately with the chosen
            // method, same as how a walk-in New Bill works.
            payment_method: paymentMethod,
            collect_payment: true,
            ...(paymentMethod === "UPI" && { upi_reference: upiRef.trim() }),
            ...changePayload({ method: paymentMethod, value: received, usePending }),
            consultation_type: consultType,
            consultation_fee: consultType === "REVISIT" ? 0 : parseFloat(fee)
          };
      const res = await convertPrebooking(booking.prebooking_id, payload);
      onConverted?.();
      if (res?.change_due_notice) { setChangeNotice(res.change_due_notice); return; }   // show "Return ₹X", close on Done
      onClose();
    } catch (e) {
      const data = e.response?.data;
      setErr(data ? Object.values(data).flat().join(" ") : (e.message || "Failed to convert."));
    } finally {
      setConverting(false);
    }
  };

  // Lock fee to read-only for revisits, or for NEW consultations with registered doctors (fixed live rate validation)
  const isFeeReadOnly = alreadyPaid || consultType === "REVISIT" || (consultType === "NEW" && !!booking.doctor);

  const inr = (n) => `₹${(Number.isFinite(n) ? n : 0).toLocaleString("en-IN")}`;
  const consultationFeeNum = parseFloat(fee) || 0;
  // REVISIT never carries a registration component, regardless of what the
  // booking originally computed — mirrors ConsultationPreBooking.compute_registration_fee().
  const registrationFee = consultType === "REVISIT" ? 0 : parseFloat(booking.pending_registration_fee ?? 0);
  const totalDue = consultationFeeNum + registrationFee;
  // Nothing to charge — e.g. a free revisit — so there's no payment to collect or method to pick.
  const isFreeConversion = !alreadyPaid && totalDue === 0;


  const recvProblem = (!alreadyPaid && !isFreeConversion) ? receivedProblem({ method: paymentMethod, due: totalDue, value: received, pending: pendingChange, usePending }) : "";
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px" }}>
      <ChangeDueNotice notice={changeNotice} onClose={() => { setChangeNotice(null); onClose(); }} />
      <div style={{ background: "#fff", borderRadius: "8px", padding: "24px", maxWidth: "440px", width: "100%" }}>
        <h2 style={{ fontSize: "17px", fontWeight: 700, color: "#0F172A", margin: "0 0 6px" }}>Convert to Bill</h2>
        <p style={{ fontSize: "13px", color: "#64748B", margin: "0 0 16px" }}>
          {booking.patient_name} · Dr. {booking.doctor_display_name ?? "—"}
        </p>

        {revisitChecking ? (
          <p style={{ fontSize: "12px", color: "#94A3B8", marginBottom: "16px" }}>Checking revisit eligibility…</p>
        ) : (
          (alreadyPaid || !booking.patient) ? (
            <div style={{ marginBottom: "16px" }}>
              <label style={label}>Consultation Type</label>
              <p style={{ fontSize: "12.5px", color: "#475569", margin: "0 0 4px", fontWeight: 600 }}>
                {booking.consultation_type === "REVISIT" ? "Free Revisit" : "New Consultation"}
              </p>
              <p style={{ fontSize: "11px", color: "#94A3B8", margin: 0 }}>
                {alreadyPaid
                  ? "Already paid when booked — the consultation type was fixed at booking time. Cancel and rebook to change it."
                  : "New, not-yet-registered patient — free revisit is only available for a registered patient with a recent New consultation in the same department."}
              </p>
            </div>
          ) : (
            <div style={{ marginBottom: "16px" }}>
              <label style={label}>Consultation Type</label>
              <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
                <button type="button" onClick={() => handleConsultTypeChange("NEW")}
                  style={{
                    flex: 1, padding: "9px", borderRadius: "6px",
                    border: consultType === "NEW" ? `1.5px solid ${G}` : "1.5px solid #E8EDF4",
                    background: consultType === "NEW" ? LIGHT_G : "#fff",
                    color: consultType === "NEW" ? G : "#64748B",
                    fontSize: "12.5px", fontWeight: 600, cursor: "pointer"
                  }}>
                  New Consultation
                </button>
                <button type="button" onClick={() => revisitEligible && handleConsultTypeChange("REVISIT")}
                  disabled={!revisitEligible}
                  title={revisitEligible ? "" : (revisitMessage || "No active revisit window")}
                  style={{
                    flex: 1, padding: "9px", borderRadius: "6px",
                    border: consultType === "REVISIT" ? `1.5px solid ${G}` : "1.5px solid #E8EDF4",
                    background: consultType === "REVISIT" ? LIGHT_G : "#fff",
                    color: !revisitEligible ? "#CBD5E1" : consultType === "REVISIT" ? G : "#64748B",
                    fontSize: "12.5px", fontWeight: 600, cursor: revisitEligible ? "pointer" : "not-allowed"
                  }}>
                  Free Revisit
                </button>
              </div>
              <p style={{ fontSize: "11px", color: revisitEligible ? "#15803D" : "#94A3B8", margin: "4px 0 0" }}>
                {revisitEligible
                  ? (revisitMessage || "Patient is eligible for a FREE revisit consultation.")
                  : (revisitMessage || "Not eligible for a free revisit — defaults to New Consultation.")}
              </p>
            </div>
          )
        )}

        {/* Fee preview/edit */}
        <div style={{ marginBottom: "16px" }}>
          <label style={label}>Consultation Fee (₹)</label>
          <input
            type="number"
            min="0"
            style={{ ...inp, ...(isFeeReadOnly ? { background: "#F8FAFC", color: "#94A3B8", cursor: "not-allowed" } : {}) }}
            value={fee}
            onChange={e => !isFeeReadOnly && setFee(e.target.value)}
            readOnly={isFeeReadOnly}
            placeholder={consultType === "REVISIT" ? "Free revisit — locked at ₹0" : "Enter fee"}
          />
          {!alreadyPaid && consultType === "NEW" && !!booking.doctor && (
            <p style={{ fontSize: "10.5px", color: "#94A3B8", marginTop: "4px" }}>
              Fixed rate for registered doctor profile.
            </p>
          )}
        </div>

        {!alreadyPaid && registrationFee > 0 && (
          <div style={{ background: "#F8FAFC", border: "1px solid #E8EDF4", borderRadius: "6px", padding: "12px 14px", marginBottom: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#475569", marginBottom: "6px" }}>
              <span>Consultation fee</span>
              <span>{inr(consultationFeeNum)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#475569", marginBottom: "6px" }}>
              <span>MRD registration fee <span style={{ color: "#94A3B8" }}>(new patient)</span></span>
              <span>{inr(registrationFee)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", fontWeight: 700, color: "#0F172A", marginTop: "8px", paddingTop: "8px", borderTop: "1px solid #E8EDF4" }}>
              <span>Total due</span>
              <span>{inr(totalDue)}</span>
            </div>
          </div>
        )}

        {alreadyPaid ? (
          <div style={{ background: LIGHT_G, color: "#15803D", borderRadius: "6px", padding: "10px 12px", fontSize: "13px", marginBottom: "16px" }}>
            Already paid — the bill will be created as paid, no charge at the counter.
          </div>
        ) : isFreeConversion ? (
          <div style={{ background: LIGHT_G, color: "#15803D", borderRadius: "6px", padding: "10px 12px", fontSize: "13px", marginBottom: "16px" }}>
            No charge for this visit — the bill will be created and marked paid automatically.
          </div>
        ) : (
          <div style={{ marginBottom: "16px" }}>
            <label style={label}>Payment method</label>
            <select style={inp} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="UPI">UPI</option>
            </select>
            {paymentMethod === "UPI" && (
              <input style={{ ...inp, marginTop: "8px" }} placeholder="UPI reference number" value={upiRef} onChange={e => setUpiRef(e.target.value)} />
            )}
            <AmountReceivedField method={paymentMethod} due={totalDue} value={received} onChange={setReceived} pending={pendingChange} usePending={usePending} onUsePending={setUsePending} />
            <p style={{ fontSize: "11px", color: "#94A3B8", margin: "8px 0 0" }}>
              Payment is collected now — the bill is created as Paid.
            </p>
          </div>
        )}

        {err && (
          <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626", borderRadius: "6px", padding: "10px 12px", marginBottom: "14px", fontSize: "13px" }}>{err}</div>
        )}

        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={onClose} style={{ flex: 1, padding: "11px", borderRadius: "6px", border: "1.5px solid #E8EDF4", background: "#fff", color: "#475569", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
          <button onClick={handleConvert} disabled={converting || revisitChecking || !!recvProblem}
            style={{ flex: 1, padding: "11px", borderRadius: "6px", border: "none", background: converting ? "#D1D5DB" : G, color: "#fff", fontSize: "13px", fontWeight: 700, cursor: (converting || revisitChecking) ? "not-allowed" : "pointer" }}>
            {converting
              ? "Converting…"
              : isFreeConversion
              ? "Convert — Free"
              : (!alreadyPaid ? `Convert — ${inr(totalDue)}` : "Convert")}
          </button>
        </div>
      </div>
    </div>
  );
}