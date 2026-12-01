// src/api/creditApi.js — Stage 6D: manager-approved patient credit.
import API from "./index";
import { ApiError } from "./clinicalApi";

const call = async (fn, fallback) => {
  try {
    return (await fn()).data;
  } catch (e) {
    if (!e.response) throw new ApiError("Couldn't reach the server. Nothing was lost — tap Retry.", { network: true });
    const d = e.response.data;
    const msg = typeof d === "string" ? d : (d?.error ?? d?.message ?? d?.detail ?? fallback);
    throw new ApiError(typeof msg === "string" ? msg : JSON.stringify(msg), { code: d?.code, status: e.response.status, data: typeof d === "object" ? d : {} });
  }
};
const P = "/pharmacist/credit";

export const requestCredit = (body) => call(() => API.post(`${P}/requests/`, body), "Credit request not saved");
export const listCreditRequests = (status) => call(() => API.get(`${P}/requests/`, { params: status ? { status } : {} }), "Could not load credit requests");
export const decideCredit = (id, decision, body = {}) => call(() => API.post(`${P}/requests/${id}/${decision}/`, body), "Could not save the decision");
export const listCreditAccounts = (params = {}) => call(() => API.get(`${P}/accounts/`, { params }), "Could not load credit accounts");
export const getCreditAccount = (id) => call(() => API.get(`${P}/accounts/${id}/`), "Could not load the statement");
export const payCredit = (id, body) => call(() => API.post(`${P}/accounts/${id}/pay/`, body), "Payment not saved");
export const getCreditOutstanding = (params = {}) => call(() => API.get(`${P}/reports/outstanding/`, { params }), "Could not load the report");
export const getCreditReconcile = (params) => call(() => API.get(`${P}/reports/reconcile/`, { params }), "Could not check the credit ledger");
