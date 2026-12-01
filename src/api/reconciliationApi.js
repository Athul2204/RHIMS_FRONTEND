// src/api/reconciliationApi.js — Stage 9: nightly + on-demand reconciliation (stock, payments, data checks).
import API from "./index";
import { ApiError } from "./clinicalApi";

const fail = (e, fallback) => {
  if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
  const d = e.response.data;
  const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
  throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
};

export const RECON_KINDS = [
  ["STOCK", "Stock", "Stock logs ↔ bill lines ↔ nurse completions, and batch quantities."],
  ["PAYMENTS", "Payments", "Payment ledger ↔ bills ↔ stay accounts ↔ credit."],
  ["DATA", "Data checks", "No patient line taken from an unpriced batch."],
];

export const getReconciliation = async () => { try { return (await API.get("/pharmacist/reconciliation/")).data; } catch (e) { fail(e, "Failed to load."); } };
export const getReconciliationHistory = async (params = {}) => { try { return (await API.get("/pharmacist/reconciliation/history/", { params })).data; } catch (e) { fail(e, "Failed to load."); } };
export const runReconciliationNow = async (kind) => { try { return (await API.post("/pharmacist/reconciliation/run-now/", kind ? { kind } : {})).data; } catch (e) { fail(e, "The check could not be run."); } };
