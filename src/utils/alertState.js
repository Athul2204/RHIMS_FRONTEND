// src/utils/alertState.js — Stage 9: one place for alert identity, dismissals, links and icons (bell + AlertsCard).
//
// IDENTITY   Every alert has a stable `key` from the server (type + record ids; a NEW event is a NEW key). Without one we build a key
//            from ids and the event time — never from the list index, so a poll that reorders the list cannot re-label an alert.
// DISMISSAL  Persisted per user in localStorage with an expiry, so a dismissed alert stays away on the next 60-second poll (and after a
//            reload), but a NEW event (new key) shows, and an alert whose condition is still true comes back after the expiry.
export const DISMISS_TTL_MS = 24 * 60 * 60 * 1000;
const PREFIX = "rhims.alerts.dismissed.";
const storeKey = (user) => `${PREFIX}${user || "anon"}`;

const safeStorage = () => { try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; } };

export function readDismissed(user, now = Date.now(), storage = safeStorage()) {
  if (!storage) return {};
  let raw = {};
  try { raw = JSON.parse(storage.getItem(storeKey(user)) || "{}") || {}; } catch { raw = {}; }
  const live = {};
  let changed = false;
  for (const [k, exp] of Object.entries(raw)) {
    if (typeof exp === "number" && exp > now) live[k] = exp; else changed = true;       // expired or garbage: drop it
  }
  if (changed) { try { storage.setItem(storeKey(user), JSON.stringify(live)); } catch { /* storage full / blocked: carry on */ } }
  return live;
}

export function dismissAlert(user, key, now = Date.now(), storage = safeStorage(), ttl = DISMISS_TTL_MS) {
  if (!key) return;
  const live = readDismissed(user, now, storage);
  live[key] = now + ttl;
  if (storage) { try { storage.setItem(storeKey(user), JSON.stringify(live)); } catch { /* ignore */ } }
}

export const alertKey = (a) => a.key || `${a.type}:${a.task_id ?? a.order_id ?? a.consultation_id ?? "x"}:${new Date(a.at).getTime()}`;

export function undismissed(alerts, user, now = Date.now(), storage = safeStorage()) {
  const gone = readDismissed(user, now, storage);
  return alerts.filter((a) => !gone[alertKey(a)]);
}

// Where each alert leads, per role. Only pages that exist for that role.
export function alertLink(role, a) {
  const t = a.type;
  if (role === "doctor") return a.consultation_id ? `/doctor/consultations/${a.consultation_id}` : "/doctor";
  if (role === "nurse") return a.consultation_id ? `/nurse/patients/${a.consultation_id}` : "/nurse";
  const base = role === "pharmacist" ? "/pharmacy" : role === "manager" ? "/manager" : null;
  if (!base) return null;
  if (t === "RECON_MISMATCH" || t === "RECON_JOB_FAILED") return `${base}/reconciliation`;           // not the controlled-drug register
  if (t === "STOCK_SHORTAGE") return `${base}/shortages`;
  if (t === "CONTROLLED_GIVEN" || t === "CONTROLLED_VOIDED") return `${base}/controlled-drugs`;
  if (role === "pharmacist" && t === "CHARGE_JOB_FAILED") return "/pharmacy/stay-charges";           // shows the nightly job status
  if (role === "pharmacist" && t === "INTERIM_JOB_FAILED") return "/pharmacy/stay-bills";           // shows the nightly job status
  return base;                                                                                          // allergy events etc.: the role's dashboard
}

export const ALERT_ICON = {
  ABNORMAL_VITALS: "patient", OVERDUE_TASK: "clock", OVERDUE_VITALS: "clock", NEEDS_ACK: "results",
  STOCK_SHORTAGE: "medicine", CONTROLLED_GIVEN: "medicine", CONTROLLED_VOIDED: "medicine",
  ALLERGY_BLOCKED: "shield", ALLERGY_OVERRIDE: "shield", ALLERGY_OVERRIDE_USED: "shield", TIMING_OVERRIDE: "clock",
  CHARGE_JOB_FAILED: "settings", INTERIM_JOB_FAILED: "settings", RECON_MISMATCH: "monthlyReport", RECON_JOB_FAILED: "monthlyReport",
};
export const ALERT_COLOR = { danger: "#DC2626", warning: "#F59E0B", info: "#3B82F6" };
