// src/components/clinical/StayBillsOverview.jsx — Stage 6A: running stay account, daily interim bills, discharge bill.
// Pharmacist: review + issue day bills, generate / issue the discharge bill. Reception: the same screen, read-only (D30).
// Payments are collected on the Collect Payment page (Stage 6B); "Paid so far" is the ledger sum plus any unused deposit.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { generateDischargeBill, getStayAccount, getStayList, issueStayBill } from "../../api/stayBillsApi";
import { completeDischarge, getDischarge, prepareDischargeBill } from "../../api/dischargeApi";
import SettlementPanel from "./SettlementPanel";
import WaiverRequestModal from "./WaiverRequestModal";
import useSafeSubmit from "./useSafeSubmit";
import { Chip, Modal, SaveStatus, bigBtn, fmtDateTime } from "./ui";
import { CreditTag, RequestCreditDialog, creditable } from "./CreditParts";

const money = (v) => `₹${Number(v ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const STATUS_CHIP = { OPEN: "DUE", DRAFT: "PENDING", COMPLETED: "UPCOMING", PAID: "DONE", CANCELLED: "CANCELLED" };
const STATUS_TEXT = { OPEN: "Open (today)", DRAFT: "Awaiting review", COMPLETED: "Issued", PAID: "Paid", CANCELLED: "Cancelled" };

const Tile = ({ label, value, tone }) => (
  <div style={{ flex: "1 1 130px", padding: "10px 12px", border: "1px solid #E2E8F0", borderRadius: 6, background: "#fff" }}>
    <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>{label}</div>
    <div style={{ fontSize: 17, fontWeight: 700, color: tone || "#0F172A" }}>{value}</div>
  </div>
);

function JobBanner({ job }) {
  if (!job) return null;
  const bad = job.status === "FAILED";
  const never = job.status === "NEVER_RUN";
  return (
    <div style={{ margin: "0 0 12px", padding: "8px 12px", borderRadius: 8, fontSize: 12.5, border: `1px solid ${bad ? "#FCA5A5" : never ? "#FDE68A" : "#E2E8F0"}`,
      background: bad ? "#FEF2F2" : never ? "#FFFBEB" : "#F8FAFC", color: bad ? "#B91C1C" : "#475569" }}>
      Midnight job: {never ? "has not run yet — check the cron line (see clinical/SCHEDULING.md)" : `${job.status === "OK" ? "OK" : "FAILED"} · last run ${fmtDateTime(job.last_run_at)} · ${job.summary}`}
    </div>
  );
}

function ConfirmModal({ title, body, confirmLabel, onClose, onConfirm }) {
  const submit = useSafeSubmit(onConfirm);
  const go = async () => { const r = await submit.run(); if (r) onClose(true); };
  return (
    <Modal title={title} onClose={() => !submit.busy && onClose(false)} width={440}>
      <p style={{ fontSize: 13, color: "#475569", margin: "0 0 8px" }}>{body}</p>
      <SaveStatus {...submit} onRetry={go} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
        <button onClick={() => onClose(false)} disabled={submit.busy} style={bigBtn("#fff", "#64748B", { border: "1px solid #E2E8F0" })}>Cancel</button>
        <button onClick={go} disabled={submit.busy} style={bigBtn("#16A34A", "#fff")}>{submit.busy ? "Saving…" : confirmLabel}</button>
      </div>
    </Modal>
  );
}

// The doctor DECLARES the discharge; reception bills it, collects the money and lets the patient leave.
function DischargeBox({ stayId, consultationId, patientName, accent, onChanged }) {
  const [snap, setSnap] = useState(null);
  const [error, setError] = useState("");
  const [waiving, setWaiving] = useState(false);
  const prepare = useSafeSubmit(() => prepareDischargeBill(stayId));
  const release = useSafeSubmit(() => completeDischarge(stayId));
  const load = useCallback(async () => {
    try { setSnap(await getDischarge(stayId)); setError(""); } catch (e) { setError(e.message); }
  }, [stayId]);
  useEffect(() => { setSnap(null); load(); }, [load]);

  if (error) return <p role="alert" style={{ color: "#B91C1C", fontSize: 12.5 }}>{error}</p>;
  if (!snap) return null;
  const req = snap.request;
  const declared = req?.status === "INITIATED";
  const left = snap.stay_status !== "ACTIVE" || req?.status === "COMPLETED";
  const finalIssued = snap.gate?.checks?.[0]?.final_issued;
  const pending = Number(snap.gate?.pending_total ?? 0);
  const refresh = () => { load(); onChanged?.(); };
  const doPrepare = async () => { if (await prepare.run({})) refresh(); };
  const doRelease = async () => { if (await release.run({})) refresh(); };
  const box = { margin: "14px 0", padding: 12, borderRadius: 8, border: "1px solid #E2E8F0", background: "#F8FAFC" };

  if (left) return <div style={{ ...box, background: "#F0FDF4", borderColor: "#BBF7D0" }}><b style={{ color: "#15803D" }}>Patient released</b> · {snap.stay_status}</div>;
  if (!declared) return (
    <div style={box}>
      <b style={{ fontSize: 13 }}>Discharge</b>
      <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>The doctor has not declared a discharge yet. You can review the bills and take payments now; the patient can leave only after the doctor declares it.</p>
    </div>
  );
  return (
    <div style={{ ...box, background: "#FFFBEB", borderColor: "#FDE68A" }}>
      <b style={{ fontSize: 13.5 }}>Doctor has declared: {req.outcome_label}</b>
      {snap.blockers.length > 0 && <div style={{ fontSize: 12.5, color: "#B45309", margin: "6px 0" }}>{snap.blockers.map((b, i) => <div key={i}>• {b}</div>)}</div>}
      {snap.blockers.length === 0 && <p style={{ margin: "4px 0 6px", fontSize: 12.5, color: "#15803D" }}>Everything is clear. The patient can be released.</p>}
      <SaveStatus {...prepare} onRetry={doPrepare} />
      <SaveStatus {...release} onRetry={doRelease} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
        {snap.can_prepare_bill && <button onClick={doPrepare} disabled={prepare.busy} style={bigBtn(accent, "#fff")}>{prepare.busy ? "Issuing…" : "Generate & issue discharge bill"}</button>}
        {finalIssued && pending > 0 && <button onClick={() => setWaiving(true)} style={bigBtn("#fff", "#7C3AED", { border: "1.5px solid #C4B5FD" })}>Ask manager to waive</button>}
        <button onClick={doRelease} disabled={!snap.can_complete || release.busy} style={bigBtn("#16A34A", "#fff", { opacity: snap.can_complete ? 1 : 0.5 })}>{release.busy ? "Releasing…" : `Release patient — ${req.outcome_label}`}</button>
      </div>
      {waiving && <WaiverRequestModal consultationId={consultationId} patientName={patientName} pending={snap.gate.pending_total} onClose={() => setWaiving(false)} onDone={() => { setWaiving(false); refresh(); }} />}
    </div>
  );
}

function AccountDetail({ consultationId, role, canAct, accent, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [creditDlg, setCreditDlg] = useState(false);
  const navigate = useNavigate();
  const printBase = role === "reception" ? "/reception/stay-bills/print" : "/pharmacy/stay-bills/print";

  const load = useCallback(async () => {
    try { setData(await getStayAccount(consultationId, role)); setError(""); } catch (e) { setError(e.message); }
  }, [consultationId, role]);
  useEffect(() => { setData(null); load(); }, [load]);

  if (error) return <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>;
  if (!data) return <p style={{ color: "#64748B", fontSize: 13 }}>Loading…</p>;
  const s = data.stay.summary;
  const hasFinal = !!s.final_bill_id;
  const finalIssued = s.final_status === "COMPLETED" || s.final_status === "PAID";
  const done = (r) => { setConfirm(null); if (r) { load(); onChanged?.(); } };

  return (
    <div>
      <h3 style={{ margin: "0 0 2px", fontSize: 16 }}>{data.stay.patient_name} <span style={{ fontWeight: 500, color: "#64748B", fontSize: 13 }}>· {data.stay.stay_number}</span></h3>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "#64748B" }}>Admitted {fmtDateTime(data.stay.started_at)} · {data.stay.status}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <Tile label="Issued bills" value={money(s.billed_issued)} />
        <Tile label="Open day bills" value={money(s.billed_open)} />
        <Tile label="Held (visits + nursing)" value={money(s.held)} tone="#B45309" />
        <Tile label="Paid so far" value={money(s.paid)} tone="#15803D" />
        <Tile label="Balance now" value={money(s.balance)} tone={Number(s.balance) > 0 ? "#B91C1C" : "#15803D"} />
        <Tile label="Projected at discharge" value={money(s.projected)} />
      </div>
      <p style={{ margin: "0 0 12px", fontSize: 12, color: "#64748B" }}>
        Held charges ({money(s.held_doctor_visits)} doctor visits, {money(s.held_nursing)} nursing) are added only on the discharge bill.
      </p>

      {(role === "pharmacist" || role === "reception") && creditable(data.bills).length > 0 && (
        <button onClick={() => setCreditDlg(true)} style={bigBtn("#fff", "#92400E", { border: "1px solid #FCD34D", minHeight: 34, padding: "2px 12px", fontSize: 12.5, marginBottom: 10 })}>Request credit</button>
      )}
      {creditDlg && <RequestCreditDialog bills={creditable(data.bills)} onClose={(r) => { setCreditDlg(false); if (r) { load(); onChanged?.(); } }} />}

      <JobBanner job={data.job} />

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ background: "#F8FAFC", textAlign: "left" }}>
            {["Bill", "Day", "Status", "Total", "Paid", "Balance", ""].map((h) => (
              <th key={h} style={{ padding: "7px 8px", fontSize: 11, color: "#64748B", borderBottom: "1px solid #E2E8F0", textAlign: ["Total", "Paid", "Balance"].includes(h) ? "right" : "left" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.bills.length === 0 && <tr><td colSpan={7} style={{ padding: 14, color: "#94A3B8" }}>No bills yet — charges appear here as nurses record them.</td></tr>}
          {data.bills.map((b) => {
            const issuable = canAct && b.kind !== "FINAL" && ((b.kind === "INTERIM" && b.status === "DRAFT") || (b.kind !== "INTERIM" && ["OPEN", "DRAFT"].includes(b.status)));
            const issueFinal = canAct && b.kind === "FINAL" && b.status === "DRAFT";
            return (
              <tr key={b.bill_id} style={{ borderBottom: "1px solid #F1F5F9", opacity: b.status === "CANCELLED" ? 0.55 : 1 }}>
                <td style={{ padding: "8px" }}><b>{b.bill_number}</b><div style={{ fontSize: 11, color: "#64748B" }}>{b.title}</div></td>
                <td style={{ padding: "8px" }}>{b.period_start || b.bill_date}</td>
                <td style={{ padding: "8px" }}>
                  <Chip state={STATUS_CHIP[b.status]}>{STATUS_TEXT[b.status] || b.status}</Chip>
                  {b.revised_after_issue && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: "#B45309" }}>REVISED</span>}
                  <CreditTag credit={b.credit} />
                </td>
                <td style={{ padding: "8px", textAlign: "right" }}>{money(b.total_amount)}</td>
                <td style={{ padding: "8px", textAlign: "right" }}>{money(b.paid)}</td>
                <td style={{ padding: "8px", textAlign: "right", fontWeight: 600 }}>{money(b.balance)}</td>
                <td style={{ padding: "8px", textAlign: "right", whiteSpace: "nowrap" }}>
                  {b.status !== "CANCELLED" && ["summary", "detailed"].map((l) => (
                    <button key={l} onClick={() => navigate(`${printBase}/${b.bill_id}?layout=${l}`)}
                      style={bigBtn("#fff", "#475569", { minHeight: 32, padding: "2px 10px", fontSize: 12, border: "1px solid #CBD5E1", marginRight: 4 })}>{l === "summary" ? "Summary" : "Detailed"}</button>
                  ))}
                  {issuable && <button onClick={() => setConfirm({ title: `Issue ${b.bill_number}`, label: "Issue bill",
                    body: "After it is issued this bill never gets a new line. Later entries for this day go on the next bill, marked as late entries.",
                    run: () => issueStayBill(b.bill_id) })} style={bigBtn(accent, "#fff", { minHeight: 32, padding: "2px 12px", fontSize: 12 })}>Review &amp; issue</button>}
                  {issueFinal && <button onClick={() => setConfirm({ title: `Issue ${b.bill_number}`, label: "Issue discharge bill",
                    body: "The discharge bill takes over every medicine, procedure and item still on an open day bill (those bills are cancelled), adds the held doctor-visit and nursing charges, and locks them. The patient then pays ONE bill.",
                    run: () => issueStayBill(b.bill_id) })} style={bigBtn(accent, "#fff", { minHeight: 32, padding: "2px 12px", fontSize: 12 })}>Issue</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {data.held_lines.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B", marginBottom: 4 }}>HELD — NOT YET BILLED</div>
          {data.held_lines.map((h, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "3px 0", borderBottom: "1px dashed #E2E8F0" }}>
              <span>{h.date} · {h.description}</span><span>{money(Number(h.unit_price) * Number(h.quantity))}</span>
            </div>
          ))}
        </div>
      )}

      {canAct && !hasFinal && data.stay.status === "ACTIVE" && (
        <div style={{ marginTop: 16 }}>
          <button onClick={() => setConfirm({ title: "Generate discharge bill", label: "Generate",
            body: "Creates a draft discharge bill for the whole stay. Nothing is locked until you issue it.", run: () => generateDischargeBill(consultationId) })}
            style={bigBtn(accent, "#fff")}>Generate discharge bill</button>
        </div>
      )}
      {hasFinal && !finalIssued && <p style={{ fontSize: 12, color: "#64748B", marginTop: 10 }}>A draft discharge bill exists. Issue it from the table above.</p>}
      {canAct && role === "reception" && (
        <>
          <DischargeBox stayId={data.stay.stay_id} consultationId={consultationId} patientName={data.stay.patient_name} accent={accent}
            onChanged={() => { load(); onChanged?.(); }} />
          <div style={{ marginTop: 14 }}>
            <SettlementPanel consultationId={consultationId} accent={accent} role="reception" receiptBase="/reception/deposits/receipt" backTo="/reception/stay-bills" />
          </div>
        </>
      )}
      {canAct && role !== "reception" && <div style={{ marginTop: 14 }}><button onClick={() => navigate(`/pharmacy/settlement/${consultationId}`)} style={bigBtn("#fff", accent, { border: `1px solid ${accent}` })}>Collect payment / refunds</button></div>}
      {!canAct && <p style={{ fontSize: 12, color: "#94A3B8", marginTop: 14 }}>View only. Payments are collected at the pharmacy; deposits can be taken under Advance Deposits.</p>}

      {confirm && <ConfirmModal title={confirm.title} body={confirm.body} confirmLabel={confirm.label} onConfirm={confirm.run} onClose={done} />}
    </div>
  );
}

export default function StayBillsOverview({ role = "pharmacist", canAct = false, accent = "#16A34A" }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [scope, setScope] = useState("active");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try { setList(await getStayList(role, { scope })); setError(""); } catch (e) { setError(e.message); }
  }, [role, scope]);
  useEffect(() => { load(); }, [load]);

  const rows = (list?.results || []).filter((r) => !search || `${r.patient_name} ${r.stay_number}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>{role === "reception" ? "Patient Bills" : "Stay Bills"}</h2>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#64748B" }}>
        {role === "reception"
          ? "Pick a patient: every bill of the stay (observation, bedside medicines, procedures, supplies, visits, nursing, lab), payments, deposits and the discharge — in one place."
          : "Running account, daily interim bills and the discharge bill of each Observation / IP stay."}
      </p>
      {error && <p style={{ color: "#B91C1C", fontSize: 13 }}>{error}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(240px, 320px) 1fr", gap: 16, alignItems: "start" }}>
        <div>
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            <input placeholder="Search patient or stay no." value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ flex: 1, padding: "8px 10px", border: "1px solid #E2E8F0", borderRadius: 8, fontSize: 13 }} />
            <select value={scope} onChange={(e) => setScope(e.target.value)} style={{ border: "1px solid #E2E8F0", borderRadius: 8, fontSize: 13 }}>
              <option value="active">Active</option><option value="all">All</option>
            </select>
          </div>
          {!list && <p style={{ fontSize: 13, color: "#64748B" }}>Loading…</p>}
          {list && rows.length === 0 && <p style={{ fontSize: 13, color: "#94A3B8" }}>No stays.</p>}
          {rows.map((r) => (
            <button key={r.stay_id} onClick={() => setSelected(r.consultation_id)}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 12px", marginBottom: 6, borderRadius: 6, cursor: "pointer",
                border: `1.5px solid ${selected === r.consultation_id ? accent : "#E2E8F0"}`, background: selected === r.consultation_id ? `${accent}10` : "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                <span><b style={{ fontSize: 13.5 }}>{r.patient_name}</b>{r.discharge_outcome && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: "#B45309", background: "#FEF3C7", padding: "1px 7px", borderRadius: 99 }}>Leaving · {r.discharge_outcome}</span>}</span><span style={{ fontSize: 11, fontWeight: 700, padding: "1px 8px", borderRadius: 99, background: r.cleared ? "#DCFCE7" : "#FEF3C7", color: r.cleared ? "#15803D" : "#B45309" }}>{r.cleared ? "Cleared" : "Pending"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "2px 8px", fontSize: 12, marginTop: 3 }}>
                <span style={{ color: "#475569" }}>Total {money(r.summary.total_charges)} · Paid {money(r.summary.paid)}</span>
                <span style={{ color: Number(r.summary.balance) > 0 ? "#B91C1C" : "#15803D", fontWeight: 600 }}>Balance {money(r.summary.balance)}</span>
                <span style={{ color: "#B45309" }}>Held {money(r.summary.held)}</span>
              </div>
              {r.summary.draft_count > 0 && <div style={{ fontSize: 11.5, color: "#6D28D9", fontWeight: 600, marginTop: 3 }}>{r.summary.draft_count} day bill(s) awaiting review</div>}
            </button>
          ))}
        </div>
        <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, padding: 16, minHeight: 200 }}>
          {selected ? <AccountDetail consultationId={selected} role={role} canAct={canAct} accent={accent} onChanged={load} />
            : <>{list && <JobBanner job={list.job} />}<p style={{ color: "#94A3B8", fontSize: 13 }}>Select a stay to see its account.</p></>}
        </div>
      </div>
    </div>
  );
}
